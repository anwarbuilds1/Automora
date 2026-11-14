# Automora Phase 3 Step 1 Adversarial Implementation Audit: Catalogue & Supplier Foundation

**Audit Timestamp:** 2026-11-13  
**Audit Scope:** Inspection of Catalogue & Supplier Foundation (Migration 006, `src/modules/catalog`, `src/modules/suppliers`, tests, and database kernel RLS)  
**Auditor:** Adversarial Security & Architecture Review Team  
**Audit Target:** Automated verification of security, multi-tenancy isolation, referential integrity, pricing immutability, data lifecycle, and RBAC

---

## 1. Executive Verdict

### **VERDICT: FAIL — CORRECTIONS REQUIRED BEFORE STEP 2**

### Summary of Verdict

While Phase 3 Step 1 successfully implemented modular domain entities, clean separation of concerns within $\le 250$ LOC, and passing baseline tests, adversarial inspection revealed **three Critical vulnerabilities**, **four High defects**, and **five Medium architectural divergences**.

Most critically:

1. **Cross-Tenant Foreign Key Injection:** In PostgreSQL, foreign key checks bypass RLS when referencing single-column primary keys. Because `catalog_product_id` in `supplier_quotation_items` and `supplier_product_mappings` is not validated in application services and lacks composite `(organization_id, id)` foreign keys, **Tenant B can attach Tenant A's private products to Tenant B's supplier quotes and discount mappings**.
2. **PERMISSIVE Policy Composition:** All 12 RLS policies were created `AS PERMISSIVE` in Migration 006 despite `PHASE_3_STEP_1_VERIFICATION.md` claiming they were `AS RESTRICTIVE`. This introduces privilege escalation risk if future policies are added.
3. **Quotation Status SQL Filter Divergence:** Quotation expiration is computed purely in-memory in `mapQuotation`. Querying `listQuotations({ status: 'EXPIRED' })` returns **0 rows** regardless of how many expired quotations exist, while querying `listQuotations({ status: 'ACTIVE' })` returns expired quotations with mutated in-memory status.
4. **Unbounded Discounts & Negative Net Unit Costs:** Input validation fails to bound discounts to $\le 100\%$, permitting $150\%$ discounts that generate negative net unit costs (`netUnitCost: -50.0000`) and allowing zero-quantity lines (`quantity: 0.000`).
5. **Soft-Deleted SKU Lockout:** Total unique constraints on `(organization_id, sku)` prevent reusing SKUs or codes after soft-deletion, causing unhandled 500 crashes.
6. **API Layer Blocker:** Zero HTTP routes or web framework instances exist in the repository; the controllers remain unmounted.

These issues directly undermine the integrity of the upcoming Quotation Calculation Engine (Step 2). They must be remediated before Step 2 begins.

---

## 2. Table of Findings

| Finding ID  |   Severity   | Category                 | Summary                                                                              |
| ----------- | :----------: | ------------------------ | ------------------------------------------------------------------------------------ |
| **CRIT-01** | **CRITICAL** | Multi-Tenancy / Security | Cross-tenant foreign key injection in supplier quotation items and product mappings  |
| **CRIT-02** | **CRITICAL** | PostgreSQL RLS           | RLS policies implemented as `PERMISSIVE` instead of claimed `RESTRICTIVE`            |
| **CRIT-03** | **CRITICAL** | Architecture / Integrity | SQL status filtering diverges from in-memory dynamic expiration                      |
| **HIGH-01** |   **HIGH**   | Financial Integrity      | Unbounded discount percentages permit negative net unit costs and zero quantities    |
| **HIGH-02** |   **HIGH**   | Data Lifecycle           | Non-partial unique constraints permanently block reusing soft-deleted SKUs and codes |
| **HIGH-03** |   **HIGH**   | Domain Integrity         | Unchecked category hierarchies permit circular reference loops (A $\to$ B $\to$ A)   |
| **HIGH-04** |   **HIGH**   | API / Routing            | Absence of HTTP router registration blocks end-to-end API exposure                   |
| **MED-01**  |  **MEDIUM**  | RBAC / Governance        | Seeded permission catalog diverges from reported documentation                       |
| **MED-02**  |  **MEDIUM**  | Financial Precision      | IEEE-754 floating-point math in net cost calculation violates ADR-0007               |
| **MED-03**  |  **MEDIUM**  | Test Quality             | Zero automated test coverage for controllers and RBAC guards                         |
| **MED-04**  |  **MEDIUM**  | Domain Workflow          | Inactive or blocked suppliers can receive new quotations                             |
| **MED-05**  |  **MEDIUM**  | Lifecycle / Temporal     | UTC timezone comparison prematurely expires valid quotations in Western timezones    |
| **LOW-01**  |   **LOW**    | Concurrency              | Concurrent quotation revisions lack row locking and yield unhandled 23505 errors     |
| **LOW-02**  |   **LOW**    | Data Model               | Denormalized `category` string diverges from `category_id` UUID                      |

