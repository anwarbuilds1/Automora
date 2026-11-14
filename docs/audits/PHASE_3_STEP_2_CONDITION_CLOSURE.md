# Automora Phase 3 Step 2: Re-Audit Condition Closure Report

**Document ID:** `AUDIT-P3S2-COND-001`  
**Date:** 2026-11-14  
**Target:** Closure of Phase 3 Step 2 Outstanding Conditions  
**Auditor:** Quality & Security Engineering Agent (AI Coding Agent)  
**Reference Documents:**

- `docs/audits/PHASE_3_STEP_2_ADVERSARIAL_REAUDIT.md` (Verdict: PASS WITH CONDITIONS)
- `docs/audits/PHASE_3_STEP_2_REMEDIATION_REPORT.md`
- `docs/audits/PHASE_3_STEP_2_ADVERSARIAL_AUDIT.md`
- `docs/10-decisions/adr/ADR-0006-quotation-approval-and-revision-invariants.md`
- `docs/10-decisions/adr/ADR-0007-quotation-engine-financial-calculation-and-currency.md`
- `migrations/010_allow_null_margins_on_zero_revenue.sql`

---

## 1. Executive Summary & Verdict

### Final Verdict: FULL PASS (Conditions Closed)

The independent re-audit of Phase 3 Step 2 (`docs/audits/PHASE_3_STEP_2_ADVERSARIAL_REAUDIT.md`) returned **PASS WITH CONDITIONS**, recording two specific conditions for resolution:

1. **Condition 1 (Zero-value quotations):** Zero-value quotations were blocked by the `baseGrandTotal > 0` lifecycle precondition, preventing legitimate zero-dollar industrial warranty replacements and goodwill concessions.
2. **Condition 2 (Zero-revenue margin representation):** Zero-revenue items with positive cost reported `-100.00%` gross margin, which is mathematically bounded sentinel rather than undefined/null.

Both conditions have been comprehensively remediated, verified with targeted regression tests, backed by database schema migration 010, and validated against all CI quality gates.

No other functionality was modified, and all prior immutability, tenant isolation, and cost-masking guarantees remain intact.

---

## 2. Remediation Analysis & Implementation

### 2.1 Condition 1 / Requirement A: Zero-Value Quotations

#### Background & Problem

Industrial system integrators frequently issue zero-dollar proposals, including:

- Warranty component replacements covered under maintenance contracts.
- Complimentary engineering revisions or warranty repairs.
- Goodwill commercial concessions bundled with new projects.

Previously, `QuotationLifecycleService.submitForApproval` enforced `baseGrandTotal <= 0n`, unconditionally rejecting any quotation whose grand total was zero.

#### Architectural Resolution

1. **Lifecycle Guard Refinement:** Modified `src/modules/quotations/application/services/quotation-lifecycle-service.ts`:
   - Updated condition from `baseGrandTotal <= 0n` to `baseGrandTotal < 0n`.
   - Allows legitimate zero-value quotations (`baseGrandTotal === 0n`) to proceed to `UNDER_REVIEW`.
   - Explicitly rejects negative grand totals (`'Cannot submit quotation for approval with negative grand total'`).
2. **Structural & Technical Preconditions Preserved:**
   - At least one non-optional base line item required (`items.length === 0 || baseItems.length === 0`).
   - Technical scope and commercial parameters must remain valid.
   - Separation of duties enforced (creators cannot approve their own quotations).
   - RBAC authorization checks remain strictly active.
3. **Database Constraint Harmony:**
   - PostgreSQL constraint `chk_quotation_versions_totals` on `quotation_versions` enforces `base_grand_total >= 0`, rejecting negative totals at the database level.
   - `FinancialDiscountAllocator` caps discount allocation at `eligSubtotal`, ensuring calculations cannot produce negative totals.

---

### 2.2 Condition 2 / Requirement B: Zero-Revenue Margin Representation

#### Mathematical Definition

The standard accounting definition of Gross Margin Percentage is:
$$\text{Gross Margin \%} = \frac{\text{Net Revenue} - \text{Total Cost}}{\text{Net Revenue}} \times 100$$

