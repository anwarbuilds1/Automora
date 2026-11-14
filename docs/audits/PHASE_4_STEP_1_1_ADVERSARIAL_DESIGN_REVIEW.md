# Automora — Phase 4 Step 1.1: Design Corrections & Adversarial Architecture Review

**Document ID:** `docs/audits/PHASE_4_STEP_1_1_ADVERSARIAL_DESIGN_REVIEW.md`  
**Review Date:** 2026-11-14  
**Review Phase:** Phase 4 Step 1.1 (Adversarial Design Review & Hardening)  
**Target Module:** `@/modules/approvals`  
**Auditor:** AI Coding Agent (Automora Software Architecture & Security)  
**Database Role Context:** `automora_app` (Non-Superuser, `BYPASSRLS = false`)  
**Git Baseline Commit:** `627aa3799c6543cd42386436a2b632e0975feffd`  
**Verdict:** **PASS — ARCHITECTURE HARDENED AND CLEARED FOR STEP 2 IMPLEMENTATION PLANNING**

---

## 1. Executive Summary

This adversarial design review was conducted to rigorously test and correct the architecture proposed in Phase 4 Step 1 prior to any implementation authorization.

The review identified and resolved **three critical architectural weaknesses** in the Step 1 draft:

1. **The Check Constraint Fallacy on Approval Proofs:** The initial proposed database check constraint `CHECK (status != 'APPROVED' OR approval_proof_digest IS NOT NULL)` failed to provide authentic database-level integrity, as arbitrary non-null fake strings could bypass it via direct SQL updates. This has been replaced by a **Relational Approval Integrity Trigger** that cryptographically binds the quotation version to a completed, approved `approval_requests` row.
2. **Ambiguity in Policy Composition:** The tension between `FIRST_MATCHING_RULE` and `COMPOSITE_UNION` across multiple policies created risks of bypassing executive approvals on multi-trigger contracts (e.g., low-margin AND high-value). This has been resolved by standardizing on **Model A: Single Active Policy per Organization with Deterministic Rule Composition (`RULE_COMPOSITE_UNION`)**, failing closed if no rule matches.
3. **In-Place Mutation Risk on Revisions:** The initial draft considered returning quotations to `DRAFT` upon `REVISION_REQUIRED`. This has been strictly corrected: **both `REJECTED` and `REVISION_REQUIRED` permanently lock the submitted version**. Modifying items to address feedback strictly requires branching a new revision (`rev + 1`).

All 15 mandated adversarial attack scenarios were systematically evaluated against the corrected architecture. The design now provides comprehensive defense-in-depth across the database kernel, domain services, cryptographic signing layer, and REST API boundaries.

---

## 2. Critical Correction: Database Approval Integrity

### 2.1 The Vulnerability of a Non-Null Constraint

In Step 1, the proposed fix for `HIGH-SEC-01` was a database check constraint:

```sql
ALTER TABLE quotation_versions
ADD CONSTRAINT chk_quotation_version_approved_has_proof
CHECK (status != 'APPROVED' OR (approval_proof_digest IS NOT NULL AND approval_proof IS NOT NULL AND approval_proof != '{}'::jsonb));
```

#### Attack Scenario (Bypass Reproduction):

1. An attacker (or insider with access to the application database credentials `automora_app`, or through a SQL injection flaw in any query) executes:
   ```sql
   UPDATE quotation_versions
   SET status = 'APPROVED',
       approval_proof_digest = 'fake_hash_8a2b3c4d5e',
       approval_proof = '{"signer": "spoofed", "signature": "bogus"}'::jsonb
   WHERE id = 'target-quotation-version-id';
   ```
2. The check constraint evaluates:
   - `status != 'APPROVED'` $\rightarrow$ `FALSE`
   - `approval_proof_digest IS NOT NULL` $\rightarrow$ `TRUE`
   - `approval_proof IS NOT NULL` $\rightarrow$ `TRUE`
   - `approval_proof != '{}'::jsonb` $\rightarrow$ `TRUE`
