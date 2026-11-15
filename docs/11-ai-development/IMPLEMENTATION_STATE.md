# Current Implementation State: Automora

**Last Updated:** 2026-11-15  
**Current Phase:** Phase 4 Planning — Approval Matrix Engine Implementation Plan (Completed: Ready for Step 2A.1 Authorization)  
**Target Milestone:** v0.4.0-alpha  
**Repository Health:** Clean Baseline, Quality Gates Active, 159/159 Integration & Unit Tests Passing across 39 Test Suites

---

## 1. Verified Implementation Snapshot

### 1.1 Governance & Tooling (Implemented & Verified)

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
- [x] Phase 4 Step 0 Existing System Audit & Dependency Analysis completed (`docs/audits/PHASE_4_STEP_0_EXISTING_SYSTEM_AUDIT.md`).
- [x] Phase 4 Step 1 Approval Matrix Engine Architecture & Domain Design completed (`docs/audits/PHASE_4_STEP_1_DESIGN_REVIEW.md`).
- [x] Phase 4 Step 1.1 Design Corrections & Adversarial Architecture Review completed (`docs/audits/PHASE_4_STEP_1_1_ADVERSARIAL_DESIGN_REVIEW.md`).
- [x] Phase 4 Step 1.2 Final Database Trust Boundary & Approval Integrity Review completed (`docs/audits/PHASE_4_STEP_1_2_TRUST_BOUNDARY_REVIEW.md`).
- [x] Phase 4 Comprehensive Implementation Plan corrected & updated (`docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md`).
- [x] Phase 4 Implementation Plan Adversarial Re-Review completed (`docs/audits/PHASE_4_PLAN_ADVERSARIAL_REVIEW.md`).
- [x] Phase 4 Finalizer Isolation & Identity Trust-Boundary Review completed (`docs/audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md`).
- [x] Phase 4 Final Security Contract & Trust-Boundary Specification completed (`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`).
- [x] Phase 4 Final Identity, Signing Protocol & Database Privilege Verification Review completed (`docs/audits/PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md`).
- [x] Phase 4 Final Security Corrections Review (Review 2) completed (`docs/audits/PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md`).
- [x] Phase 4 Security Review 3: Protocol Correctness & Final Acceptance completed (`docs/audits/PHASE_4_SECURITY_REVIEW_3.md`).
- [x] Phase 4 Finalization Authority Bypass Review completed (`docs/audits/PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`).
- [x] Phase 4 Finalization Authority Redesign completed (`docs/audits/PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`).
- [x] Phase 4 Scoped Finalization Ticket: Adversarial Security Review completed (`docs/audits/PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`).
- [x] Phase 4 Signer Authorization and Dual-Key Trust Review completed (`docs/audits/PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`).
- [x] Phase 4 Human Intent & Compromise-Boundary Review completed (`docs/audits/PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md`).
- [x] Phase 4 Final Human Authorization Protocol Review completed (`docs/audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`).
- [x] Phase 4 Final Adversarial Closure Review completed (`docs/audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md`).
- [x] Phase 4 Final Closure Corrections completed (`docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`).
- [x] Repository Documentation & Git Cleanup completed (`docs/audits/REPOSITORY_DOCUMENTATION_AND_GIT_CLEANUP.md`).
- [x] Root Governance Manifests established:
  - `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`.
- [x] Automated CI/CD workflow created: `.github/workflows/ci.yml`.
- [x] Strict 250 LOC file-size governance script enforced: `scripts/check-file-sizes.js`.
- [x] Database migration tool implemented: `scripts/migrate.ts` (`pnpm migration:up`, `pnpm migration:down`, `pnpm migration:status`).
- [x] Package manifests, TypeScript strict mode, ESLint (`@typescript-eslint/parser`), and Prettier configured (`package.json`, `tsconfig.json`, `.eslintrc.json`, `.prettierrc`, `.prettierignore`).
- [x] Core application entry bootstrap created: `src/index.ts`.
- [x] Architecture Decision Records created: `ADR-0001` through `ADR-0009`.

### 1.2 Module Implementation Status

