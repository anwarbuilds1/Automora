# Current Implementation State: Automora

**Last Updated:** 2026-11-15  
**Current Phase:** Phase 4 Planning — Approval Matrix Engine (`PROD-PHASE-04`: `APPROVED`, Step 2A.1 `FROZEN` awaiting human authorization)  
**Edge Infrastructure Spike:** Cloudflare Workers Runtime Compatibility Spike (`INFRA-WORKERS-01`: Sub-task `01.1` Native Bridge POC `VERIFIED`, Sub-task `01.2` Workers Staging `FROZEN`)  
**Target Milestone:** v0.4.0-alpha  
**Repository Health:** Clean Baseline, Quality Gates Active, 212/212 Integration & Unit Tests Passing across 45 Test Suites (166 live PostgreSQL integration, 15 pure unit, 8 workerd isolate, 23 HTTP bridge)  
**Governing Documents:** [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), [Task Lifecycle & Plan Maintenance](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md), [Multi-Contributor Coordination](MULTI_CONTRIBUTOR_COORDINATION.md), [Phase Plan Register](PHASE_PLAN_REGISTER.md), [Human Authorization Register](HUMAN_AUTHORIZATION_REGISTER.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Verified Implementation Snapshot

### 1.1 Governance, Audits & Tooling (Implemented & Verified)

- [x] Initial Repository Audit completed (`docs/audits/INITIAL_REPOSITORY_AUDIT.md`).
- [x] Gap Analysis completed (`docs/audits/DOCUMENTATION_AND_GOVERNANCE_GAP_ANALYSIS.md`).
- [x] Secondary Critical Governance Audit completed (`docs/audits/SECONDARY_GOVERNANCE_AUDIT.md`).
- [x] Phase 1 Verification Audit completed (`docs/audits/PHASE_1_VERIFICATION.md`).
- [x] Phase 1 Adversarial Security Audit completed (`docs/audits/PHASE_1_SECURITY_AUDIT.md`).
- [x] Phase 2A Verification Audit completed (`docs/audits/PHASE_2A_VERIFICATION.md`).
- [x] Phase 2B Verification Audit completed (`docs/audits/PHASE_2B_VERIFICATION.md`).
- [x] Phase 3 Step 1 Verification Audit completed (`docs/audits/PHASE_3_STEP_1_VERIFICATION.md`).
- [x] Phase 3 Step 1 Adversarial Implementation Audit completed (`docs/audits/PHASE_3_STEP_1_ADVERSARIAL_AUDIT.md`).
- [x] Phase 3 Step 1 Remediation Report completed & verified (`docs/audits/PHASE_3_STEP_1_REMEDIATION_REPORT.md`).
- [x] Phase 3 Step 2 Verification Report completed (`docs/audits/PHASE_3_STEP_2_VERIFICATION.md`).
- [x] Phase 3 Step 2 Adversarial Implementation Audit completed (`docs/audits/PHASE_3_STEP_2_ADVERSARIAL_AUDIT.md`).
- [x] Phase 3 Step 2 Remediation Report completed & verified (`docs/audits/PHASE_3_STEP_2_REMEDIATION_REPORT.md`).
- [x] Phase 3 Step 2 Adversarial Re-Audit completed (`docs/audits/PHASE_3_STEP_2_ADVERSARIAL_REAUDIT.md`).
- [x] Phase 3 Step 2 Condition Closure Report completed & verified (`docs/audits/PHASE_3_STEP_2_CONDITION_CLOSURE.md`).
- [x] Repository Documentation & Planning Audit completed (`docs/audits/REPOSITORY_DOCUMENTATION_AND_PLANNING_AUDIT.md`).
- [x] Master Development Plan authored (`docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md`).
- [x] AI-Agent Operating Model authored (`docs/11-ai-development/AI_AGENT_OPERATING_MODEL.md`).
- [x] Task Lifecycle & Plan Maintenance authored (`docs/11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`).
- [x] Multi-Contributor Coordination Protocol authored (`docs/11-ai-development/MULTI_CONTRIBUTOR_COORDINATION.md`).
- [x] Phase Plan Register authored (`docs/11-ai-development/PHASE_PLAN_REGISTER.md`).
- [x] Dedicated Phase 4 Plan authored (`docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`).
- [x] Reusable Governance Templates created:
  - Phase Plan Template (`docs/11-ai-development/templates/PHASE_PLAN_TEMPLATE.md`).
  - Step Execution Plan Template (`docs/11-ai-development/templates/STEP_EXECUTION_PLAN_TEMPLATE.md`).
  - Agent Handoff Template (`docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`).
- [x] Root Governance Manifests established:
  - `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`.
- [x] Pull Request Governance established:
  - Mandatory PR policy, branch naming standards, conventional PR titles, and 11-section template (`.github/pull_request_template.md`).
- [x] Automated CI/CD workflow created: `.github/workflows/ci.yml`.
- [x] Strict 250 LOC file-size governance script enforced: `scripts/check-file-sizes.js`.
- [x] Markdown link validation script enforced: `scripts/validate-links.ts` (`pnpm lint:links`).
- [x] Database migration tool implemented: `scripts/migrate.ts` (`pnpm migration:up`, `pnpm migration:down`, `pnpm migration:status`).
- [x] Package manifests, TypeScript strict mode, ESLint (`@typescript-eslint/parser`), and Prettier configured (`package.json`, `tsconfig.json`, `.eslintrc.json`, `.prettierrc`, `.prettierignore`).
- [x] Core application entry bootstrap created: `src/index.ts`.
- [x] Architecture Decision Records created: `ADR-0001` through `ADR-0010` (`ADR-0010` accepted as target baseline; Express-on-Workers compatibility spike and Supavisor vs. Hyperdrive comparison required).
- [x] Deployment-specific security plan authored: `docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md` (7 production verification gates for Supabase managed PostgreSQL, including explicit SQLSTATE assertions).
- [x] Express on Cloudflare Workers Runtime Compatibility Spike — Step 4.1 (`INFRA-WORKERS-01.1`) Isolated Proof of Concept Completed (`spikes/workers-express/`): Successfully mounted authentic pipeline (AuthGuard, TenantContextMiddleware with TX 1, RbacGuard, QuotationController with TX 2, and standardized error middleware); verified 53/53 tests passing across 6 suites (including live `workerd` isolate execution via Wrangler v4.86, kernel PostgreSQL RLS adversarial queries under restricted non-superuser role `automora_app` with `FORCE RLS`, PostgreSQL transaction-local GUC cleanup semantics, and scoped `iconv-lite` shim); verified dry-run bundling under Wrangler with `nodejs_compat` (1.46 MB uncompressed, 259.6 KiB gzip); Step 4.2 (`INFRA-WORKERS-01.2`) and Phase 4 Step 2A.1 (`PROD-PHASE-04.1`) remain strictly frozen pending human review.
- [x] Customer Discovery & Workflow Validation Framework authored (`DISC-001`): Created discovery strategy, 6-persona interview guide, ethnographic workflow observation template, evidence register, 10-dimension problem validation scorecard, and report template (`docs/01-requirements/customer-discovery/`). Direct outreach staged pending human authorization.
- [x] Customer Discovery Baseline Review & Methodological Remediation completed (`DISC-002`): Formulated empirical hypothesis measurement protocols, Indian market INR turnover tiers, multi-dimensional complexity vectors, and scorecard threshold safeguards (`docs/audits/DISC-002_DISCOVERY_BASELINE_REVIEW.md`).
- [x] Final Discovery Governance Reconciliation completed (`DISC-003`): Reconciled status consistency across manifests, established the Tripartite Revenue Framework (ICP assumptions vs. segment envelopes vs. research cohorts), codified falsification safeguards for H1–H7, and formalized the 7-tier WTP ladder (`docs/audits/DISC-003_FINAL_DISCOVERY_GOVERNANCE_REVIEW.md`). Field outreach remains staged behind Gate 1.

### 1.2 Module Implementation Status (Canonical Status Lifecycle)

| Module / Workstream      |        Canonical Status        | Implementation Details & Verification                                                                                                                                                                                                                                                                                      |
| :----------------------- | :----------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`DISC-001`**           |     `VERIFIED` (Plan Only)     | Customer Discovery & Workflow Validation Planning Baseline. Strategy, 6-persona interview guide, observation template, evidence register, and scorecard authored (`docs/01-requirements/customer-discovery/`). Zero customer interviews conducted; market demand remains unvalidated. Field research staged behind Gate 1. |
| **`DISC-002`**           |    `VERIFIED` (Remediation)    | Discovery Baseline Adversarial Review & Methodological Remediation (`docs/audits/DISC-002_DISCOVERY_BASELINE_REVIEW.md`). Hardened hypothesis measurement protocols, Indian market INR turnover tiers, and scorecard limitations. Complete and verified.                                                                   |
| **`DISC-003`**           |  `VERIFIED` (Reconciliation)   | Final Discovery Governance Reconciliation (`docs/audits/DISC-003_FINAL_DISCOVERY_GOVERNANCE_REVIEW.md`). Reconciled status consistency, Tripartite Revenue Framework, falsification threshold safeguards (H1–H7), and 7-tier WTP Commitment Ladder.                                                                        |
| **`organization`**       |  `VERIFIED` (`PROD-PHASE-01`)  | Multi-tenancy schema, PostgreSQL RLS, Bcrypt hashing, JWT auth, RBAC, 33 tests.                                                                                                                                                                                                                                            |
| **`crm`**                | `VERIFIED` (`PROD-PHASE-02A`)  | Customers, Contacts, Leads, Follow-ups, Activity Timeline, State Machine (`lostReason` invariant), RLS on 5 tables, 20 tests.                                                                                                                                                                                              |
| **`enquiries`**          | `VERIFIED` (`PROD-PHASE-02B`)  | TechnicalEnquiry, EnquiryRequirement, TechnicalReview, Clarifications, Documents, Activity Timeline, RLS on 6 tables, 17 tests.                                                                                                                                                                                            |
| **`catalog`**            | `VERIFIED` (`PROD-PHASE-03.1`) | Categories, Products, Services, Price/Rate History, Activity Timeline, RLS on 6 tables, 9 tests.                                                                                                                                                                                                                           |
| **`suppliers`**          | `VERIFIED` (`PROD-PHASE-03.1`) | Suppliers, Contacts, Product Mappings, Supplier Quotations, Dynamic Expiry, RLS on 6 tables, 13 tests.                                                                                                                                                                                                                     |
| **`quotations`**         | `VERIFIED` (`PROD-PHASE-03.2`) | All findings remediated and re-audit conditions closed. 159 tests passing across 39 suites. Zero-value quotations and null zero-revenue margins verified.                                                                                                                                                                  |
| **`approvals`**          |  `APPROVED` (`PROD-PHASE-04`)  | Approval Matrix policy engine; multi-tier routing (Step 2A.1 FROZEN pending human authorization).                                                                                                                                                                                                                          |
| **`dispatch`**           |  `PROPOSED` (`PROD-PHASE-05`)  | PDF Proposal Generation & Customer Quotation Dispatch.                                                                                                                                                                                                                                                                     |
| **`portal`**             |  `PROPOSED` (`PROD-PHASE-06`)  | Customer Review Portal & Quotation Acceptance.                                                                                                                                                                                                                                                                             |
| **`orders`**             |  `PROPOSED` (`PROD-PHASE-07`)  | Sales Order Conversion & Baseline Freeze.                                                                                                                                                                                                                                                                                  |
| **`procurement`**        |  `PROPOSED` (`PROD-PHASE-08`)  | Procurement & Purchase Order Management.                                                                                                                                                                                                                                                                                   |
| **`engineering`**        |  `PROPOSED` (`PROD-PHASE-09`)  | Engineering Handover & Bill of Materials Expansion.                                                                                                                                                                                                                                                                        |
| **`manufacturing`**      |  `PROPOSED` (`PROD-PHASE-10`)  | Panel Workshop & Assembly Tracking.                                                                                                                                                                                                                                                                                        |
| **`commissioning`**      |  `PROPOSED` (`PROD-PHASE-11`)  | Site Commissioning & Field Acceptance (FAT / SAT).                                                                                                                                                                                                                                                                         |
| **`invoicing`**          |  `PROPOSED` (`PROD-PHASE-12`)  | Commercial Invoicing & Billing Integration.                                                                                                                                                                                                                                                                                |
| **`service`**            |  `PROPOSED` (`PROD-PHASE-13`)  | Field Service Desk & Warranty Management.                                                                                                                                                                                                                                                                                  |
| **`amc`**                |  `PROPOSED` (`PROD-PHASE-14`)  | Annual Maintenance Contract Management.                                                                                                                                                                                                                                                                                    |
| **`analytics`**          |  `PROPOSED` (`PROD-PHASE-15`)  | Industrial Analytics & Real-Time Profitability.                                                                                                                                                                                                                                                                            |
| **`integrations`**       |  `PROPOSED` (`PROD-PHASE-16`)  | Enterprise Integrations, SCADA/IoT Telemetry.                                                                                                                                                                                                                                                                              |
| **`INFRA-WORKERS-01.1`** |   `VERIFIED` (Workers Spike)   | Isolated native HTTP bridge proof of concept (53 tests passing across 6 suites).                                                                                                                                                                                                                                           |
| **`INFRA-WORKERS-01.2`** |   `PROPOSED` (Workers Spike)   | Staging connectivity & pooler benchmarking (**FROZEN** pending human authorization).                                                                                                                                                                                                                                       |

### 1.3 Evidence Traceability Mapping for Completed & Verified Phases

| Phase ID                 | Approved Acceptance Criteria                                                                | Technical Verification Report                                                        | Exact Test Evidence                                                | Technical Status |     Human Acceptance Status     |
| :----------------------- | :------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------- | :--------------: | :-----------------------------: |
| **`PROD-PHASE-00`**      | Clean repository baseline, 250 LOC check, ESLint boundaries, TS strict mode, CI/CD pipeline | `docs/audits/INITIAL_REPOSITORY_AUDIT.md`, `SECONDARY_GOVERNANCE_AUDIT.md`           | All 6 Quality Gates PASS (0 errors, 0 warnings)                    |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261112-01`) |
| **`PROD-PHASE-01`**      | Multi-tenancy schema, kernel RLS with `FORCE RLS`, JWT lifecycle, RBAC guards               | `docs/audits/PHASE_1_VERIFICATION.md`, `PHASE_1_SECURITY_AUDIT.md`                   | 33 passed across 8 suites (live PostgreSQL)                        |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261112-02`) |
| **`PROD-PHASE-02A`**     | Customers, contacts, leads, follow-ups, activity timeline, `lostReason` state invariant     | `docs/audits/PHASE_2A_VERIFICATION.md`                                               | 20 passed across 6 suites (live PostgreSQL)                        |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261112-03`) |
| **`PROD-PHASE-02B`**     | Technical enquiry intake, requirement items, technical reviews, clarifications, documents   | `docs/audits/PHASE_2B_VERIFICATION.md`                                               | 17 passed across 5 suites (live PostgreSQL)                        |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261112-04`) |
| **`PROD-PHASE-03.1`**    | Catalog products/services, rate history, suppliers, contacts, vendor quotes, dynamic expiry | `docs/audits/PHASE_3_STEP_1_VERIFICATION.md`, `PHASE_3_STEP_1_REMEDIATION_REPORT.md` | 39 passed across 10 suites (17 catalog + 22 suppliers)             |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261113-01`) |
| **`PROD-PHASE-03.2`**    | Hierarchical BOM, deterministic margin math, revision immutability, zero-value quotes       | `docs/audits/PHASE_3_STEP_2_VERIFICATION.md`, `PHASE_3_STEP_2_CONDITION_CLOSURE.md`  | 50 passed across 17 suites (cumulative core: 159 across 39 suites) |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261114-01`) |
| **`INFRA-WORKERS-01.1`** | Native HTTP bridge POC on Workers, authentic pipeline, PostgreSQL RLS adversarial queries   | `spikes/workers-express/README.md`                                                   | 53 passed across 6 suites (8 workerd + 45 PG/bridge)               |    `VERIFIED`    | `ACCEPTED` (`AUTH-20261115-05`) |