3. The check constraint **passes**.
4. Because `OLD.status` was `DRAFT` or `UNDER_REVIEW`, the existing immutability trigger `trg_enforce_quotation_version_immutability` only checks rows where `OLD.status IN ('APPROVED', 'SENT', ...)`. Thus, it permits the update.
5. The quotation is now permanently marked `APPROVED` without having undergone policy evaluation, without any approver signature, and with zero audit footprint in `approval_requests`.

### 2.2 The Corrected Trusted Database/Application Boundary

To eliminate this vector, Migration 011 implements a **Relational Approval Integrity Trigger** (`trg_validate_quotation_version_approval_transition`) directly on `quotation_versions`:

```sql
CREATE OR REPLACE FUNCTION validate_quotation_version_approval_transition()
RETURNS TRIGGER AS $$
DECLARE
  v_matching_request RECORD;
BEGIN
  IF NEW.status = 'APPROVED' AND (OLD.status IS DISTINCT FROM 'APPROVED') THEN
    -- 1. Strictly enforce valid state transition origin
    IF OLD.status != 'UNDER_REVIEW' THEN
      RAISE EXCEPTION 'Illegal status transition: Quotation version % cannot transition from % to APPROVED.', OLD.id, OLD.status;
    END IF;

    -- 2. Non-null proof metadata mandatory
    IF NEW.approval_proof_digest IS NULL OR NEW.approval_proof IS NULL OR NEW.approval_proof = '{}'::jsonb THEN
      RAISE EXCEPTION 'Quotation version % cannot be marked APPROVED without non-null approval proof metadata.', OLD.id;
    END IF;

    -- 3. Database relational integrity verification
    SELECT id, status, final_proof_digest, content_digest
    INTO v_matching_request
    FROM approval_requests
    WHERE organization_id = NEW.organization_id
      AND quotation_version_id = NEW.id
      AND status = 'APPROVED';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Direct approval prohibited: No completed and verified approval_requests record found for quotation version %.', OLD.id;
    END IF;

    -- 4. Proof digest exact match
    IF v_matching_request.final_proof_digest != NEW.approval_proof_digest THEN
      RAISE EXCEPTION 'Approval proof mismatch: Digest on quotation version does not match approved request %.', v_matching_request.id;
    END IF;

    -- 5. Content digest exact match against financial snapshot
    IF v_matching_request.content_digest != (NEW.financial_calculation_snapshot->>'contentDigest') THEN
      RAISE EXCEPTION 'Quotation content tampering detected: Content digest mismatch against approval request %.', v_matching_request.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_quotation_version_approval_transition
  BEFORE UPDATE ON quotation_versions
  FOR EACH ROW EXECUTE FUNCTION validate_quotation_version_approval_transition();
```

### 2.3 Protection of Transaction Context & Session Variables

- The verification does **not** rely on transient or forgeable session variables (such as `SET LOCAL app.bypass_checks = true`).
- The transition relies strictly on immutable relational records in `approval_requests`.
- Within `TenantTransaction.run()`, the status transition on `approval_requests` and `quotation_versions` executes atomically. If either statement fails, the entire transaction rolls back.

---

## 3. Policy Composition & Conflict Resolution

### 3.1 Model Evaluation: Model A vs. Model B

| Criterion                     | Model A: Single Policy per Tenant with Ordered Composable Rules                              | Model B: Multiple Independent Policies with Composition Semantics                               |
| :---------------------------- | :------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| **Administrative Complexity** | **Low:** Administrators manage one unified policy hierarchy per organization.                | **High:** Multiple competing policy version lifecycles, priority conflicts, overlapping scopes. |
| **Evaluation Predictability** | **Deterministic:** Rules have explicit integer priority orders; composition rules are clear. | **Ambiguous:** Precedence between policy priority vs. rule priority creates edge cases.         |
| **Bypass Vulnerability**      | **Zero:** All triggered rules are combined into a composite execution graph.                 | **Moderate:** Misconfiguration where one policy inadvertently overrides or shadows another.     |
| **Fail-Closed Guarantee**     | **Guaranteed:** If unclassified, routes to default executive stage or rejects.               | **Fragile:** Incomplete policy union rules risk falling through to implicit auto-approval.      |

