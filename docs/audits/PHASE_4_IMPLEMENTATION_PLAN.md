# Automora Phase 4: Approval Matrix Engine & Multi-Level Approval Workflows — Comprehensive Implementation Plan

**Document ID:** `docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md`  
**Creation Date:** 2026-11-14  
**Author:** AI Coding Agent (Automora Software Architecture & Security)  
**Status:** PROPOSED IMPLEMENTATION PLAN — PENDING HUMAN AUTHORIZATION  
**Execution Scope:** Strictly Planning & Documentation. No application code, database migrations, or database modifications permitted until explicit human approval.  
**Baseline Git Commit:** `627aa3799c6543cd42386436a2b632e0975feffd` on branch `main`  
**Target Module:** `@/modules/approvals` & `@/modules/quotations`

---

## 1. Executive Summary & Governance Mandate

This document establishes the definitive, granular, and phased engineering plan for implementing **Phase 4: Approval Matrix Engine & Multi-Level Approval Workflows** in Automora.

In industrial automation and process engineering, quotations represent legally, commercially, and operationally binding contractual commitments. An unvetted quotation dispatched with compressed gross margins, unapproved discount schedules, or unfulfillable technical BOMs can cause catastrophic financial losses and existential commercial liabilities.

Phase 4 introduces an autonomous bounded context `@/modules/approvals` that operates seamlessly with `@/modules/quotations` and `@/modules/organization` within Automora's **Modular Monolith** architecture. To prevent monolithic, unreviewable changes, eliminate hidden security assumptions, and guarantee zero violations of CI quality gates (including the strict $\le 250$ LOC ceiling), Phase 4 is deconstructed into **11 independently verifiable, testable, and reviewable steps** (Steps 2A.1 through 2G).

---

## 2. Architecture & Design Decision Status

To maintain intellectual honesty, all architectural elements are explicitly categorized:

### 2.1 Established Design Decisions (Confirmed & Grounded in Repository Code)

1. **Modular Monolith Boundary:** `@/modules/approvals` owns approval policies, rule definitions, stage execution, assignments, decisions, delegations, and proof generation. `@/modules/quotations` retains exclusive ownership of quotation versions, BOM structures, financial calculations, and quotation lifecycle states.
2. **Encapsulation via Public API:** Inter-module communication occurs strictly via `@/modules/approvals` and `@/modules/quotations` public entry points. Direct database table access or deep infrastructure imports across modules are prohibited and enforced by ESLint.
3. **Database Multi-Tenancy:** Every table contains `organization_id UUID NOT NULL` and enforces PostgreSQL `FORCE ROW LEVEL SECURITY` with restrictive policies using `app.current_tenant_id`.
4. **Composite Foreign Keys:** All cross-table references within the tenant boundary enforce composite foreign keys `(organization_id, referenced_id)` referencing composite unique constraints on parent tables.
5. **Banker's Rounding & Financial Determinism:** All arithmetic evaluation relies on fixed-point arithmetic (`QuotationMath` scale 8, Banker's Rounding Half-Even) to eliminate floating-point imprecision.
6. **Revision Immutability:** Once submitted for approval, a quotation version cannot be edited in place. Both `REJECTED` and `REVISION_REQUIRED` permanently lock the version, requiring a branched revision (`rev + 1`) for any subsequent resubmission.

### 2.2 Corrected & Authoritative Design Decisions (Phase 4 Standards)

1. **CRIT-01 Trusted Database Finalization Boundary:**
   - Ordinary application database role `automora_app` is blocked at the database kernel level by trigger `trg_protect_quotation_approval_transition` from directly updating `quotation_versions.status` to `APPROVED`.
   - Transition to `APPROVED` can only occur through the privileged stored procedure `fn_finalize_quotation_approval` (`SECURITY DEFINER`, owned by `automora_schema_owner`), with execution granted strictly to the dedicated service role `automora_approval_finalizer`.