---

## 2. Technical Invariants & Verification Status (Direct Execution)

All quality checks execute cleanly without shell masking:

| Quality Gate                             | Tool / Command      |  Status  | Verified Execution Details                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| :--------------------------------------- | :------------------ | :------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **File Size Governance ($\le 250$ LOC)** | `pnpm check-size`   | **PASS** | Audited: 232 source files; 0 violations. All strictly $\le 250$ LOC.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **ESLint & Boundary Enforcement**        | `pnpm lint`         | **PASS** | TypeScript parser configured; module boundaries enforced; 0 errs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Prettier Format Check**                | `pnpm format:check` | **PASS** | Checked all files; 100% compliant with Prettier config.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **TypeScript Strict Compilation**        | `pnpm typecheck`    | **PASS** | `tsc --noEmit` exits with 0 errors in strict mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Vitest Test Suite**                    | `pnpm test`         | **PASS** | 212 passed across 45 test suites (tested against `postgres:16` in CI and PostgreSQL 18.6 locally):<br/>• **15 Pure Unit Tests across 3 Suites:** 8 financial calculation math (4 in `financial-calculation-discounts.test.ts` + 4 in `financial-calculation-pricing.test.ts`) + 7 iconv shim (`iconv-shim.test.ts`).<br/>• **166 Live PostgreSQL Integration & RLS Tests across 39 Suites:** 151 core (`src/modules/**/__tests__/*`) + 15 spike live PG (`adversarial-rls.test.ts`, `connection-cleanup.test.ts`).<br/>• **8 Live `workerd` Isolate Tests across 1 Suite:** `native-workerd.test.ts` via Wrangler v4.86.<br/>• **23 HTTP Bridge & Pipeline Tests across 2 Suites:** `spike-http.test.ts`, `spike-pipeline.test.ts`. |
| **Markdown Link Validation**             | `pnpm lint:links`   | **PASS** | 163+ markdown files audited; 0 broken links or anchors.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Production Build**                     | `pnpm build`        | **PASS** | `tsc -p tsconfig.json` outputs clean build in `dist/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Database Migrations**                  | `pnpm migration:up` | **PASS** | Migrations 001 through 010 applied and fully reversible.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

> [!NOTE]
> **Branch Protection Technical Status:**  
> Native GitHub branch protection is verified unavailable for this private repository under the GitHub Free plan (`gh api .../protection` -> HTTP 403).  
> PR merge requirements and direct push prohibitions are strictly enforced via organizational policy and AI governance ([AGENTS.md](../../AGENTS.md)). Direct pushes are not technically blocked by the GitHub API.

---

## 3. Implemented Database Schema (34 Tables Total + Migration 008)

### Hardening & Remediation (Migration 007)

- Composite Foreign Keys: Enforced tenant ownership on all catalog/supplier relations (`(organization_id, referenced_id)`).
- RLS Restructuring: Recreated all 12 policies as `base_permissive` + `tenant_isolation AS RESTRICTIVE`.
- Soft-Delete Indexes: Converted total constraints to partial unique indexes `WHERE deleted_at IS NULL`.
- Numeric Check Constraints: `discount_percent BETWEEN 0 AND 100`, `quantity > 0`, `unit_cost >= 0`, `net_unit_cost >= 0`.
- Permission Seed: Added `catalog:manage_prices` for `ORG_ADMIN`, `MANAGING_DIRECTOR`, and `FINANCE_CONTROLLER`.

### Phase 1: Identity & Multi-Tenancy Foundation (7 Tables)

1. `organizations`: Core tenant entity. RLS: `FORCE ROW LEVEL SECURITY`.
2. `users`: Global platform identities.
3. `organization_memberships`: User-to-tenant binding. RLS: `FORCE ROW LEVEL SECURITY`.
4. `permissions`: System capability catalog.
5. `roles`: Hybrid global system roles + tenant-scoped custom roles. RLS: `FORCE ROW LEVEL SECURITY`.
6. `role_permissions`: Mapping permissions to roles.
7. `membership_roles`: Role assignment per membership in tenant. RLS: `FORCE ROW LEVEL SECURITY`.

### Phase 2A: CRM Foundation (5 Tables)

8. `customers`: Commercial accounts (`name`, `code`, `customer_type`, `industry`, `gstin`, `pan`, addresses, `status`, `deleted_at`). RLS: `FORCE ROW LEVEL SECURITY`.
9. `customer_contacts`: Customer individuals (`customer_id`, `first_name`, `last_name`, `designation`, `department`, `email`, `phone`, `is_primary`, `status`). RLS: `FORCE ROW LEVEL SECURITY`.
10. `leads`: Inquiries/Opportunities (`title`, `source`, `customer_id`, `contact_id`, `assigned_to`, `priority`, `status`, `estimated_value`, `lost_reason`). RLS: `FORCE ROW LEVEL SECURITY`.
11. `lead_follow_ups`: Scheduled follow-ups (`lead_id`, `scheduled_at`, `assigned_to`, `follow_up_type`, `outcome`, `status`). RLS: `FORCE ROW LEVEL SECURITY`.
12. `crm_activities`: Immutable audit log (`entity_type`, `entity_id`, `actor_id`, `activity_type`, `description`, `metadata`). RLS: `FORCE ROW LEVEL SECURITY`.

### Phase 2B: Technical Enquiry Management Foundation (6 Tables)

13. `enquiries`: Industrial RFQs/enquiries (`organization_id`, `enquiry_number`, `customer_id`, `contact_id`, `lead_id`, `source`, `title`, `description`, `application_type`, `plant_site_info`, `priority`, `received_date`, `required_delivery_date`, `sales_owner_id`, `technical_reviewer_id`, `status`, `rejection_reason`). RLS: `FORCE ROW LEVEL SECURITY`.
14. `enquiry_requirements`: Technical specifications (`enquiry_id`, `title`, `description`, `technical_parameter`, `required_value`, `unit`, `data_type`, `is_mandatory`, `source_reference`, `remarks`, `status`). RLS: `FORCE ROW LEVEL SECURITY`.
15. `enquiry_technical_reviews`: Engineering reviews (`enquiry_id`, `reviewer_id`, `review_status`, `feasibility_assessment`, `outcome`, `technical_observations`, `missing_information`, `review_date`). RLS: `FORCE ROW LEVEL SECURITY`.
16. `enquiry_clarifications`: Technical clarification threads (`enquiry_id`, `requirement_id`, `question`, `customer_response`, `raised_by`, `assigned_to`, `status`, `resolved_at`). RLS: `FORCE ROW LEVEL SECURITY`.
17. `enquiry_documents`: Document metadata with storage references (`enquiry_id`, `document_name`, `document_type`, `storage_reference`, `mime_type`, `file_size_bytes`, `uploaded_by`, `version`). RLS: `FORCE ROW LEVEL SECURITY`.
18. `enquiry_activities`: Immutable audit timeline (`enquiry_id`, `actor_id`, `activity_type`, `description`, `metadata`, `created_at`). RLS: `FORCE ROW LEVEL SECURITY`.

### Phase 3 Step 1: Catalogue & Supplier Foundation (12 Tables)

19. `catalog_categories`: Hierarchical category classification tree with parent references. RLS: `FORCE ROW LEVEL SECURITY`.
20. `catalog_products`: Master component/equipment catalog with SKU & part numbers. RLS: `FORCE ROW LEVEL SECURITY`.
21. `catalog_product_price_history`: Immutable audit log of list price adjustments. RLS: `FORCE ROW LEVEL SECURITY`.
22. `catalog_services`: Industrial service offerings & hourly/daily rates. RLS: `FORCE ROW LEVEL SECURITY`.
23. `catalog_service_rate_history`: Immutable audit log of service rate changes. RLS: `FORCE ROW LEVEL SECURITY`.
24. `catalog_activities`: Audit trail of catalog master record mutations. RLS: `FORCE ROW LEVEL SECURITY`.
25. `suppliers`: Supplier master with commercial and rating metadata. RLS: `FORCE ROW LEVEL SECURITY`.
26. `supplier_contacts`: Contact individuals associated with suppliers. RLS: `FORCE ROW LEVEL SECURITY`.
27. `supplier_product_mappings`: Vendor discounts and lead times per catalog item. RLS: `FORCE ROW LEVEL SECURITY`.
28. `supplier_quotations`: Vendor quotations with revision chain and validity. RLS: `FORCE ROW LEVEL SECURITY`.
29. `supplier_quotation_items`: Snapshotted line items with net unit cost. RLS: `FORCE ROW LEVEL SECURITY`.
30. `supplier_activities`: Audit trail of supplier master record mutations. RLS: `FORCE ROW LEVEL SECURITY`.

### Phase 3 Step 2: Quotation Core & Financial Calculation Engine (4 Tables)

31. `quotations`: Quotation container entity (`organization_id`, `quotation_number`, `customer_id`, `contact_id`, `enquiry_id`, `lead_id`, `status`, `current_version_number`, `current_version_id`). RLS: `FORCE ROW LEVEL SECURITY`.
32. `quotation_versions`: Version-controlled commercial revisions (`organization_id`, `quotation_id`, `version_number`, `status`, `change_reason`, `pricing_mode`, `tax_treatment`, `base_subtotal`, `base_taxes`, `base_grand_total`, `total_cost`, `true_gross_profit`, `true_gross_margin_percent`, `technical_scope_snapshot`, `financial_calculation_snapshot`, `approval_proof_digest`, `approval_proof`). RLS: `FORCE ROW LEVEL SECURITY` & `enforce_quotation_version_immutability()`.
33. `quotation_line_items`: Hierarchical BOM line items (`organization_id`, `quotation_version_id`, `parent_item_id`, `item_group`, `item_type`, `catalog_product_id`, `supplier_quotation_item_id`, `part_number`, `quantity`, `unit_cost`, `unit_selling_price`, `line_discount_percent`, `tax_rate_percent`, `is_optional`). RLS: `FORCE ROW LEVEL SECURITY`.
34. `quotation_activities`: Audit trail of quotation lifecycle transitions and revision events. RLS: `FORCE ROW LEVEL SECURITY`.

### Phase 3 Step 2 Condition Closure & Hardening (Migration 010)

- Nullable Margins & Markups: Altered `quotation_versions.true_gross_margin_percent`, `true_markup_percent`, and `quotation_line_items.gross_margin_percent`, `markup_percent` to allow `NULL` for zero-revenue scenarios.
- NULL-Safe Trigger Immutability: Rewrote `enforce_quotation_version_immutability()` using `IS DISTINCT FROM` for safe checks when values are `NULL`.
- Zero-Value Quotations: Removed `baseGrandTotal <= 0n` lifecycle blocker to allow legitimate zero-value proposals (warranty replacements, complimentary concessions) while strictly rejecting negative grand totals.

---

## 4. Current Milestone: `PROD-PHASE-04` Final Closure Corrections Completed (Awaiting Step 2A.1 Authorization)

The authoritative security specifications, threat models, and verification protocols for `PROD-PHASE-04` have been established across:

- [`docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`](phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md)
- [`docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`](../audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md)
- [`docs/audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md`](../audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md)
- [`docs/audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`](../audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md)
- [`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md`](../audits/PHASE_4_IMPLEMENTATION_PLAN.md)

1. **Definitive Security Invariants & Corrections Established:**
   - **Final Closure Corrections Verdict:** PASS (Sufficiently specified for Step 2A.1 implementation planning).
   - Resolves the 5 final critical issues: 13-field canonical KMS payload, mandatory `IAuthoritativeApprovalVerifier` across all 8 commercial consequence paths, terminal immutable rejection lifecycle (`UNDER_REVIEW -> REJECTED -> new revision branch -> DRAFT`), exact RFC 3161 message imprint (`FinalizationDigest || signatureDer`) and evidentiary limits, and multi-currency FX snapshot binding (24h max age, fail-closed).
2. **Quality Gates Active:** All quality gates pass cleanly (`check-size` $\le 250$ LOC across 232 source files, `lint`, `typecheck`, `format:check`, `test` with 212 tests in 45 suites, `build`).
3. **Database Migrations:** Migrations 001 through 010 applied and fully reversible.
4. **Implementation Boundary:** `PROD-PHASE-04` remains strictly in planning, documentation, and security specification. Explicitly **no application source code, database migrations, APIs, or UI** have been implemented for Phase 4.

**Upcoming Step:** Await explicit human review and authorization before beginning Step 2A.1 (Approval Schema Foundation).