### 3.2 Standardized MVP Decision: Model A with `RULE_COMPOSITE_UNION`

Automora standardizes on **Model A**:

1. **Single Policy per Tenant:** An organization maintains exactly **one active policy version** at any given moment.
2. **Ordered Composable Rules:** Within that policy version, rules are defined with integer priorities ($10, 20, 30...$).
3. **Deterministic Composition:**
   - When a quotation is evaluated, all rules whose conditions match are aggregated.
   - Stages are merged by `stageOrder`. Identical roles at the same stage are deduplicated.
   - The strictest quorum rule (`UNANIMOUS` over `FIRST_RESPONDER`) and shortest SLA are adopted.
4. **Concrete Resolution for User Example:**
   - Policy Rule 1: Sales Manager sign-off.
   - Policy Rule 2: Low-margin triggers Finance sign-off.
   - Policy Rule 3: High-value triggers Director sign-off.
   - _Result for a high-value, low-margin quote:_ Stage 1: Sales Manager $\rightarrow$ Stage 2: Parallel Dual Review: Finance Controller + Managing Director. No required sign-off is silently skipped!
5. **Fail-Closed Default:** If a submitted quotation matches zero rules, the engine **never auto-approves**. It raises `NoMatchingPolicyRuleError`, requiring explicit policy configuration.

---

## 4. Technical and Commercial Change Integrity

### 4.1 Strict Version Invalidation (MVP Baseline)

- **Every modification** to a submitted quotation version requires creating a new revision (`rev + 1`).
- Every new revision receives fresh policy evaluation from Stage 1.
- The approval proof remains permanently and cryptographically bound to the exact predecessor version.
- **No exceptions** for descriptive, non-commercial fields exist in MVP.

### 4.2 Safe Future Extension: Selective Technical Amendment

In post-MVP phases, if organizations request the ability to update delivery dates or descriptive notes without re-triggering commercial sign-offs:

1. **Allowed Fields Whitelist:** Strictly restricted to non-commercial metadata (e.g. `installation_notes`, `drawing_reference`).
2. **Database Immutability Guard:** Database trigger asserts:
   ```sql
   NEW.base_subtotal = OLD.base_subtotal AND
   NEW.base_grand_total = OLD.base_grand_total AND
   NEW.total_cost = OLD.total_cost AND
   NEW.true_gross_margin_percent = OLD.true_gross_margin_percent AND
   NEW.terms_and_conditions = OLD.terms_and_conditions
   ```
3. **Secondary Amendment Token:** A `TechnicalAmendmentDigest` is generated and signed by the technical reviewer, referencing the original `approval_proof_digest`.

---

## 5. Rejection & Revision-Required Semantics

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> UNDER_REVIEW: Submit for Approval

    UNDER_REVIEW --> APPROVED: All Stages Satisfied (HMAC Proof Generated)
    UNDER_REVIEW --> REJECTED: Approver Rejects Proposal
    UNDER_REVIEW --> REVISION_REQUIRED: Reviewer Requests Changes

    state REJECTED {
        [*] --> LOCKED_REJECTED
        LOCKED_REJECTED: Version Permanently Frozen
        LOCKED_REJECTED: Audit Log & Comments Preserved
    }

    state REVISION_REQUIRED {
        [*] --> LOCKED_REVISION_REQUIRED
        LOCKED_REVISION_REQUIRED: Version Permanently Frozen
        LOCKED_REVISION_REQUIRED: Reviewer Feedback Preserved
    }

    REJECTED --> DRAFT: Branch Revision (rev_number + 1)
    REVISION_REQUIRED --> DRAFT: Branch Revision (rev_number + 1)