2. **CRIT-02 Managed KMS Asymmetric Signing Architecture:**
   - Definitive selection: Managed KMS Asymmetric Cryptographic Signing (ECDSA P-256 with SHA-256, NIST P-256 / secp256r1) with non-exportable private keys in KMS HSM.
   - Private key never leaves the KMS HSM boundary. Downstream verification runs offline using public keys.
3. **CRIT-03 Trusted Actor Identity Binding:**
   - Identity derived strictly from cryptographic JWT claims at API gateway. No caller-supplied actor IDs accepted in DTOs.
   - Database session variables (`SET LOCAL app.current_user_id`) enforced by kernel triggers on `approval_decision_records`.
4. **HIGH-01 RFC 8785 Canonical Content Digest Scheme:**
   - Complete inclusion/exclusion matrix. Numeric precision derived from existing calculation contract: Currency/Costs (scale 4, `NUMERIC(15, 4)`), Quantities (scale 3, `NUMERIC(12, 3)`), Exchange Rates (scale 6, `NUMERIC(15, 6)`), Percentages (scale 2, `NUMERIC(5, 2)` or `null` if revenue = 0).
5. **HIGH-02 Deterministic Policy Composition (`RULE_COMPOSITE_UNION`):**
   - Single active policy version per tenant. All matching rules merge stages deterministically by global canonical stage keys (`TECHNICAL_REVIEW`, `COMMERCIAL_REVIEW`, `FINANCIAL_REVIEW`, `EXECUTIVE_REVIEW`), uniting assignees, enforcing the strictest quorum, and adopting the minimum SLA. Fail-closed default.
6. **HIGH-03 Tenant Membership Integrity:**
   - Strict active tenant membership check (`status = 'ACTIVE'`). Inactive/suspended approvers invalidated mid-flight with automatic escalation to fallback role (`ORG_ADMIN`).
7. **HIGH-04 Multi-Environment Rollback and Recovery:**
   - Disposable test rollback (clean teardown via `.down.sql`), development rollback (down migration + seed reset), and production recovery (expand-and-contract, feature flags, zero-downtime additive hotfix migrations; never run destructive down migrations in production).

### 2.3 Unresolved Questions & Explicit MVP Baselines

1. **Minor Technical Amendments Post-Approval:** Strictly prohibited in MVP. Any alteration requires branching a new revision (`rev + 1`).
2. **Background Cron SLA Escalation Scheduler:** Synchronous on-demand endpoint `POST /api/v1/approvals/requests/:id/check-sla` implemented for MVP. Background cron daemons deferred to Phase 5.

---

## 3. System Architecture & Cross-Cutting Specifications

### 3.1 Security Trust-Boundary Diagram

```
+────────────────────────────────────────────────────────────────────────────────────────────+
|                                    APPLICATION VPC                                         |
|                                                                                            |
|   +─────────────────────────────+                 +────────────────────────────────────+   |
|   |   automora-api-svc          |                 |    automora-finalizer-svc          |   |
|   |   (Public / Tenant Ingress) |                 |    (Isolated Internal Worker)      |   |
|   |                             |                 |                                    |   |
|   |   IAM: AutomoraApiAppRole   |                 |    IAM: AutomoraFinalizerRole      |   |
|   |   KMS: NO PERMISSIONS       |  mTLS / gRPC    |    KMS: kms:Sign (NIST P-256)      |   |
|   |                             | ──────────────> |                                    |   |
|   |   DB Role: automora_app     |  Internal Only  |    DB Role:                        |   |
|   |   (General CRUD Only)       |                 |    automora_approval_finalizer     |   |
|   +──────────────┬──────────────+                 +─────────────────┬──────────────────+   |
|                  |                                                  |                      |
+──────────────────┼──────────────────────────────────────────────────┼──────────────────────+
                   |                                                  |
                   | Standard DML                                     | fn_finalize_quotation_approval
                   v                                                  v
+────────────────────────────────────────────────────────────────────────────────────────────+
|                                    DATABASE (PostgreSQL 16)                                |
|                                                                                            |
|  [quotation_versions]                                                                      |
|  Kernel Trigger: trg_protect_quotation_approval_transition                                 |
|  --> Asserts SESSION_USER = 'automora_approval_finalizer' (Blocks automora_app)            |
|                                                                                            |
|  [fn_finalize_quotation_approval] (SECURITY DEFINER, Owner: automora_schema_owner)         |
|  --> search_path = pg_catalog, public, pg_temp; execute granted only to finalizer role     |
+────────────────────────────────────────────────────────────────────────────────────────────+
```