---

## 3. Deep Technical Findings & Reproduction Steps

### CRIT-01: Cross-Tenant Foreign Key Injection via Missing Composite FKs & Unvalidated IDs

- **Severity:** CRITICAL
- **Files Affected:**
  - `migrations/006_create_catalog_and_suppliers.sql` (Lines 225, 284)
  - `src/modules/suppliers/application/services/supplier-quotation-service.ts` (Lines 65–70, 191–230)
  - `src/modules/catalog/application/services/category-service.ts` (Lines 71–110)
- **Vulnerability Analysis:**
  PostgreSQL Row-Level Security filters queries on target tables during DML, but PostgreSQL's internal foreign-key validation runs with system privileges and verifies only that the referenced primary key exists in the target table. Because foreign keys like `catalog_product_id UUID REFERENCES catalog_products(id)` reference only `id` rather than a composite `(organization_id, id)`, PostgreSQL allows a row owned by Tenant B to reference a row owned by Tenant A.

  Furthermore, the application services fail to validate tenant ownership:
  1. `SupplierQuotationService.createQuotation` maps `validated.items` directly into `this.itemRepo.createMany` without querying whether `item.catalogProductId` belongs to `tenantId`.
  2. `SupplierQuotationService.mapProduct` validates that `supplierId` belongs to `tenantId`, but **never** checks `validated.catalogProductId`.
  3. `CategoryService.updateCategory` checks `parentCategoryId !== id`, but **never** verifies that `validated.parentCategoryId` exists within the tenant.

- **Reproduction Steps:**
  Execute inside `automora_test` database:
  ```sql
  DO $$
  DECLARE
      org_a UUID := gen_random_uuid();
      org_b UUID := gen_random_uuid();
      prod_a UUID := gen_random_uuid();
      sup_b UUID := gen_random_uuid();
      quote_b UUID := gen_random_uuid();
      item_id UUID;
  BEGIN
      INSERT INTO organizations (id, name, slug, currency, status) VALUES
      (org_a, 'Org A', 'org-a-' || substr(org_a::text, 1, 8), 'USD', 'ACTIVE'),
      (org_b, 'Org B', 'org-b-' || substr(org_b::text, 1, 8), 'USD', 'ACTIVE');

      -- Org A creates private product
      PERFORM set_config('app.current_tenant_id', org_a::text, true);
      INSERT INTO catalog_products (id, organization_id, sku, name, manufacturer, part_number) VALUES
      (prod_a, org_a, 'SKU-A', 'Confidential Sensor A', 'Maker A', 'PN-A');

      -- Org B creates supplier & quotation
      PERFORM set_config('app.current_tenant_id', org_b::text, true);
      INSERT INTO suppliers (id, organization_id, name, code) VALUES (sup_b, org_b, 'Supplier B', 'SUP-B');
      INSERT INTO supplier_quotations (id, organization_id, supplier_id, quotation_reference_number, valid_until) VALUES
      (quote_b, org_b, sup_b, 'QT-B-001', CURRENT_DATE + 30);

      -- Org B injects Org A product into its quote item
      INSERT INTO supplier_quotation_items (organization_id, supplier_quotation_id, catalog_product_id, part_number, description, unit_cost, net_unit_cost) VALUES
      (org_b, quote_b, prod_a, 'ITEM-B', 'Injected Org A Product', 100.0, 100.0)
      RETURNING id INTO item_id;

      RAISE NOTICE 'SUCCESSFUL EXPLOIT: Supplier quotation item % created in Org B referencing Org A product %', item_id, prod_a;
  END $$;
  ```
  **Output:** `SUCCESSFUL EXPLOIT: Supplier quotation item ... created in Org B referencing Org A product ...`