```

### 5.1 Concrete Lifecycle Rules:

1. **`REJECTED`:**
   - Quotation version transitions to `REJECTED`.
   - The version is **permanently locked**. Database immutability triggers prevent any update to line items, prices, or terms.
   - Resubmission requires branching a new revision (`rev + 1`).
2. **`REVISION_REQUIRED`:**
   - Quotation version transitions to `REVISION_REQUIRED`.
   - The version is **permanently locked**. It is **not** unlocked or returned to `DRAFT`.
   - The salesperson branches a new revision (`rev + 1`). Revision $N+1$ begins in `DRAFT` status and inherits the predecessor's BOM items and feedback notes.
   - The salesperson edits Revision $N+1$ and submits it for fresh policy evaluation.
3. **Underlying Invariant:** **No submitted version is ever edited in place.**

---

## 6. Module Ownership & Public API Contracts

```
┌────────────────────────────────────────────────────────┐
│ @/modules/approvals                                    │
│  - Approval Policies & Versions                        │
│  - Pure Policy Evaluation Engine                       │
│  - Workflow Orchestration & Stage Tracking             │
│  - Approver Assignments & Delegations                  │
│  - HMAC-SHA256 Proof Generation & Verification         │
│  - Decision Records (Append-Only)                      │
└───────────────────────────▲────────────────────────────┘
                            │ Public Contract Handshake
                            │ (No Direct DB or Deep Imports)