---

## 4. Phased Implementation Roadmap (11 Independent Steps)

```mermaid
flowchart TD
    subgraph StepGroupA ["Database Foundation (Steps 2A.1 - 2A.5)"]
        S2A1["2A.1: Approval Schema DDL (9 Tables)"] --> S2A2["2A.2: Composite FKs & RLS Policies"]
        S2A2 --> S2A3["2A.3: Immutability & Segregation Triggers"]
        S2A3 --> S2A4["2A.4: Trusted Finalization Function & Role Boundary"]
        S2A4 --> S2A5["2A.5: Rollback Script & Adversarial DB Tests"]
    end

    subgraph StepGroupB ["Domain & Cryptographic Core (Steps 2B - 2C)"]
        S2A5 --> S2B["2B: Domain Model & Deterministic Policy Evaluator"]
        S2B --> S2C["2C: RFC 8785 Canonical Hasher & KMS Signer/Verifier"]
    end

    subgraph StepGroupC ["Workflow Engine & Quotation Lifecycle (Steps 2D - 2E)"]
        S2C --> S2D["2D: Workflow Orchestrator & Concurrency Locks"]
        S2D --> S2E["2E: Quotation Lifecycle Handshake & Version Invalidation"]
    end

    subgraph StepGroupD ["API, Outbox & Adversarial Verification (Steps 2F - 2G)"]
        S2E --> S2F["2F: REST API, Zod DTOs & Transactional Outbox"]
        S2F --> S2G["2G: Adversarial Security Test Suite (15 Attacks)"]
    end
```

---

### Step 2A.1: Approval Schema Foundation (Migration 011 Initial DDL)

1. **Objective:** Create PostgreSQL migration 011 defining the 9 approval matrix engine tables with strict data types, primary keys, and partial unique indexes.
2. **Prerequisites:** Migrations 001–010 applied cleanly; PostgreSQL 16 container running.
3. **Files to Create/Modify:**
   - `migrations/011_create_approval_matrix_schema.sql` (Initial DDL section)
   - `scripts/verify-011-ddl.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Define tables: `approval_policies`, `approval_policy_versions`, `approval_rules`, `approval_stage_templates`, `approval_requests`, `approval_stage_instances`, `approval_stage_assignees`, `approval_decision_records`, `approval_delegations`.
   - Partial unique index `uq_approval_requests_single_active` on `(organization_id, quotation_version_id) WHERE status IN ('PENDING', 'IN_PROGRESS')`.
   - Partial unique index `uq_approval_requests_single_approved` on `(organization_id, quotation_version_id) WHERE status = 'APPROVED'`.
   - Partial unique index `uq_approval_policy_single_active` on `(organization_id, policy_id) WHERE is_active = TRUE`.
5. **Public API Changes:** None.
6. **Database Migration Details:** Forward DDL script with strict `IF NOT EXISTS` constructs.
7. **Error Handling & Failure Modes:** Transactional rollback if DDL fails syntax or constraint validation.
8. **Security & Invariant Enforcement:** Enforce `organization_id UUID NOT NULL` on all tables.
9. **Verification & Testing Strategy:** Standalone migration execution test verifying tables and indexes in `automora_test`.
10. **Quality Gate Compliance:** Zero lint, format, or typecheck errors.
11. **Acceptance Criteria:** All 9 tables exist in database catalog with correct data types and indexes.
12. **Human Review Checkpoint:** Inspect migration DDL structure before proceeding to foreign keys and RLS.

---

### Step 2A.2: Tenant Isolation, Composite Foreign Keys & RLS Enforcement

1. **Objective:** Apply composite foreign keys and strict Row Level Security policies across all 9 approval tables.
2. **Prerequisites:** Step 2A.1 completed.
3. **Files to Create/Modify:**
   - `migrations/011_create_approval_matrix_schema.sql` (FK & RLS sections)
   - `src/modules/approvals/__tests__/approval-database-rls.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Add composite foreign keys referencing `(organization_id, referenced_id)`.
   - Execute `ALTER TABLE <tbl> ENABLE ROW LEVEL SECURITY` and `ALTER TABLE <tbl> FORCE ROW LEVEL SECURITY` on all 9 tables.
   - Deploy `PERMISSIVE` and `RESTRICTIVE` policies checking `organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID`.