---

### CRIT-02: RLS Policies Implemented as `PERMISSIVE` Instead of Claimed `RESTRICTIVE`

- **Severity:** CRITICAL
- **Files Affected:**
  - `migrations/006_create_catalog_and_suppliers.sql` (Lines 23, 59, 83, 112, 136, 159, 189, 215, 241, 274, 301, 324)
  - `docs/audits/PHASE_3_STEP_1_VERIFICATION.md` (Section 6)
- **Vulnerability Analysis:**
  The verification report claimed:
  ```sql
  CREATE POLICY <table>_tenant_isolation_policy ON <table>
    AS RESTRICTIVE
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)...
  ```
  However, inspection of `pg_policies` shows all 12 policies were created with the PostgreSQL default: `AS PERMISSIVE`.
  In PostgreSQL, multiple `PERMISSIVE` policies are combined with `OR`, whereas `RESTRICTIVE` policies are combined with `AND`. If an administrator or future migration adds a permissive role-based policy (e.g. `CREATE POLICY catalog_auditor ON catalog_products FOR SELECT TO auditor_role USING (true)`), PostgreSQL evaluates `(tenant_isolation OR true)`, causing complete cross-tenant leakage.
- **Database Verification:**
  ```sql
  SELECT tablename, policyname, permissive FROM pg_policies WHERE tablename = 'catalog_products';
  ```
  **Result:** `catalog_products | catalog_products_tenant_isolation | PERMISSIVE`

---

### CRIT-03: Architectural SQL Filter Divergence with In-Memory Expiration

- **Severity:** CRITICAL
- **Files Affected:**
  - `src/modules/suppliers/infrastructure/repositories/postgres-supplier-quotation-repository.ts` (Lines 23–45, 125–160)
- **Vulnerability Analysis:**
  `PostgresSupplierQuotationRepository.mapQuotation` computes expiration dynamically in application memory:
  ```typescript
  const isExpired = row.status === 'ACTIVE' && validUntilStr < today;
  return { ...row, status: isExpired ? 'EXPIRED' : row.status, isExpired };
  ```
  However, in `list(client, options)`, filtering by status is executed directly in SQL:
  ```typescript
  if (options?.status) {
    conditions.push(`status = $${idx++}`);
    values.push(options.status);
  }
  ```
  Because the database row still has `status = 'ACTIVE'`, querying `listQuotations({ status: 'EXPIRED' })` generates `WHERE status = 'EXPIRED'`, returning **0 rows** even when expired quotations exist. Conversely, querying `listQuotations({ status: 'ACTIVE' })` returns expired quotations because their database status is `'ACTIVE'`, and `mapQuotation` then emits items with `status: 'EXPIRED'` inside an active query response!
- **Reproduction Evidence:**
  Executed via test harness:
  ```
  Query status=EXPIRED: total = 0, items count = 0
  Query status=ACTIVE: total = 2, items count = 2
    Item: QT-FUTURE status: ACTIVE
    Item: QT-PAST status: EXPIRED
  ```

---

### HIGH-01: Unbounded Discount Percentages Permit Negative Net Costs and Zero Quantities

- **Severity:** HIGH
- **Files Affected:**
  - `src/modules/suppliers/application/dtos/supplier-quotation-dtos.ts` (Lines 3–16)
  - `src/modules/suppliers/application/services/supplier-quotation-helper.ts` (Lines 5–9)
  - `migrations/006_create_catalog_and_suppliers.sql` (Lines 287–290)
- **Vulnerability Analysis:**
  `PERCENT_REGEX = /^\d+(\.\d{1,2})?$/` validates format but enforces no upper bound. Inputs like `discountPercent: '150.00'` pass validation.
  `SupplierQuotationHelper.calculateNetUnitCost` computes:
  $$100 \times (1 - 1.50) = -50.0000$$
  The helper assigns `netUnitCost: '-50.0000'`, bypassing Zod DTO parsing and persisting directly to PostgreSQL because `supplier_quotation_items` has no `CHECK (net_unit_cost >= 0)` or `CHECK (discount_percent <= 100)`.
  Additionally, `quantity` regex `/^\d+(\.\d{1,3})?$/` permits `'0.000'`, allowing zero-quantity lines that distort commercial totals.

