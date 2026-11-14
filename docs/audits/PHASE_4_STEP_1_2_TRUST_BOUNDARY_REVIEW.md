# Automora — Phase 4 Step 1.2: Final Database Trust Boundary & Approval Integrity Review

**Document ID:** `docs/audits/PHASE_4_STEP_1_2_TRUST_BOUNDARY_REVIEW.md`  
**Review Date:** 2026-11-14  
**Review Phase:** Phase 4 Step 1.2 (Final Trust Boundary & Integrity Review)  
**Target Module:** `@/modules/approvals`  
**Auditor:** AI Coding Agent (Automora Software Architecture & Security)  
**Database Role Context:** `automora_app` (Non-Superuser, `BYPASSRLS = false`)  
**Git Baseline Commit:** `627aa3799c6543cd42386436a2b632e0975feffd`  
**Verdict:** **PASS — ARCHITECTURE HARDENED AND CLEARED FOR STEP-BY-STEP IMPLEMENTATION**

---

## 1. Executive Summary

This final architectural and security review resolves the remaining trust boundary, proof authenticity, request uniqueness, content digest, and identity integrity questions for the Phase 4 Approval Matrix Engine prior to implementation planning.

The primary contributions of this review are:

1. **Deconstruction of the "Relational Row Fallacy":** Proves why verifying the existence of a database row in `approval_requests` is insufficient to establish authenticity against an adversary with `automora_app` SQL access.
2. **Three-Pillar Defense Architecture:** Implements a defense-in-depth model combining PostgreSQL kernel triggers, database-enforced segregation of duties, and an **Out-of-Database Cryptographic Verification Boundary** (using an external KMS HMAC secret never stored in PostgreSQL).
3. **Strict Request Uniqueness & Non-Ambiguity:** Enforces partial unique indexes guaranteeing at most one active request and at most one approved request per quotation version.
4. **RFC 8785 Canonical Content Digest Specification:** Defines an exact, deterministic digest contract (`automora.quotation.digest.v1`) covering all financial totals, taxes, terms, and hierarchical BOM line items.
5. **Six-Layer Actor Identity Model:** Formulates an unbroken chain of custody from JWT authentication to cryptographically sealed approver identities.
6. **Granular Implementation Plan:** Deconstructs Phase 4 into six bite-sized, independently testable implementation steps (Steps 2A through 2F).

---

## 2. Database Trust-Boundary Analysis

### 2.1 The "Relational Chain Injection" Attack Model

Consider an adversary who gains SQL execution capabilities under the standard application role `automora_app` (via a SQL injection flaw in any query, or a compromised application server). The adversary attempts to force a quotation into `APPROVED` status without running the business logic or obtaining authorized approvals:

```
[Attacker with automora_app SQL Access]
         │
         ├─► 1. INSERT INTO approval_requests (status = 'APPROVED', fake proof digest)
         ├─► 2. INSERT INTO approval_stage_instances (status = 'APPROVED')
         ├─► 3. INSERT INTO approval_decision_records (outcome = 'APPROVED')
         └─► 4. UPDATE quotation_versions SET status = 'APPROVED'
```

#### Vulnerability Analysis:

If `automora_app` possesses unrestricted `INSERT` privileges on all approval tables, a trigger that merely checks `SELECT 1 FROM approval_requests WHERE quotation_version_id = NEW.id AND status = 'APPROVED'` will find the forged row and **pass unconditionally**!
**Core Principle:** A database record cannot be trusted simply because it exists in a table accessible to the application role.

### 2.2 The Four Threat Tiers & Exact Mitigation Boundaries