5. **Public API Changes:** None.
6. **Database Migration Details:** Embedded in Migration 011.
7. **Error Handling & Failure Modes:** Any cross-tenant foreign key reference fails immediately with constraint violation.
8. **Security & Invariant Enforcement:** `FORCE ROW LEVEL SECURITY` guarantees even table owners cannot bypass isolation.
9. **Verification & Testing Strategy:** Automated test asserting that queries with Tenant A's session context return 0 rows for Tenant B records across all CRUD operations.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Cross-tenant inserts, updates, and selects are strictly blocked by PostgreSQL kernel.
12. **Human Review Checkpoint:** Review RLS policy definitions.

---

### Step 2A.3: Immutable Policy Versions & Decision Records Triggers

1. **Objective:** Deploy PostgreSQL kernel triggers guaranteeing append-only immutability for decision records and frozen policy versions.
2. **Prerequisites:** Step 2A.2 completed.
3. **Files to Create/Modify:**
   - `migrations/011_create_approval_matrix_schema.sql` (Kernel trigger functions)
   - `src/modules/approvals/__tests__/approval-immutability-triggers.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Deploy `enforce_approval_decision_immutability()`: raises exception on any `UPDATE` or `DELETE` against `approval_decision_records`.
   - Deploy `enforce_approval_policy_version_immutability()`: allows lifecycle metadata updates (`is_active`, `deactivated_at`) while blocking modifications to core rule configuration once `ACTIVE`.
   - Deploy `enforce_decision_actor_identity()`: asserts `NEW.actor_user_id = current_setting('app.current_user_id')` and enforces submitter segregation of duties.
5. **Public API Changes:** None.
6. **Database Migration Details:** PL/pgSQL functions and triggers in Migration 011.
7. **Error Handling & Failure Modes:** Kernel exceptions with codes `2BP01` (dependent objects) and `42501` (insufficient privilege).
8. **Security & Invariant Enforcement:** Prevents tampering with decision history even by application SQL queries.
9. **Verification & Testing Strategy:** Adversarial unit test attempting `UPDATE` and `DELETE` on recorded decisions; verifying exception is thrown.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Zero decisions can be altered or erased once committed.
12. **Human Review Checkpoint:** Review immutability trigger logic.

---

### Step 2A.4: Trusted Approval-Finalization Boundary

1. **Objective:** Deploy the CRIT-01 trusted database finalization boundary: create `fn_finalize_quotation_approval` (`SECURITY DEFINER`), set role permissions, and block direct `status = 'APPROVED'` updates on `quotation_versions` by verifying authenticated connection user `SESSION_USER`.
2. **Prerequisites:** Step 2A.3 completed.
3. **Files to Create/Modify:**
   - `migrations/011_create_approval_matrix_schema.sql` (Finalization function and trigger patch)
   - `src/modules/approvals/__tests__/approval-trusted-finalization-boundary.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Deploy trigger `trg_protect_quotation_approval_transition` on `quotation_versions`: raises `ACCESS_DENIED` if `NEW.status = 'APPROVED'` and `SESSION_USER != 'automora_approval_finalizer'`. (Zero reliance on custom GUCs!).
   - Deploy stored procedure `fn_finalize_quotation_approval(...)` owned by `automora_schema_owner` with `SECURITY DEFINER` and `search_path = pg_catalog, public, pg_temp`.
   - Revoke execute from `PUBLIC` and `automora_app`. Grant execute strictly to `automora_approval_finalizer`.
   - Procedure verifies session user, target version status (`UNDER_REVIEW`), corresponding approved request, content digest match, and proof signature structure before updating status.