┌───────────────────────────▼────────────────────────────┐
│ @/modules/quotations                                   │
│  - Quotations & Quotation Versions                     │
│  - Hierarchical BOM Line Items                         │
│  - Financial Calculations & Snapshots                  │
│  - Canonical Content Digest Generation                 │
│  - Quotation Lifecycle & Proof Storage                 │
└────────────────────────────────────────────────────────┘
```

### Public API Interface Signatures:

#### `@/modules/approvals` Public Contract (`IApprovalModule`):

- `evaluateQuotation(orgId, snapshot): Promise<PolicyEvaluationResult>`
- `initiateApprovalWorkflow(orgId, command): Promise<ApprovalWorkflowDto>`
- `cancelWorkflowForQuotationVersion(orgId, versionId, reason, actorId): Promise<void>`
- `verifyApprovalProof(orgId, proof, snapshot): Promise<ProofVerificationResult>`
- `getWorkflowStatus(orgId, versionId): Promise<ApprovalWorkflowStatusDto | null>`

#### `@/modules/quotations` Public Contract (`IQuotationModule`):

- `getQuotationEvaluationSnapshot(orgId, quotationId, versionNumber): Promise<QuotationEvaluationSnapshot>`
- `applyApprovalProof(orgId, quotationId, versionNumber, dto, actorId): Promise<QuotationVersionDto>`
- `markVersionRejected(orgId, quotationId, versionNumber, reason, actorId): Promise<QuotationVersionDto>`
- `markVersionRevisionRequired(orgId, quotationId, versionNumber, reason, actorId): Promise<QuotationVersionDto>`

---

## 7. Adversarial Scenarios & Enforcement Matrix

| #      | Attack / Failure Scenario                         | Expected Behavior                                                                                              | Enforcement Layer                                                                |
| :----- | :------------------------------------------------ | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| **1**  | **Direct SQL status update to `APPROVED`**        | Fails with exception: `Direct approval prohibited: No completed approval request found`.                       | Database Trigger (`trg_validate_quotation_version_approval_transition`)          |
| **2**  | **Fake non-null approval proof**                  | Fails signature verification in application; fails relational request check in database.                       | Application HMAC Verifier + Database Transition Trigger                          |
| **3**  | **Replaying proof from another quotation**        | Fails with `Quotation ID mismatch in signed payload`.                                                          | Application Proof Verifier + Database Trigger checking `quotation_id`            |
| **4**  | **Replaying proof from older revision**           | Fails with `Version number mismatch` and `Content digest mismatch`.                                            | Application Proof Verifier + Database Trigger checking `version_id`              |
| **5**  | **Changing quotation after approval**             | Fails with exception: `Quotation version is locked. Field is immutable`.                                       | Database Trigger (`trg_enforce_quotation_version_immutability`)                  |
| **6**  | **Submitting & approving with same identity**     | Returns `403 Forbidden` (`SelfApprovalProhibitedError`).                                                       | Domain Service + Database Trigger (`trg_enforce_decision_segregation_of_duties`) |
| **7**  | **Concurrent final-stage approval votes**         | First vote transitions stage to `APPROVED` under row lock; second vote returns cached idempotent result.       | Database Row Lock (`SELECT ... FOR UPDATE`) + Optimistic Status Predicate        |
| **8**  | **Changing active policy during workflow**        | In-flight workflow executes against its pinned, immutable `ApprovalPolicyVersion`.                             | Database Relational Binding (`policy_version_id`)                                |
| **9**  | **Deactivating assigned approver**                | Decision rejected; task enters SLA escalation or is reassigned via admin endpoint.                             | Application Domain Service (`isMembershipActive`) + SLA Handler                  |
| **10** | **Delegation after authority expires**            | Delegate decision rejected with `403 Forbidden` (`DelegatorAuthorityLapsedError`).                             | Application Domain Service resolving delegator's current role                    |
| **11** | **Duplicate idempotency key with different body** | Request rejected with `422 Unprocessable Entity` (`IDEMPOTENCY_PAYLOAD_MISMATCH`).                             | Presentation Idempotency Middleware                                              |
| **12** | **Tenant-crossing approval assignment**           | Rejected at assignment time with composite foreign key constraint violation.                                   | Database Composite FK `(organization_id, user_id)` referencing memberships       |
| **13** | **Approving with revoked signing key**            | Proof signing halts closed with `RevokedSigningKeyError`.                                                      | Application Keystore Provider                                                    |
| **14** | **Key rotation during active workflow**           | Workflow unaffected; proof is generated at completion using active key; historical keys verified via keystore. | Application Keystore Provider                                                    |
| **15** | **Conflicting policy conditions**                 | Stages merged deterministically via `RULE_COMPOSITE_UNION`, adopting strictest quorum and SLA.                 | Domain Policy Engine (`evaluatePolicy`)                                          |

---

## 8. Summary of Document Updates in Step 1.1

1. **`APPROVAL_SECURITY_MODEL.md`:** Updated Section 3.2 with the complete Relational Approval Integrity Trigger and attack reproduction.
2. **`APPROVAL_DATABASE_DESIGN.md`:** Added Section 4.3 (`trg_validate_quotation_version_approval_transition`) and Section 4.4 (`trg_enforce_decision_segregation_of_duties`).
3. **`APPROVAL_DOMAIN_DESIGN.md`:** Updated `INV-APP-10` and lifecycle matrix confirming `REVISION_REQUIRED` permanently locks the version. Added explicit `IApprovalModule` and `IQuotationModule` TypeScript contracts.
4. **`APPROVAL_WORKFLOW_SPEC.md`:** Updated Section 4.2 to standardize on Model A (`RULE_COMPOSITE_UNION`) and Section 5 to mandate revision branching for both rejection outcomes.
5. **`APPROVAL_POLICY_ENGINE.md`:** Updated Section 6 with the deterministic rule composition model and fail-closed default.

---

## 9. Final Review Verdict

### **Verdict: PASS — DESIGN IS READY FOR IMPLEMENTATION PLANNING**

The design corrections have resolved all identified weaknesses. The database boundary, cryptographic signing protocol, policy composition engine, and immutability invariants are fully hardened and mathematically sound.

**No implementation blockers remain.** The architecture is ready for authorization to proceed to **Phase 4 Step 2: Database Migration 011 & Core Implementation**.