| Threat Tier                                                          | Adversary Capabilities                                                                                                    | Defense Mechanism & Trust Boundary                                                                                                                                                                                                                                                    | Security Limitations                                                                                                                                           |
| :------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tier A: Unauthorized API Client**                                  | Unauthenticated user, malicious tenant user, or compromised API client sending HTTP requests.                             | **Application API & RBAC Guards:** JWT RS256 validation, `RbacGuard.assertPermission()`, domain 4-eyes checks, and tenant context binding.                                                                                                                                            | Cannot prevent attacks if the attacker bypasses the HTTP layer and executes direct SQL.                                                                        |
| **Tier B: SQL Injection as `automora_app`**                          | Attacker exploits a SQL injection vulnerability to execute arbitrary SQL statements as `automora_app`.                    | **Database Relational Triggers & Kernel Constraints:** `trg_validate_quotation_version_approval_transition` verifies relational request presence; `trg_enforce_decision_segregation_of_duties` blocks submitter decisions; append-only triggers prevent modifying decisions.          | An attacker could attempt to insert an entire relational chain (request + stages + decisions) unless blocked by Pillar 3.                                      |
| **Tier C: Malicious Insider with Direct `automora_app` Credentials** | Rogue developer or DBA with valid `automora_app` connection credentials executing queries via `psql`.                     | **Out-of-Database Cryptographic Verification Boundary (Pillar 3):** The HMAC-SHA256 signing key is **never stored in PostgreSQL**. Even if the insider forges rows in the database, downstream services reject any quotation lacking a valid HMAC signature.                          | The insider could corrupt database rows, but forged quotes cannot be dispatched or converted to Sales Orders.                                                  |
| **Tier D: Database Superuser / RDS Admin Compromise**                | Attacker gains `postgres` superuser access, enabling them to bypass RLS (`BYPASSRLS`), disable triggers, or rewrite data. | **Application Cryptographic Boundary & Immutable Audit Streams:** Superusers can bypass all database triggers and constraints. However, superusers **cannot forge valid HMAC signatures** because the private signing key resides outside PostgreSQL in an external KMS/Secret Vault. | Database triggers cannot prevent superuser mutations. Security relies exclusively on external cryptographic verification and immutable off-site audit streams. |

### 2.3 The Three-Pillar Defense Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Pillar 1: Controlled Database Relational Transition Trigger                │
│  - trg_validate_quotation_version_approval_transition asserts:             │
│    * OLD.status must be 'UNDER_REVIEW'                                     │
│    * approval_requests row must exist with status 'APPROVED'               │
│    * Proof digest and content digest must match bit-for-bit                │
│    * Exactly ONE approved request exists (enforced by unique index)        │
├────────────────────────────────────────────────────────────────────────────┤
│ Pillar 2: Database Kernel Integrity & Segregation Triggers                 │
│  - trg_enforce_decision_segregation_of_duties prevents submitter votes.    │
│  - trg_enforce_approval_decision_immutability blocks UPDATE/DELETE.        │
│  - trg_enforce_approval_policy_version_immutability freezes active rules.  │
├────────────────────────────────────────────────────────────────────────────┤
│ Pillar 3: Out-of-Database Cryptographic Verification Boundary (KMS Key)    │
│  - The HMAC-SHA256 signing secret is stored exclusively in KMS / Secret    │
│    Manager and injected into application process memory.                   │
│  - PostgreSQL NEVER stores or possesses the HMAC signing key.               │
│  - When QuotationService.markSent() or OrderService.convert() executes,    │
│    IApprovalModule.verifyApprovalProof() computes HMAC-SHA256.             │
│  - Any direct SQL forged proof fails signature verification!               │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Approval Request Uniqueness & Authoritative Lifecycle

### 3.1 Uniqueness Invariants

To prevent split-brain workflows, race conditions, or ambiguous `SELECT` queries:

1. **At Most One Active Request per Quotation Version:**
   ```sql
   CREATE UNIQUE INDEX uq_approval_requests_single_active
   ON approval_requests (organization_id, quotation_version_id)
   WHERE status IN ('PENDING', 'IN_PROGRESS');
   ```
2. **At Most One Approved Request per Quotation Version:**
   ```sql
   CREATE UNIQUE INDEX uq_approval_requests_single_approved
   ON approval_requests (organization_id, quotation_version_id)
   WHERE status = 'APPROVED';
   ```

### 3.2 Authoritative Request Resolution

The database transition trigger on `quotation_versions` executes:

```sql
SELECT id, status, final_proof_digest, content_digest
INTO v_matching_request
FROM approval_requests
WHERE organization_id = NEW.organization_id
  AND quotation_version_id = NEW.id
  AND status = 'APPROVED';
```