5. **Public API Changes:** None.
6. **Database Migration Details:** Function definition, trigger creation, and role grants.
7. **Error Handling & Failure Modes:** Direct SQL update fails with `42501 (insufficient_privilege)`.
8. **Security & Invariant Enforcement:** Relational chain injection attack (CRIT-01) completely defeated.
9. **Verification & Testing Strategy:** Execute direct `UPDATE quotation_versions SET status = 'APPROVED'` as `automora_app`; assert failure with `42501`. Execute via `fn_finalize_quotation_approval` as `automora_approval_finalizer`; assert success.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** `automora_app` cannot directly approve quotation versions under any circumstances.
12. **Human Review Checkpoint:** Adversarial review of role privilege separation.

---

### Step 2A.5: Migration Rollback Script & Adversarial Database Test Suite

1. **Objective:** Author `011_create_approval_matrix_schema.down.sql` and implement comprehensive adversarial database tests beyond the 159 baseline tests.
2. **Prerequisites:** Steps 2A.1–2A.4 completed.
3. **Files to Create/Modify:**
   - `migrations/011_create_approval_matrix_schema.down.sql`
   - `src/modules/approvals/__tests__/approval-database-adversarial.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Rollback script drops triggers, functions, foreign keys, and tables in reverse dependency order.
   - Adversarial test suite tests: direct SQL injection attack, role spoofing, session variable tampering, decision modification, submitter self-approval, and bidirectional migration idempotency (`down` $\rightarrow$ `up`).
5. **Public API Changes:** None.
6. **Database Migration Details:** Fully reversible migration pair (011 up and down).
7. **Error Handling & Failure Modes:** Clean teardown without residual database artifacts.
8. **Security & Invariant Enforcement:** Validates that rollback works in test/dev without affecting other modules.
9. **Verification & Testing Strategy:** Run `pnpm migration:rollback`, assert all 9 tables dropped; run `pnpm migration:run`, assert all 9 tables restored and all 159 baseline tests + new tests pass.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** 100% reversible; all adversarial database security tests pass.
12. **Human Review Checkpoint:** Review database test evidence.

---

### Step 2B: Approval Domain Model & Deterministic Policy Evaluator

1. **Objective:** Implement domain entities, value objects, and the pure functional policy evaluator implementing `RULE_COMPOSITE_UNION`.
2. **Prerequisites:** Step 2A completed.
3. **Files to Create/Modify:**
   - `src/modules/approvals/domain/entities/approval-policy.ts` ($\le 250$ LOC)
   - `src/modules/approvals/domain/entities/approval-request.ts` ($\le 250$ LOC)
   - `src/modules/approvals/domain/services/policy-evaluator.ts` ($\le 250$ LOC)
   - `src/modules/approvals/domain/services/stage-merger.ts` ($\le 250$ LOC)
   - `src/modules/approvals/domain/__tests__/policy-evaluator.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Implement `PolicyEvaluator.evaluate()`: pure function with zero database or network dependencies.
   - Implement `StageMerger.compose()`: groups matching rule stage templates by canonical stage keys, unites assignees, selects strictest quorum (`ALL_REQUIRED` > `MAJORITY` > `ANY_APPROVER`), and takes minimum SLA hours.
   - Enforce fail-closed empty-match behavior.
5. **Public API Changes:** Domain interfaces only.
6. **Database Migration Details:** None.
7. **Error Handling & Failure Modes:** Throws `NoMatchingPolicyRuleError` if no rules match and no default stage exists.
8. **Security & Invariant Enforcement:** Deterministic arithmetic via `Decimal.js` eliminates floating-point bugs.
9. **Verification & Testing Strategy:** Unit test suite covering all 5 industrial quotation examples from Section 3 of `APPROVAL_POLICY_ENGINE.md`.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** All 5 industrial examples produce bit-for-bit identical stage execution plans.
12. **Human Review Checkpoint:** Verify policy composition tests.