When $\text{Net Revenue} = 0$:

- For zero revenue and positive cost ($C > 0$), dividing by zero is mathematically undefined ($\frac{-C}{0} = -\infty$).
- Reporting `-100.00%` was a misleading sentinel (implying revenue was lost rather than undefined).
- When $\text{Net Revenue} = 0$, Gross Margin Percentage must be represented as `null` (undefined).
- **Absolute Profit/Loss:** Preserved exactly as $\text{Net Revenue} - \text{Total Cost} = 0 - C = -C$.
- **Markup Percentage:** Standard markup is $\frac{\text{Price} - \text{Cost}}{\text{Cost}} \times 100$. When Price is $0$ and Cost $> 0$, markup is $\frac{0 - C}{C} \times 100 = -100.00\%$. When Cost is $0$, markup is `null`.

#### Database Migration 010

Created `migrations/010_allow_null_margins_on_zero_revenue.sql` and corresponding rollback `migrations/010_allow_null_margins_on_zero_revenue.down.sql`:

1. **Nullable Columns:**
   - `quotation_versions.true_gross_margin_percent` altered from `NOT NULL` to `NULL`.
   - `quotation_versions.true_markup_percent` altered from `NOT NULL` to `NULL`.
   - `quotation_line_items.gross_margin_percent` altered from `NOT NULL` to `NULL`.
   - `quotation_line_items.markup_percent` altered from `NOT NULL` to `NULL`.
2. **NULL-Safe Trigger Immutability:**
   - In PostgreSQL, standard equality `OLD.field <> NEW.field` evaluates to `NULL` when either value is `NULL`, which bypasses `IF` statements.
   - Updated `enforce_quotation_version_immutability()` to use `IS DISTINCT FROM` for both `true_gross_margin_percent` and `true_markup_percent`, guaranteeing that changing from `NULL` to a value (or vice-versa) on a locked version is strictly blocked.

#### Application Code & Downstream Safety

1. **Financial Calculator & Item Computer:**
   - `FinancialItemComputer.computeItemInitial`: When `usp === 0n`, sets `grossMarginPercent = null`. If `uc === 0n`, sets `markupPercent = null`; if `uc > 0n`, sets `markupPercent = '-100.00'`.
   - `FinancialCalculator.calculate`: When `netRevenue === 0n`, sets `trueGrossMarginPercent = null`. When `totalBaseCost === 0n`, sets `trueMarkupPercent = null`.
   - `trueGrossProfit` accurately calculates $0 - C = -C$.
2. **Downstream Reporting & Revision Diffs:**
   - `RevisionDiffEngine`: `FinancialVariance.previousGrossMarginPercent`, `currentGrossMarginPercent`, and `grossMarginPercentDelta` typed as `string | null`.
   - Does NOT convert `null` to `0.00%`. If either revision's margin is `null`, `grossMarginPercentDelta` evaluates to `null`.
3. **Data Mappings & Persistence:**
   - `PostgresQuotationVersionMapper`, `PostgresQuotationItemMapper`, and domain entities updated to handle `null` safely without coercing to zero.
   - Rev 0 version initializers in `QuotationService`, `QuotationEnquiryService`, and `QuotationRevisionHelper` initialize empty versions with `trueGrossMarginPercent: null`.

---

## 3. Regression Verification Matrix

All 7 required scenarios were implemented and verified with automated test suites:

| Test Case  | Scenario Description                                            | Expected Outcome                                           | Actual Outcome                                                                                                                                               |  Status  |
| :--------- | :-------------------------------------------------------------- | :--------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| **Case 1** | Zero-revenue line item with positive cost ($250 cost, $0 price) | Profit = -$250, Gross Margin = `null`, Markup = `-100.00%` | Profit = `'-250.00'`, Margin = `null`, Markup = `'-100.00'`                                                                                                  | **PASS** |
| **Case 2** | Zero-revenue line item with zero cost ($0 cost, $0 price)       | Profit = $0, Gross Margin = `null`, Markup = `null`        | Profit = `'0.00'`, Margin = `null`, Markup = `null`                                                                                                          | **PASS** |
| **Case 3** | Normal commercial item ($500 cost, $1,000 price)                | Profit = $500, Gross Margin = `50.00%`, Markup = `100.00%` | Profit = `'500.00'`, Margin = `'50.00'`, Markup = `'100.00'`                                                                                                 | **PASS** |
| **Case 4** | Zero-value quotation ($0 grand total) with valid base line item | Successfully submitted and transitions to `UNDER_REVIEW`   | Status updated to `UNDER_REVIEW`, version preserved                                                                                                          | **PASS** |
| **Case 5** | Empty quotation (0 line items) submitted for approval           | Rejected by lifecycle validation                           | Throws `DomainError: Cannot submit quotation for approval without line items`                                                                                | **PASS** |
| **Case 6** | Quotation with only optional line items submitted for approval  | Rejected by lifecycle validation                           | Throws `DomainError: Cannot submit quotation for approval without at least one non-optional base line item`                                                  | **PASS** |
| **Case 7** | Negative grand total quotation submitted for approval           | Rejected by lifecycle validation and DB check constraint   | Throws `DomainError: Cannot submit quotation for approval with negative grand total`; DB constraint `chk_quotation_versions_totals` prevents negative totals | **PASS** |

---

## 4. Migration & Database Verification

Migration 010 was tested for clean application and complete reversibility on both `automora_dev` and `automora_test`:

```
pnpm migration:up    -> Applied 010_allow_null_margins_on_zero_revenue.sql
pnpm migration:down  -> Rolled back to 009
pnpm migration:up    -> Reapplied 010_allow_null_margins_on_zero_revenue.sql
pnpm migration:status:
  - 001_create_organizations_and_users.sql (applied)
  - 002_create_rbac_tables.sql (applied)
  - 003_harden_rls_and_admin_security.sql (applied)
  - 004_create_crm_tables.sql (applied)
  - 005_create_enquiries_tables.sql (applied)
  - 006_create_catalog_and_suppliers.sql (applied)
  - 007_remediate_p3s1_findings.sql (applied)
  - 008_create_quotation_tables.sql (applied)
  - 009_remediate_p3s2_findings.sql (applied)
  - 010_allow_null_margins_on_zero_revenue.sql (applied)
```

Direct non-superuser verification under `automora_app`:

- Inserting a quotation version with `true_gross_margin_percent = NULL` succeeds.
- Inserting a line item with `gross_margin_percent = NULL` succeeds.
- Attempting to update `true_gross_margin_percent` from `NULL` to `25.00` on an `APPROVED` version fails with `Quotation version ... is locked (APPROVED)`.

---

## 5. Quality Gate Verification

All automated repository quality gates were executed directly:

| Quality Gate                   | Command             |  Result  | Details                                                             |
| :----------------------------- | :------------------ | :------: | :------------------------------------------------------------------ |
| **File Size Limit**            | `pnpm check-size`   | **PASS** | All 231 source files conform to $\le 250$ LOC limit (0 violations). |
| **ESLint & Module Boundaries** | `pnpm lint`         | **PASS** | 0 warnings, 0 errors. Boundaries strictly maintained.               |
| **TypeScript Strictness**      | `pnpm typecheck`    | **PASS** | `tsc --noEmit` exits 0 with zero type errors.                       |
| **Code Formatting**            | `pnpm format:check` | **PASS** | All matched repository files comply with Prettier configuration.    |
| **Vitest Test Suite**          | `pnpm test`         | **PASS** | **159 passing tests across 39 test suites** (0 failures).           |
| **Production Build**           | `pnpm build`        | **PASS** | `tsc -p tsconfig.json` clean output in `dist/`.                     |

---

## 6. Conclusion & Authorization for Phase 4

With the resolution of both conditions:

1. Zero-value quotations (warranty replacements, complimentary concessions) are fully supported with all safety checks intact.
2. Gross margin percentages for zero-revenue scenarios follow standard accounting rigor (`null` margin, preserved absolute profit/loss, and safe diffing).

Phase 3 Step 2 is now closed with an unconditional **FULL PASS**. Phase 3 is complete and ready for Phase 4 (Approval Matrix Engine & Workflow).