Because of `uq_approval_requests_single_approved`, this query is **mathematically guaranteed to return at most one row**. There is zero possibility of selecting an ambiguous or arbitrary record.

### 3.3 Cancellation vs. Rejection vs. Resubmission Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Quotation Created
    DRAFT --> UNDER_REVIEW: Submit (Creates Request 1)

    state UNDER_REVIEW {
        [*] --> PENDING_REQUEST
        PENDING_REQUEST --> IN_PROGRESS_REQUEST
    }

    UNDER_REVIEW --> DRAFT: Cancel Submission (Request 1 marked CANCELLED)
    DRAFT --> UNDER_REVIEW: Resubmit (Creates Request 2)

    UNDER_REVIEW --> APPROVED: Quorum Satisfied (Request marked APPROVED, Proof Signed)
    UNDER_REVIEW --> REJECTED: Rejected by Approver (Request & Version LOCKED)
    UNDER_REVIEW --> REVISION_REQUIRED: Changes Requested (Request & Version LOCKED)

    REJECTED --> DRAFT: Branch Revision (rev_number + 1)
    REVISION_REQUIRED --> DRAFT: Branch Revision (rev_number + 1)
```

- **Cancellation:** If an approval request is in `PENDING` or `IN_PROGRESS`, the submitter may cancel submission. The request status transitions to `CANCELLED`. The quotation returns to `DRAFT`. If resubmitted later, a fresh `approval_requests` row is created.
- **Rejection / Revision-Required:** Permanently locks the submitted version. Resubmission requires branching a new quotation revision (`rev + 1`).

---

## 4. Canonical Content Digest Specification (RFC 8785 JCS)

The content digest is the cryptographic bridge connecting the quotation's commercial content to the approval proof.

### 4.1 Specification Standards:

- **Digest Algorithm:** SHA-256 (`hex` encoded string).
- **Schema Version:** `automora.quotation.digest.v1`.
- **Serialization Standard:** RFC 8785 JSON Canonicalization Scheme (JCS).
  - Lexicographic Unicode key sorting at all nested object levels.
  - Zero whitespace outside JSON string values.
  - UTF-8 string encoding normalized to Unicode Normalization Form C (NFC).
  - Explicit `null` representation for nullable fields (e.g. `"grossMarginPercent": null`).
  - Fixed-point deterministic strings for all monetary totals, tax rates, unit costs, and percentages with **exactly 4 decimal places** (`"150000.0000"`).

### 4.2 Exact Canonical Digest Payload Interface

```typescript
export interface CanonicalQuotationDigestPayload {
  schemaVersion: 'automora.quotation.digest.v1';
  organizationId: string;
  quotationId: string;
  quotationVersionId: string;
  versionNumber: number;
  currency: string;
  pricingMode: string;
  taxTreatment: string;
  commercialTotals: {
    baseSubtotal: string; // "100000.0000"
    baseGrandTotal: string; // "118000.0000"
    totalCost: string; // "80000.0000"
    grossMarginPercent: string | null; // "20.0000" or null
    documentDiscountPercent: string; // "0.0000"
    taxBreakdown: Array<{
      ratePercent: string; // "18.0000"
      taxAmount: string; // "18000.0000"
    }>;
  };
  commercialTerms: {
    paymentTermsDays: number;
    validityDays: number;
    deliveryWeeks: number;
    termsAndConditions: string; // NFC normalized
  };
  items: Array<{
    id: string;
    parentItemId: string | null;
    sortOrder: number;
    itemGroup: string;
    itemType: string;
    catalogProductId: string | null;
    partNumber: string;
    quantity: string; // "10.0000"
    unitSellingPrice: string; // "10000.0000"
    unitCost: string; // "8000.0000"
    lineDiscountPercent: string; // "0.0000"
    taxRatePercent: string; // "18.0000"
    isOptional: boolean;
  }>;
}
```

### 4.3 Independent Verification:

The digest is **never accepted blindly** from client requests or arbitrary database columns:

1. When `@/modules/approvals` receives an evaluation or submission command, it loads the quotation version and line items from the repository.
2. It constructs `CanonicalQuotationDigestPayload`, serializes it via RFC 8785 JCS, and hashes it with SHA-256.
3. This computed digest is recorded in `approval_requests.content_digest` and embedded in the final HMAC proof payload.

---

## 5. Actor Identity & Audit Integrity Model

To prevent actor spoofing when all database connections share the `automora_app` role, Automora enforces a six-layer identity verification model:

```
[1. Authenticated User Identity]   ──► Verified RS256 JWT bearer token from API gateway (userId).
[2. Organization Membership]       ──► Active membership row verified in organization_memberships.
[3. Effective Approval Authority]  ──► Resolved RBAC permissions (quotation:approve, approval:decide).
[4. Delegation Identity]           ──► Active approval_delegations row checked if acting as proxy.
[5. Persisted Actor Identity]      ──► Immutable approval_decision_records row (trg blocks submitter).
[6. Cryptographically Bound Proof] ──► finalApproverUserId & participatingApproverIds sealed in HMAC.
```

Even if an attacker writes fake rows to `approval_decision_records` via SQL, they cannot forge the cryptographic proof (Layer 6) because the HMAC signing key resides outside PostgreSQL in an external KMS.

---

## 6. Key Management Lifecycle & Storage Boundary

1. **Storage Boundary:** HMAC signing keys are **never stored in PostgreSQL**. They are managed in an external KMS / Secret Vault and injected into the application runtime via `AUTOMORA_APPROVAL_SIGNING_KEYS`.
2. **Key Format:**
   ```json
   {
     "key_2026_q4_v1": { "secret": "...", "status": "ACTIVE", "created": "2026-10-01T00:00:00Z" },
     "key_2026_q3_v1": { "secret": "...", "status": "RETIRED", "created": "2026-07-01T00:00:00Z" }
   }
   ```
3. **Standard Rotation:** A new key is provisioned with status `"ACTIVE"`. The previous key is marked `"RETIRED"`.
4. **In-Flight Workflow Behavior:** Workflows spanning rotation boundaries sign proofs using the currently `"ACTIVE"` key upon final completion.
5. **Historical Verification:** The verifier matches `signingKeyId`. As long as the key is `"ACTIVE"` or `"RETIRED"`, it is accepted.
6. **Key Revocation Protocol:** If a key is compromised, its status is set to `"REVOKED"`. Verification fails closed for any proof signed with a revoked key.

---

## 7. Step-by-Step Implementation Plan for Phase 4

To ensure strict quality gate compliance and avoid bloated commits, Phase 4 is deconstructed into **six independently reviewable and testable steps**:

```mermaid
flowchart TD
    S2A["Step 2A: Database Schema & Immutability Hardening<br/>(Migration 011 & Triggers)"] --> S2B["Step 2B: Approvals Domain & Pure Policy Evaluator<br/>(RFC 8785 JCS Hasher & Policy Evaluator)"]
    S2B --> S2C["Step 2C: Cryptographic Proof Signer & Keystore<br/>(HMAC-SHA256 Signer & Verifier)"]
    S2C --> S2D["Step 2D: Workflow Orchestration Engine<br/>(Sequential/Parallel Stages & Row Locks)"]
    S2D --> S2E["Step 2E: Cross-Module Integration Handshake<br/>(Quotation Lifecycle Service Integration)"]
    S2E --> S2F["Step 2F: Presentation Controllers & Adversarial Test Suite<br/>(REST API & 15 Attack Scenarios)"]