---

### Step 2C: RFC 8785 Canonical Hasher & KMS Cryptographic Signer

1. **Objective:** Implement the RFC 8785 JSON Canonicalization Scheme (JCS) content digest generator and Managed KMS ECDSA P-256 cryptographic signer and verifier.
2. **Prerequisites:** Step 2B completed.
3. **Files to Create/Modify:**
   - `src/modules/approvals/domain/services/canonical-quotation-hasher.ts` ($\le 250$ LOC)
   - `src/modules/approvals/infrastructure/crypto/kms-signature-service.ts` ($\le 250$ LOC)
   - `src/modules/approvals/infrastructure/crypto/approval-proof-verifier.ts` ($\le 250$ LOC)
   - `src/modules/approvals/__tests__/canonical-hasher-and-kms.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - `CanonicalQuotationHasher`: serializes quotation versions according to RFC 8785 JCS; derives exact scales (Currency: 4 decimals, Quantity: 3 decimals, FX: 6 decimals, Margins: 2 decimals or null); hashes with SHA-256.
   - `KmsSignatureService`: calls KMS `kms.sign()` using NIST P-256 ECDSA; attaches signature, key ID, and timestamp.
   - `ApprovalProofVerifier`: offline public key verification of ECDSA signatures; verifies key status against revocation registry; asserts exact binding to `quotationVersionId`, `versionNumber`, and `organizationId`.
5. **Public API Changes:** Public crypto verification helper.
6. **Database Migration Details:** None.
7. **Error Handling & Failure Modes:** Throws `ApprovalProofTamperedError` or `RevokedKeyError`.
8. **Security & Invariant Enforcement:** Proof replay prevention: proof binds version number and content digest; cannot be replayed across revisions or quotations.
9. **Verification & Testing Strategy:** Test suite asserting that altering a single line item description, quantity by 0.001, or price by $0.0001 produces a completely different digest and causes signature verification to fail.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Bit-exact canonical hashing and verified cryptographic signature lifecycle.
12. **Human Review Checkpoint:** Review cryptographic signing and verification tests.

---

### Step 2D: Workflow Orchestrator & Concurrency Control

1. **Objective:** Implement `ApprovalWorkflowService` orchestrating multi-stage execution with strict pessimistic row locking (`SELECT ... FOR UPDATE`), transaction boundaries, and deadlock retries.
2. **Prerequisites:** Steps 2B and 2C completed.
3. **Files to Create/Modify:**
   - `src/modules/approvals/application/services/approval-workflow-service.ts` ($\le 250$ LOC)
   - `src/modules/approvals/application/services/approval-decision-helper.ts` ($\le 250$ LOC)
   - `src/modules/approvals/infrastructure/repositories/postgres-approval-request-repository.ts` ($\le 250$ LOC)
   - `src/modules/approvals/__tests__/approval-workflow-concurrency.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Enforce lock ordering: lock `quotation_versions` $\rightarrow$ `approval_requests` $\rightarrow$ `approval_stage_instances`.
   - Implement `recordDecision()`: writes append-only decision record, evaluates stage quorum under lock, advances stage if quorum achieved, and invokes finalization when all stages complete.
   - Auto-retry on serialization failure (`40001`) or deadlock (`40P01`) up to 3 times with exponential backoff.
5. **Public API Changes:** None.
6. **Database Migration Details:** None.
7. **Error Handling & Failure Modes:** Reversible rollback on transaction error.
8. **Security & Invariant Enforcement:** Eliminates concurrent approver race condition (MED-CONC-01).
9. **Verification & Testing Strategy:** Simulated concurrent multi-approver test issuing simultaneous approval requests via `Promise.all()`; assert zero lost approvals and zero deadlocks.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Concurrent decisions serialize deterministically; quorums evaluate correctly.
12. **Human Review Checkpoint:** Review concurrency test logs.