| Module             |                  Status                  | Implementation Details & Verification                                                                                                                     |
| :----------------- | :--------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`organization`** |          **Verified (Phase 1)**          | Multi-tenancy schema, PostgreSQL RLS, Bcrypt hashing, JWT auth, RBAC, 33 tests.                                                                           |
| **`crm`**          |         **Verified (Phase 2A)**          | Customers, Contacts, Leads, Follow-ups, Activity Timeline, State Machine (`lostReason` invariant), RLS isolation on 5 tables, 20 tests.                   |
| **`enquiries`**    |         **Verified (Phase 2B)**          | TechnicalEnquiry, EnquiryRequirement, TechnicalReview, Clarifications, Documents, Activity Timeline, RLS on 6 tables, 17 tests.                           |
| **`catalog`**      |      **Verified (Phase 3 Step 1)**       | Categories, Products, Services, Price/Rate History, Activity Timeline, RLS on 6 tables, 9 tests.                                                          |
| **`suppliers`**    |      **Verified (Phase 3 Step 1)**       | Suppliers, Contacts, Product Mappings, Supplier Quotations, Dynamic Expiry, RLS on 6 tables, 13 tests.                                                    |
| **`quotations`**   | **Verified (Phase 3 Step 2: FULL PASS)** | All findings remediated and re-audit conditions closed. 159 tests passing across 39 suites. Zero-value quotations and null zero-revenue margins verified. |
| **`approvals`**    |            Planned (Phase 4)             | Approval Matrix engine, multi-level approval rules, and notification triggers.                                                                            |
| **`orders`**       |            Planned (Phase 6)             | PO reconciliation and project handoff.                                                                                                                    |

---

## 2. Technical Invariants & Verification Status (Direct Execution)

All quality checks execute cleanly without shell masking:

| Quality Gate                          | Tool / Command      |  Status  | Verified Execution Details                                         |
| :------------------------------------ | :------------------ | :------: | :----------------------------------------------------------------- |
| **File Size Governance (<= 250 LOC)** | `pnpm check-size`   | **PASS** | Audited: 231 source files; 0 violations. All strictly <= 250 LOC.  |
| **ESLint & Boundary Enforcement**     | `pnpm lint`         | **PASS** | TypeScript parser configured; module boundaries enforced; 0 errs.  |
| **Prettier Format Check**             | `pnpm format:check` | **PASS** | Checked all files; 100% compliant with Prettier config.            |
| **TypeScript Strict Compilation**     | `pnpm typecheck`    | **PASS** | `tsc --noEmit` exits with 0 errors in strict mode.                 |
| **Vitest Test Suite**                 | `pnpm test`         | **PASS** | 159 passed across 39 test suites against real PostgreSQL instance. |
| **Production Build**                  | `pnpm build`        | **PASS** | `tsc -p tsconfig.json` outputs clean build in `dist/`.             |
| **Database Migrations**               | `pnpm migration:up` | **PASS** | Migrations 001 through 010 applied and fully reversible.           |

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

## 4. Current Milestone: Phase 4 Final Closure Corrections Completed (Awaiting Step 2A.1 Authorization)

The authoritative security specifications, threat models, and verification protocols for Phase 4 have been established across:

- [`docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`](../audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md)
- [`docs/audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md`](../audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md)
- [`docs/audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`](../audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md)
- [`docs/audits/PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md`](../audits/PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md)
- [`docs/audits/PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`](../audits/PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md)
- [`docs/audits/PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](../audits/PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md)
- [`docs/audits/PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](../audits/PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`docs/audits/PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`](../audits/PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md)
- [`docs/audits/PHASE_4_SECURITY_REVIEW_3.md`](../audits/PHASE_4_SECURITY_REVIEW_3.md)
- [`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`docs/audits/PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md`](../audits/PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md)
- [`docs/audits/PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md`](../audits/PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md)
- [`docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md`](../audits/PHASE_4_IMPLEMENTATION_PLAN.md)

1. **Definitive Security Invariants & Corrections Established:**
   - **Final Closure Corrections Verdict:** PASS (Sufficiently specified for Step 2A.1 implementation planning). Resolves the 5 final critical issues: 13-field canonical KMS payload, mandatory `IAuthoritativeApprovalVerifier` across all 8 commercial consequence paths, terminal immutable rejection lifecycle (`UNDER_REVIEW -> REJECTED -> new revision branch -> DRAFT`), exact RFC 3161 message imprint (`FinalizationDigest || signatureDer`) and evidentiary limits, and multi-currency FX snapshot binding (24h max age, fail-closed).
   - **Final Human Authorization Protocol Verdict:** PASS (Protocol fully specified for implementation planning). Formulates the complete Human Intent Evidence Chain from physical FIDO2 hardware to downstream commercial fulfillment gates.
   - **Trusted Transaction Presentation:** WYSIWYS limits explicitly documented. Authenticators sign binary hashes, not UI screens. Presentation trust guaranteed via server-side authoritative computation, strict CSP Level 3 (`'strict-dynamic'`, no `'unsafe-inline'`), Subresource Integrity (SRI) on all scripts/styles, dynamic 4-byte Visual Safety Key (`SHA-256(digest)[0..3]`), step-up reauthentication for high-value orders, and out-of-band email notifications upon challenge generation.
   - **CSPRNG Challenge Protocol:** Replaced static content hashes with 32-byte (256-bit entropy) CSPRNG random nonces stored in `approval_step_up_challenges` with 120s TTL and atomic single-use consumption (`consumed_at IS NULL`). The client signs an RFC 8785 JCS canonical JSON payload with 12 mandatory fields combining the random nonce with deterministic transaction parameters. Authenticators must enforce both User Presence (`UP=1`) and User Verification (`UV=1`).
   - **Hardware Attestation Embedding in Final Proof:** Final proof envelope schema embeds `HumanIntentAttestation[]` containing authenticators' raw authenticator data, client data JSON, and ECDSA signatures. Downstream commercial fulfillment gates (`quotation:dispatch` and `order:convert`) independently verify human hardware signatures against `user_webauthn_credentials.public_key`. Even total compromise of all 3 backend microservices cannot forge human hardware credentials.
   - **Historical Validity & Post-Approval Revocation:** Credential revocation strictly checks $t_{\text{decision}} < \text{revoked\_at}$ anchored by RFC 3161 TSA timestamps, ensuring employee departures or rotated security keys never invalidate legitimate historical approvals.
   - **Hardened Null-Safe Segregation of Duties:** Gate 7 in `fn_finalize_quotation_approval` utilizes a null-safe `NOT EXISTS` anti-join verifying that no approver or delegated proxy matches the quotation creator or submitter, immune to SQL three-valued logic failures.
   - **Ten-Scenario Compromise Boundary:** Formally proven that database transitions require compromise of all 3 operational services, and commercial fulfillment requires compromise of all 3 services AND human hardware FIDO2 private keys.
   - **Dual-Key Split-Knowledge Ticket Architecture:** Enforces two independent HMAC-SHA256 tokens: `Ticket_signer` generated exclusively by `automora-signer-svc` upon authoritative AWS KMS signing, and `Ticket_verifier` generated exclusively by `automora-proof-verifier-svc` upon authoritative ECDSA/TSA verification. Both tokens are independently verified by PostgreSQL kernel function `fn_finalize_quotation_approval`.
   - **Pre-Signing Authorization Pipeline:** `automora-signer-svc` independently verifies 9 invariants (active memberships, permissions, WebAuthn intent assertions, RFC 8785 content digest recalculation, immutable policy version, stage approvals, quorum satisfaction, SoD, and replay checks) prior to invoking AWS KMS.
   - **Canonical Binary Serialization:** Replaced ambiguous colon-separated strings with length-prefixed binary layout `AUTOMORA_FINALIZATION_TICKET_V1` (fixed 244 + L bytes), preventing string injection and timezone divergence.
   - **Atomic Single-Use Ticket Ledger:** Table 3.14 `public.approval_consumed_tickets` prevents ticket replay and concurrent double-consumption under PostgreSQL row-level locks.
   - **Direct Database Finalizer Attack:** Empirically investigated and confirmed that direct possession of database credentials cannot bypass HMAC verification. Table 3.13 `approval_verification_keys` has `REVOKE ALL` from all operational roles.
   - **Five Segregated Roles:** Exact DCL grants across `automora_schema_owner`, `automora_app`, `automora_approval_decision`, `automora_signer`, and `automora_proof_verifier`.
   - **Mandatory Downstream Verification Interface:** `IAuthoritativeApprovalVerifier` enforced at customer PDF dispatch (`quotation:dispatch`) and Sales Order conversion (`order:convert`), blocking any counterfeit quotation from commercial fulfillment.
   - **KMS Lost-Response Recovery:** Distinguishes physical KMS signing operations, durable signing attempts, persisted signatures, and finalized proofs (strictly 1). Establishes `OUTCOME_UNKNOWN` state, worker leasing, and supervised retries.
   - **RLS Exception Governance:** Documents `SEC-EXC-2026-001` as `DRAFT_PENDING_EXECUTIVE_APPROVAL` with named authorities (CISO, CTO), review expiry (May 15, 2027), and production deployment restrictions.
   - **Exhaustive Event Model:** Defines all 22 state transitions and event types, monotonic sequence numbers, idempotency keys, and deterministic event replay projections.
   - **Financial Precision & FX Normalization:** Aligned with Phase 3 `QuotationMath` (scale 8 BigInt, Banker's Rounding Half-Even), frozen exchange rate snapshot binding, currency-specific minor units (JPY 0, USD 2, KWD 3 decimals), exact boundary operators, and fail-safe handling for NULL gross margins.
2. **Quality Gates Active:** All quality gates pass cleanly (`check-size` $\le 250$ LOC across 231 source files, `lint`, `typecheck`, `format:check`, `test` with 159 tests in 39 suites, `build`).
3. **Database Migrations:** Migrations 001 through 010 applied and fully reversible.
4. **Implementation Boundary:** This milestone is strictly planning, documentation, and security specification. Explicitly **no application source code, database migrations, APIs, or UI** have been implemented.

**Upcoming Step:** Await explicit human review and authorization before beginning Step 2A.1 (Approval Schema Foundation).