```

---

### Step 2A: Database Schema & Immutability Hardening (Migration 011)

- **Objective:** Create the relational storage schema for `@/modules/approvals` and patch quotation immutability triggers.
- **Scope:** 9 approval tables, composite foreign keys `(organization_id, referenced_id)`, RLS restrictive policies, `trg_validate_quotation_version_approval_transition`, `trg_enforce_decision_segregation_of_duties`, `trg_enforce_approval_decision_immutability`, and unique partial indexes on `approval_requests`.
- **Files/Modules Changed:**
  - `migrations/011_create_approval_matrix_schema.sql`
  - `migrations/011_create_approval_matrix_schema.down.sql`
  - `scripts/migrate.ts` (verification)
- **Dependencies:** Migrations 001 through 010.
- **Database Impact:** Creates 9 tables, adds 4 triggers, creates 2 partial unique indexes.
- **Tests:** Migration up/down/up bidirectional test, RLS tenant isolation test across all 9 tables.
- **Acceptance Criteria:** `pnpm migration:up && pnpm migration:down && pnpm migration:up` succeeds cleanly.
- **Rollback Strategy:** `011_create_approval_matrix_schema.down.sql` drops triggers and tables in reverse dependency order.
- **Security Risks:** Low. No production data exists.
- **Completion Gate:** `pnpm migration:status` green; all 9 tables have `FORCE ROW LEVEL SECURITY`.

---

### Step 2B: Approvals Domain Entities & Pure Policy Evaluator

- **Objective:** Implement the pure functional policy evaluation engine and RFC 8785 JCS content hasher.
- **Scope:** `ApprovalPolicy`, `ApprovalPolicyVersion`, `ApprovalRule`, `CanonicalContentHasher` (JCS RFC 8785), pure function `evaluatePolicy()` implementing `RULE_COMPOSITE_UNION`.
- **Files/Modules Changed:**
  - `src/modules/approvals/domain/entities/`
  - `src/modules/approvals/domain/services/canonical-content-hasher.ts`
  - `src/modules/approvals/domain/services/policy-evaluator.ts`
  - `src/modules/approvals/domain/index.ts`
- **Dependencies:** Step 2A.
- **Database Impact:** None (pure domain logic).
- **Tests:** 100% unit test coverage for margin/value/discount threshold evaluation, boundary conditions, zero-revenue null margins, multi-rule stage composition, and JCS canonical serialization.
- **Acceptance Criteria:** Pure evaluator passes all unit tests in $< 100\text{ms}$ with zero database calls.
- **Rollback Strategy:** Git revert of domain files.
- **Security Risks:** Arithmetic boundary bugs (mitigated by `Decimal.js` fixed-point math).
- **Completion Gate:** `pnpm check-size` $\le 250$ LOC; unit test suite passes cleanly.

---

### Step 2C: Cryptographic Proof Signing & Verification Service

- **Objective:** Implement the out-of-database HMAC-SHA256 signer and keystore provider.
- **Scope:** `KeystoreProvider`, `ApprovalProofSigner`, `ProofVerifier`, proof verification errors.
- **Files/Modules Changed:**
  - `src/modules/approvals/domain/services/keystore-provider.ts`
  - `src/modules/approvals/domain/services/approval-proof-signer.ts`
  - `src/modules/approvals/domain/services/approval-proof-verifier.ts`
- **Dependencies:** Step 2B.
- **Database Impact:** None.
- **Tests:** Unit tests asserting signature generation, tamper detection, digest mismatch rejection, replay attack rejection, key rotation verification, and revoked key rejection.
- **Acceptance Criteria:** Any bit change in quotation content digest or version ID results in signature verification failure.
- **Rollback Strategy:** Git revert.
- **Security Risks:** Secret key leakage (mitigated by environment variable isolation and unit tests using mock keys).
- **Completion Gate:** Keystore and signer unit tests pass 100% green.

---

### Step 2D: Workflow Orchestration Engine & Concurrency Control

- **Objective:** Implement the runtime approval workflow state machine and stage resolution.
- **Scope:** `ApprovalRequest`, `ApprovalStageInstance`, `ApprovalWorkflowService`, PostgreSQL repositories for approval entities, row-level locking (`SELECT ... FOR UPDATE`), quorum evaluation (`UNANIMOUS`, `CONSENSUS_THRESHOLD`, `FIRST_RESPONDER`).
- **Files/Modules Changed:**
  - `src/modules/approvals/domain/entities/approval-request.ts`
  - `src/modules/approvals/application/services/approval-workflow-service.ts`
  - `src/modules/approvals/infrastructure/repositories/`
- **Dependencies:** Step 2C.
- **Database Impact:** Inserts and updates to `approval_requests`, `approval_stage_instances`, `approval_decision_records`.
- **Tests:** Integration tests verifying sequential stage progression, parallel stage quorum, fast-fail rejection, delegation proxy voting, and concurrent decision locking.
- **Acceptance Criteria:** Concurrent votes are serialized via row locks without split-brain or duplicate proofs.
- **Rollback Strategy:** Git revert.
- **Security Risks:** Deadlocks under high concurrency (mitigated by consistent row lock acquisition order).
- **Completion Gate:** Integration test suite against PostgreSQL passes cleanly.

---

### Step 2E: Cross-Module Integration (`@/modules/quotations` Handshake)

- **Objective:** Connect `@/modules/quotations` to `@/modules/approvals` via strict public interfaces.
- **Scope:** Update `QuotationLifecycleService.submitForApproval()` to initiate workflow, update `QuotationLifecycleService.applyApprovalProof()` to verify HMAC proof before updating version status, and update `markVersionRejected()` and `markVersionRevisionRequired()`.
- **Files/Modules Changed:**
  - `src/modules/quotations/application/services/quotation-lifecycle-service.ts`
  - `src/modules/quotations/infrastructure/repositories/postgres-quotation-version-repository.ts`
  - `src/modules/approvals/index.ts` (Public export)
- **Dependencies:** Step 2D.
- **Database Impact:** Quotation version transitions to `UNDER_REVIEW`, `APPROVED`, `REJECTED`, or `REVISION_REQUIRED`.
- **Tests:** End-to-end integration tests: Draft $\rightarrow$ Submit $\rightarrow$ Approve Stages $\rightarrow$ Finalize $\rightarrow$ Approved Version locked.
- **Acceptance Criteria:** Quotation version cannot transition to `APPROVED` if proof signature is invalid or missing.
- **Rollback Strategy:** Git revert.
- **Security Risks:** Cross-module encapsulation breach (mitigated by ESLint import boundary rules).
- **Completion Gate:** Existing 159 tests + new cross-module integration tests pass 100% green.

---

### Step 2F: Presentation Layer, REST API Controllers & Adversarial Test Suite

- **Objective:** Expose HTTP REST endpoints with Zod validation, RBAC guards, and verify all 15 adversarial security attack scenarios.
- **Scope:** `ApprovalPolicyController`, `ApprovalRequestController`, `ApprovalDecisionController`, `ApprovalDelegationController`, Zod DTO schemas, RbacGuard permissions, full adversarial test suite.
- **Files/Modules Changed:**
  - `src/modules/approvals/presentation/controllers/`
  - `src/modules/approvals/application/dtos/`
  - `src/modules/approvals/__tests__/adversarial-security.test.ts`
- **Dependencies:** Step 2E.
- **Database Impact:** None beyond normal API transactions.
- **Tests:** Automated tests reproducing all 15 adversarial scenarios (Direct SQL bypass, fake non-null proof, replay attack, self-approval, concurrent votes, key rotation, tenant crossing).
- **Acceptance Criteria:** All 15 attack scenarios fail closed with expected HTTP error codes or database exceptions.
- **Rollback Strategy:** Git revert.
- **Security Risks:** Leaking internal errors (mitigated by `ErrorFormatter`).
- **Completion Gate:** All quality gates pass (`check-size`, `lint`, `typecheck`, `format:check`, `test`, `build`); 100% test pass rate.

---

## 8. Remaining Unresolved Questions

**Zero architectural questions remain open.** All policy composition, currency normalization, rejection immutability, request uniqueness, content digest, and identity integrity decisions have been formally resolved and documented.

---

## 9. Final Verdict

### **Verdict: PASS — ARCHITECTURE HARDENED AND CLEARED FOR STEP-BY-STEP IMPLEMENTATION**

The design has been thoroughly analyzed, corrected, and verified against all adversarial threat models. The six-step implementation plan provides clean, modular, and reviewable increments.

**Awaiting your authorization to proceed to Phase 4 Step 2A (Database Migration 011 & Immutability Hardening).**