---

### Step 2E: Quotation Lifecycle Integration & Version Invalidation

1. **Objective:** Integrate `@/modules/approvals` with `@/modules/quotations` across their public entry points, deriving actor identity from trusted context, implementing the isolated `automora-finalizer-svc` verification pipeline, and permanently locking rejected versions.
2. **Prerequisites:** Step 2D completed.
3. **Files to Create/Modify:**
   - `src/modules/quotations/application/services/quotation-lifecycle-service.ts` (Update approval handshake)
   - `src/services/finalizer/approval-finalizer-service.ts` ($\le 250$ LOC, isolated service worker)
   - `src/services/finalizer/finalizer-validation-pipeline.ts` ($\le 250$ LOC, independent pre-signing verifier)
   - `src/modules/quotations/__tests__/quotation-approval-integration.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Quotation module's `submitForApproval()` delegates workflow initiation to `@/modules/approvals`.
   - `automora-finalizer-svc` operates as an isolated process with dedicated IAM role `AutomoraFinalizerRole` and DB role `automora_approval_finalizer`.
   - Prior to invoking KMS `kms:Sign`, the finalizer executes `FinalizerValidationPipeline`: independently recalculates the RFC 8785 content digest, re-evaluates policy conditions, checks actor active memberships and roles in `organization_memberships`, verifies submitter segregation of duties, and asserts stage quorums under lock.
   - After signing, executes `fn_finalize_quotation_approval`.
   - On `REJECTED` or `REVISION_REQUIRED`, the quotation version transitions to terminal status and is permanently locked against modifications. Resubmission requires `QuotationRevisionService.branchRevision()`.
   - Actor identity derived exclusively from `req.user.id`.
5. **Public API Changes:** Updated `IApprovalModule` and `IQuotationModule` interface signatures.
6. **Database Migration Details:** None.
7. **Error Handling & Failure Modes:** Throws `SegregationOfDutiesError`, `QuorumNotSatisfiedError`, or `ContentDigestMismatchError`.
8. **Security & Invariant Enforcement:** Submitter segregation of duties enforced in domain, application, and database trigger.
9. **Verification & Testing Strategy:** End-to-end integration test from submission $\rightarrow$ multi-level approval $\rightarrow$ finalizer verification $\rightarrow$ KMS signing $\rightarrow$ dispatch.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Quotation transitions to `APPROVED` only via trusted finalizer service; rejected versions cannot be modified.
12. **Human Review Checkpoint:** Review lifecycle integration tests.

---

### Step 2F: REST API, Zod DTOs & Transactional Outbox Notifications

1. **Objective:** Expose approval REST endpoints with strict Zod validation, `Idempotency-Key` handling, and transactional outbox notification delivery.
2. **Prerequisites:** Step 2E completed.
3. **Files to Create/Modify:**
   - `src/modules/approvals/presentation/controllers/approval-policy-controller.ts` ($\le 250$ LOC)
   - `src/modules/approvals/presentation/controllers/approval-workflow-controller.ts` ($\le 250$ LOC)
   - `src/modules/approvals/infrastructure/outbox/approval-outbox-service.ts` ($\le 250$ LOC)
   - `src/modules/approvals/__tests__/approval-api-endpoints.test.ts` ($\le 250$ LOC)
4. **Implementation Details:**
   - Deploy routes: `/api/v1/approval-policies`, `/api/v1/quotations/:id/versions/:ver/approvals/submit`, `/api/v1/approvals/requests/:reqId/stages/:stgId/decide`.
   - Validate payloads with `.strict()` Zod schemas. Strip all caller-supplied identity parameters.
   - Insert notification records into `approval_notifications_outbox` in the same transaction as decision updates.
   - Enforce idempotency cache checks on all mutation endpoints.
5. **Public API Changes:** New REST routes.
6. **Database Migration Details:** Outbox table definition in Migration 011.
7. **Error Handling & Failure Modes:** Standard API envelope error responses (`400`, `403`, `404`, `409`, `422`).
8. **Security & Invariant Enforcement:** RBAC permission checks (`approval:decide`, `approval:policy_manage`).
9. **Verification & Testing Strategy:** Supertest API integration suite testing authorization, validation, and idempotency key replay.
10. **Quality Gate Compliance:** File size $\le 250$ LOC.
11. **Acceptance Criteria:** Full API suite passing; outbox records reliably populated.
12. **Human Review Checkpoint:** Review API contracts and controller implementation.

---

### Step 2G: Final Adversarial Security & Regression Verification

1. **Objective:** Execute an independent adversarial test suite reproducing all 15 threat scenarios, verifying database role boundaries, and confirming zero regressions across the entire repository.
2. **Prerequisites:** Steps 2A through 2F completed.
3. **Files to Create/Modify:**
   - `src/modules/approvals/__tests__/approval-adversarial-master.test.ts` ($\le 250$ LOC)
   - `docs/audits/PHASE_4_STEP_2_VERIFICATION_REPORT.md`
4. **Implementation Details:**
   - Execute all attack scenarios:
     1. Direct SQL `UPDATE quotation_versions SET status = 'APPROVED'` as `automora_app` (Blocked by trigger).
     2. Direct SQL call to `fn_finalize_quotation_approval` as `automora_app` (Blocked by role grant).
     3. Fabricated relational chain injection attack (Blocked by role and KMS proof check).
     4. Tampered content digest (Blocked by KMS signature verification).
     5. Submitter self-approval attempt (Blocked by segregation of duties).
     6. Decision record modification/deletion attempt (Blocked by append-only trigger).
     7. Active policy amendment attempt (Blocked by policy immutability trigger).
     8. Cross-tenant request access attempt (Blocked by RLS).
     9. Inactive/suspended user decision attempt (Blocked by membership check).
     10. Expired delegation usage attempt (Blocked by delegation validator).
     11. Concurrent approver race condition (Serialized by row locks).
     12. Floating-point margin threshold boundary (Resolved by fixed-point math).
     13. Zero-value quotation with cost approval (Routed to warranty review).
     14. Replay of old proof on new version (Blocked by version/digest mismatch).
     15. Rejection edit attempt (Blocked by version immutability).
   - Verify all existing baseline tests continue to pass unconditionally.
5. **Public API Changes:** None.
6. **Database Migration Details:** None.
7. **Error Handling & Failure Modes:** Any failed attack scenario fails the build.
8. **Security & Invariant Enforcement:** Complete mathematical and empirical proof of system integrity.
9. **Verification & Testing Strategy:** Run full repository test suite (`pnpm test`); verify all suites pass.
10. **Quality Gate Compliance:** `check-size` $\le 250$ LOC across all files; `lint`, `typecheck`, and `format:check` clean.
11. **Acceptance Criteria:** 100% of adversarial attacks defeated; 0 regressions; comprehensive verification report delivered.
12. **Human Review Checkpoint:** Final human sign-off for Phase 4 implementation.

---

## 5. Summary of Deliverables & Governance Compliance

```
+───────────────────────────────────+───────────────────────────────────────────────────────────+
| Governance Metric                 | Planned Phase 4 Value                                     |
+───────────────────────────────────+───────────────────────────────────────────────────────────+
| Target Architecture               | Modular Monolith (@/modules/approvals & quotations)       |
| Database Multi-Tenancy            | Strict FORCE ROW LEVEL SECURITY with composite FKs         |
| Source File Size Ceiling          | Strict <= 250 LOC enforced via pnpm check-size            |
| Cryptographic Protocol            | Managed KMS ECDSA P-256 (NIST P-256) + RFC 8785 JCS       |
| Database Role Separation          | automora_schema_owner, automora_app, finalizer            |
| Backward Compatibility            | Migrations 001-010 intact; 159 baseline tests preserved   |
| Implementation Authority          | FROZEN — Awaiting human authorization to begin Step 2A.1  |
+───────────────────────────────────+───────────────────────────────────────────────────────────+
```