---

### HIGH-02: Non-Partial Unique Constraints Block Reusing Soft-Deleted SKUs and Codes

- **Severity:** HIGH
- **Files Affected:**
  - `migrations/006_create_catalog_and_suppliers.sql` (Lines 15, 48, 103, 180)
  - `src/modules/catalog/infrastructure/repositories/postgres-product-repository.ts` (Line 95)
- **Vulnerability Analysis:**
  Unique constraints are defined as:
  ```sql
  CONSTRAINT uq_catalog_products_org_sku UNIQUE (organization_id, sku)
  ```
  When a product is archived via `softDelete(id)`, `deleted_at` is populated. `findBySku` queries `WHERE sku = $1 AND deleted_at IS NULL`, returning `null`. The application assumes the SKU is available and attempts an `INSERT`, which fails immediately with a fatal PostgreSQL unique constraint violation error (`uq_catalog_products_org_sku`).
  The same flaw exists on `catalog_services` (`service_code`), `catalog_categories` (`code`), and `suppliers` (`code`).
- **Reproduction Steps:**
  Create product `SKU-1`, archive it via `archiveProduct`, and call `createProduct` with `SKU-1`. An unhandled 500 error is thrown.

---

### HIGH-03: Unchecked Category Hierarchies Permit Circular Reference Loops

- **Severity:** HIGH
- **Files Affected:**
  - `src/modules/catalog/application/services/category-service.ts` (Lines 87–95)
- **Vulnerability Analysis:**
  `updateCategory` guards against self-referencing (`parentCategoryId === id`), but performs no recursive ancestor cycle detection:
  ```typescript
  if (validated.parentCategoryId && validated.parentCategoryId === id) {
    throw new ConflictError('A category cannot be its own parent.');
  }
  ```
  If Category 1 is parent to Category 2, updating Category 1 with `parentCategoryId = Category 2` succeeds. The database permits it, forming an infinite cyclic loop ($1 \to 2 \to 1$). Any recursive query or category tree serializer will enter an infinite loop or throw a stack overflow.

---

### HIGH-04: Absence of HTTP Framework & Router Registration

- **Severity:** HIGH / ARCHITECTURAL BLOCKER
- **Files Affected:**
  - `package.json`
  - `src/index.ts`
  - All presentation controllers
- **Vulnerability Analysis:**
  The repository contains no HTTP framework (`express`, `fastify`, etc.) in `package.json`, and no HTTP server or router is configured in `src/index.ts`. While the class-based controllers implement `RbacGuard.assertPermission`, there are no mounted HTTP routes to handle external requests, authenticate headers, or map HTTP status codes.

---

### MED-01: Seeded Permission Catalog Diverges from Reported Documentation

- **Severity:** MEDIUM
- **Files Affected:**
  - `migrations/006_create_catalog_and_suppliers.sql` (Lines 330–340)
  - `docs/audits/PHASE_3_STEP_1_VERIFICATION.md` (Section 5)
- **Finding:**
  The verification report documented 12 permissions including `catalog:view`, `catalog:manage_prices`, `supplier_quotation:view`, `supplier_quotation:create`, `supplier_quotation:revise`.
  In reality, Migration 006 seeded only 9 permissions:
  `catalog:read`, `catalog:create`, `catalog:update`, `catalog:delete`, `supplier:read`, `supplier:create`, `supplier:update`, `supplier:delete`, `supplier:quote`.
  Controllers check `catalog:update` for price adjustments instead of a distinct `catalog:manage_prices` permission, allowing any catalog editor to adjust pricing without separation of duties.

---

### MED-02: IEEE-754 Floating-Point Math in Net Cost Calculation Violates ADR-0007

- **Severity:** MEDIUM
- **Files Affected:**
  - `src/modules/suppliers/application/services/supplier-quotation-helper.ts` (Lines 5–9)
  - `docs/10-decisions/adr/ADR-0007-quotation-engine-financial-calculation-and-currency.md`
- **Finding:**
  `SupplierQuotationHelper.calculateNetUnitCost` performs arithmetic using native JavaScript `parseFloat()` and binary multiplication (`unitCost * (1 - discount / 100)`), followed by `toFixed(4)`. This violates ADR-0007 Decision 2 ("Standard JavaScript `number` arithmetic is prohibited for financial sums") and Decision 3 (mandating Banker's Rounding `ROUND_HALF_EVEN`). For fractional cent rates (e.g. wire, electronic passives), IEEE-754 binary floating-point representation drift accumulates rounding errors.

---

### MED-03: Zero Automated Test Coverage for Controllers and RBAC Guards

- **Severity:** MEDIUM
- **Files Affected:**
  - `src/modules/catalog/__tests__/`
  - `src/modules/suppliers/__tests__/`
- **Finding:**
  All 22 automated tests authored for Step 1 execute directly against domain services (`productService`, `quotationService`) or raw SQL. **Zero tests invoke `ProductController`, `CategoryController`, `ServiceController`, `SupplierController`, or `SupplierQuotationController`**. Consequently, `RbacGuard.assertPermission` was never executed in CI, and unauthorized/forbidden role rejections were never verified for Step 1.

---

### MED-04: Inactive or Blocked Suppliers Can Receive New Quotations

- **Severity:** MEDIUM
- **Files Affected:**
  - `src/modules/suppliers/application/services/supplier-quotation-service.ts` (Lines 45–48)
- **Finding:**
  `createQuotation` validates that `supplierId` exists in `suppliers`, but ignores `supplier.status`. Quotations can be created and revised against suppliers with status `'INACTIVE'` or `'BLOCKED'`, enabling procurement from unapproved vendors.

---

### MED-05: Timezone-Vulnerable Expiration Date Comparison

- **Severity:** MEDIUM
- **Files Affected:**
  - `src/modules/suppliers/infrastructure/repositories/postgres-supplier-quotation-repository.ts` (Lines 24–25)
- **Finding:**
  `validUntilStr < today` compares against `new Date().toISOString().split('T')[0]`, which evaluates in UTC. A quotation set to expire on `2026-11-13` in California (UTC-8) will be marked `EXPIRED` at 4:00 PM local time on November 13 because UTC has already rolled over to November 14.

---

### LOW-01: Concurrent Quotation Revision Collisions Yield Unhandled 23505 Errors

- **Severity:** LOW
- **Files Affected:**
  - `src/modules/suppliers/application/services/supplier-quotation-service.ts` (Lines 99–118)
- **Finding:**
  `reviseQuotation` fetches the current quotation without `FOR UPDATE`. If two concurrent requests revise Revision 0 simultaneously, both attempt to insert Revision 1. One request fails with an unhandled PostgreSQL duplicate key exception on `uq_supplier_quotation_ref` rather than returning a structured `ConflictError`.

---

### LOW-02: Denormalized `category` String Diverges from `category_id` UUID

- **Severity:** LOW
- **Files Affected:**
  - `src/modules/catalog/application/services/product-service.ts` (Lines 49–64)
- **Finding:**
  `catalog_products` maintains both `category_id` (UUID) and `category` (string, default `'GENERAL'`). When `categoryId` is supplied during product creation, `category` remains `'GENERAL'` unless explicitly provided in the payload, causing denormalization inconsistency.

---

## 4. Test Coverage & Gap Assessment

### Existing Tests Evaluation (92 Tests Total, 22 in Step 1)

- **Executed Against Real PostgreSQL:** Yes, all tests run against `automora_test` via connection pool.
- **Tested Actual Role:** Yes, connects as `automora_app`.
- **Negative Cases Covered:**
  - Duplicate SKU, category code, service code, and supplier code.
  - Basic RLS cross-tenant isolation (Org B reading/updating Org A records).
- **Flaws in Existing Tests:**
  1. Tests did not test foreign key cross-tenant injection (CRIT-01).
  2. Tests did not test SQL listing of expired quotations (CRIT-03).
  3. Tests did not test soft-delete SKU reuse (HIGH-02).
  4. Tests did not test discount percentage boundaries or negative net costs (HIGH-01).
  5. Tests did not invoke presentation controllers or verify RBAC guards (MED-03).

### Mandatory Missing Tests

1. `cross-tenant-fk-injection.test.ts`: Verify that creating a quote item or mapping referencing another tenant's product is rejected.
2. `quotation-status-filtering.test.ts`: Verify that `listQuotations({ status: 'EXPIRED' })` returns expired quotes and `listQuotations({ status: 'ACTIVE' })` excludes them.
3. `soft-delete-sku-reuse.test.ts`: Verify that archiving a product allows re-registering the same SKU.
4. `discount-bounds.test.ts`: Verify rejection of `discountPercent > 100`, `quantity <= 0`, and `unitCost < 0`.
5. `category-cycle.test.ts`: Verify rejection of circular category parent assignments.
6. `controller-rbac.test.ts`: Verify that unauthorized roles (e.g. `READ_ONLY_AUDITOR`) cannot invoke `createProduct`, `updatePrice`, or `createQuotation`.

---

## 5. Required Corrections Before Step 2

Before proceeding with Phase 3 Step 2 (Quotation Engine Core & Calculation Engine), the following remediations must be approved and implemented:

1. **Fix Cross-Tenant Foreign Keys (Database & Application):**
   - In `SupplierQuotationService.createQuotation` and `reviseQuotation`, validate that all `catalogProductId` references belong to the tenant.
   - In `SupplierQuotationService.mapProduct`, validate that `catalogProductId` belongs to the tenant.
   - In `CategoryService.updateCategory`, validate that `parentCategoryId` belongs to the tenant.
   - Update database constraints in a migration to enforce composite foreign keys `(organization_id, id)` where possible.
2. **Re-apply RLS Policies as `RESTRICTIVE`:**
   - Execute an alter migration to recreate all 12 policies `AS RESTRICTIVE` so they compound strictly via `AND`.
3. **Align SQL Status Filtering with Quotation Expiry:**
   - Update `PostgresSupplierQuotationRepository.list` so that:
     - `status === 'ACTIVE'` queries `status = 'ACTIVE' AND valid_until >= CURRENT_DATE`.
     - `status === 'EXPIRED'` queries `status = 'EXPIRED' OR (status = 'ACTIVE' AND valid_until < CURRENT_DATE)`.
4. **Harden Financial DTOs & Table Constraints:**
   - In Zod schemas: enforce `z.string().regex(/^\d+(\.\d{1,2})?$/).refine(v => parseFloat(v) <= 100, "Discount cannot exceed 100%")`.
   - In Zod schemas: enforce `quantity` > 0 and `unitCost` $\ge$ 0.
   - Add database `CHECK` constraints on `discount_percent BETWEEN 0 AND 100`, `unit_cost >= 0`, `net_unit_cost >= 0`, and `quantity > 0`.
5. **Convert Unique Constraints to Partial Indexes for Soft-Delete:**
   - Replace table-level unique constraints with `CREATE UNIQUE INDEX ... WHERE deleted_at IS NULL` on `catalog_products(organization_id, sku)`, `catalog_services(organization_id, service_code)`, and `suppliers(organization_id, code)`.
6. **Implement Cycle Detection in `CategoryService.updateCategory`:**
   - Traverse the category hierarchy using a recursive CTE or loop before updating `parent_category_id`.
7. **Adopt ADR-0007 Fixed-Decimal Arithmetic:**
   - Refactor `SupplierQuotationHelper.calculateNetUnitCost` to use scaled integer arithmetic or decimal wrapper with Banker's Rounding.
8. **Author Controller RBAC Tests:**
   - Add automated test suites exercising `ProductController`, `CategoryController`, `ServiceController`, `SupplierController`, and `SupplierQuotationController` with valid and invalid permissions.

---

## 6. Residual Risks

If Step 2 is initiated without resolving these findings:

- The Quotation BOM Calculation Engine will import buyout lines with potentially negative unit costs or corrupt cross-tenant product associations.
- Quotation calculation services will fail to find active buyout prices due to SQL status divergence on expired quotations.
- Auditing and compliance reports will fail statutory tax and margin checks due to floating-point drift.

**Audit Status:** Complete and recorded for authorization.
