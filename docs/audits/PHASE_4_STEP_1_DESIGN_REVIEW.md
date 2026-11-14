# Automora — Phase 4 Step 1: Approval Matrix Engine Architecture & Design Review

**Document ID:** `docs/audits/PHASE_4_STEP_1_DESIGN_REVIEW.md`  
**Review Date:** 2026-11-14  
**Review Type:** Architecture, Domain Model & Security Design Review  
**Auditor:** AI Coding Agent (Automora Software Architecture & Security)  
**Target Module:** `@/modules/approvals`  
**Git Baseline Commit:** `627aa3799c6543cd42386436a2b632e0975feffd`  
**Verdict:** **RECOMMENDED FOR FORMAL APPROVAL (READY FOR STEP 2 IMPLEMENTATION PLANNING)**

---

## 1. Executive Design Summary

Phase 4 Step 1 establishes the comprehensive architecture, domain specification, database schema, security model, and API contracts for the **Approval Matrix Engine & Multi-Level Approval Workflows**.

The design defines `@/modules/approvals` as a standalone bounded context within the Automora modular monolith. It enables organizations to define versioned approval policies with rules triggered by margin floors, total project values, line and document discount caps, customer payment credit terms, customer segments, and business lines. It orchestrates sequential, parallel, and hybrid approval flows, calculates configurable quorums, enforces 4-eyes separation of duties, and generates HMAC-SHA256 digital approval proofs bound to exact quotation revisions and canonical BOM content hashes.

### Suite of Architecture Artifacts Produced:

1. **Domain Model:** [`APPROVAL_DOMAIN_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_DOMAIN_DESIGN.md)
2. **Workflow Engine:** [`APPROVAL_WORKFLOW_SPEC.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_WORKFLOW_SPEC.md)
3. **Policy Evaluator:** [`APPROVAL_POLICY_ENGINE.md`](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/APPROVAL_POLICY_ENGINE.md)
4. **Security Architecture:** [`APPROVAL_SECURITY_MODEL.md`](file:///home/anwar/Workspace/personal/automora/docs/08-security/APPROVAL_SECURITY_MODEL.md)
5. **Database Architecture:** [`APPROVAL_DATABASE_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/05-database/APPROVAL_DATABASE_DESIGN.md)
6. **API Specification:** [`APPROVAL_API_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/03-api/APPROVAL_API_DESIGN.md)

---

## 2. Resolution of the 12 Architectural Questions

The 12 architectural questions posed in the prompt have been thoroughly analyzed and resolved as follows:

### Q1: Can one quotation match multiple policies?

- **Recommended Answer:** **No, a quotation matches at most one policy, but that policy may contain multiple rules.** An organization defines a single active policy for a given scope (or defaults to the Organization Global Policy).
- **Alternatives Considered:** Allowing multiple independent policies to match simultaneously.
- **Trade-offs:** Multiple matching policies introduce unpredictable combinatorial stage ordering and confusion for approvers. A single scoped policy with prioritized rules guarantees deterministic, predictable execution.
- **Human Confirmation Required?** No (standard enterprise workflow practice).

---

### Q2: If multiple rules match, are their stages merged or are independent workflows created?

- **Recommended Answer:** **Strict Priority Resolution (`FIRST_MATCHING_RULE`) for MVP, with opt-in `COMPOSITE_UNION` merging stages sequentially.**
- **Alternatives Considered:** Spawning independent parallel workflows for each rule.
- **Trade-offs:** Spawning independent workflows causes state synchronization deadlocks if one workflow approves while another rejects. Sequential stage merging guarantees a single coherent workflow state machine.
- **Human Confirmation Required?** No.

---

### Q3: Can a parallel stage contain users with different authority levels?

- **Recommended Answer:** **Yes.** For example, a parallel Stage 2 can require review by a Lead Systems Engineer (Technical) and a Finance Controller (Commercial).
- **Alternatives Considered:** Requiring all approvers in a parallel stage to hold the exact same role.
- **Trade-offs:** Cross-functional peer review is a core requirement for industrial bids where technical scope and commercial credit terms are evaluated concurrently.
- **Human Confirmation Required?** No.

---

### Q4: Can a delegated approver delegate further (chained delegation)?

- **Recommended Answer:** **Strictly Prohibited.** If User A delegates to User B, User B cannot re-delegate User A's authority to User C.
- **Alternatives Considered:** Permitting transitive delegation up to a fixed depth limit.
- **Trade-offs:** Chained delegation destroys audit accountability and enables privilege escalation.
- **Human Confirmation Required?** No (mandatory security invariant).

---

### Q5: Can an approver approve after the deadline but before escalation executes?

- **Recommended Answer:** **Yes (Grace Period Semantics).** As long as the task has not been explicitly reassigned or cancelled by an administrator, late decisions are accepted and logged with an `is_overdue = true` audit flag.
- **Alternatives Considered:** Hard-locking the task at the exact second the deadline expires.
- **Trade-offs:** Hard-locking causes operational bottlenecks when managers are in client meetings and approve minutes after the SLA.
- **Human Confirmation Required?** No.

---

### Q6: What happens when a policy is deactivated while workflows are active?

- **Recommended Answer:** **In-flight workflows continue executing against the pinned, immutable `ApprovalPolicyVersion` under which they were submitted.**
- **Alternatives Considered:** Terminating in-flight workflows and forcing re-evaluation against the new policy.
- **Trade-offs:** Forcing re-evaluation resets active reviews and frustrates customers awaiting turnaround. Immutable version pinning guarantees stable workflow execution.
- **Human Confirmation Required?** No.

---

### Q7: Can a rejected quotation be resubmitted without changing its commercial content?

- **Recommended Answer:** **No.** A rejection permanently locks the quotation version as `REJECTED`. Resubmission requires branching a new revision (`rev + 1`). Resubmitting identical content without modifications is blocked.
- **Alternatives Considered:** Permitting in-place resubmission of rejected versions.
- **Trade-offs:** In-place resubmission violates ADR-0006 revision immutability and corrupts audit history.
- **Human Confirmation Required?** No.

---

### Q8: Which quotation fields contribute to the approval digest?

- **Recommended Answer:** The canonical content digest binds: `organizationId`, `quotationId`, `versionNumber`, `baseSubtotal`, `baseGrandTotal`, `totalCost`, `grossMarginPercent`, `termsAndConditions`, and the deterministic array of all line items (`id`, `parentItemId`, `partNumber`, `quantity`, `unitSellingPrice`, `unitCost`, `discountPercent`, `taxRatePercent`).
- **Alternatives Considered:** Hashing only financial totals.
- **Trade-offs:** Hashing only totals allows an attacker to alter BOM component items or vendor costs without changing the grand total.
- **Human Confirmation Required?** No (essential cryptographic invariant).

---

### Q9: How are technical changes distinguished from commercial changes?

- **Recommended Answer:** The quotation engine detects whether an edit mutates commercial fields (prices, margins, discounts, terms) versus purely non-commercial technical descriptions. However, **any line-item change updates the `content_digest`**, requiring re-approval to prevent scope-creep.
- **Alternatives Considered:** Allowing technical description changes without invalidating approval.
- **Trade-offs:** In industrial automation, technical scope definitions (e.g. changing PLC brand from Siemens to a low-cost substitute) directly affect supplier cost and feasibility.
- **Human Confirmation Required?** Yes (Confirm whether organizations require a "minor technical amendment" path).

---

### Q10: Can an already-approved workflow be revoked?

- **Recommended Answer:** **No.** Once a workflow completes and the proof is applied, the quotation version is permanently `APPROVED`. If terms must change prior to dispatch, the user must cancel the version or branch a new revision (`rev + 1`).
- **Alternatives Considered:** Allowing an approver to "un-approve" an approved quotation.
- **Trade-offs:** Revoking approved quotations creates race conditions with dispatched client proposals.
- **Human Confirmation Required?** No.

---

### Q11: How are approval decisions handled if a signing key is rotated?

- **Recommended Answer:** Every proof includes a `signingKeyId`. The platform maintains historical signing keys in a read-only keystore. During verification, the system looks up the key by `signingKeyId`. As long as the key is not marked `revoked`, verification succeeds.
- **Alternatives Considered:** Re-signing all historical approved quotations with the new key.
- **Trade-offs:** Re-signing historical records violates database immutability.
- **Human Confirmation Required?** No.

---

### Q12: What is the exact boundary between approval module ownership and quotation lifecycle ownership?

- **Recommended Answer:**
  - `@/modules/approvals` owns: Policies, versions, rules, stage templates, workflow execution, stage instances, assignees, decisions, delegations, proof signing.
  - `@/modules/quotations` owns: Quotations, versions, BOM line items, financial snapshots, quotation lifecycle status, and proof verification.
  - Communication is strictly via public service interfaces (`@/modules/approvals` and `@/modules/quotations`).
- **Alternatives Considered:** Embedding approval logic inside the quotation module.
- **Trade-offs:** Embedding creates bloated monolithic files and violates the 250 LOC file-size ceiling and modular monolith architecture.
- **Human Confirmation Required?** No.

---

## 3. Scope Classification: MVP vs. Later Extensions

| Feature / Capability                                  |    Classification     | Rationale                                                    |
| :---------------------------------------------------- | :-------------------: | :----------------------------------------------------------- |
| **Organization Policy Management**                    |        **MVP**        | Core baseline required for tenant onboarding.                |
| **Immutable Policy Versions**                         |        **MVP**        | Mandatory database immutability requirement.                 |
| **Deterministic Rule Evaluator**                      |        **MVP**        | Pure function evaluating margins, totals, discounts, terms.  |
| **Sequential Approval Stages**                        |        **MVP**        | Standard baseline for multi-tier management sign-offs.       |
| **Parallel Approval Stages**                          |        **MVP**        | Required for concurrent technical and commercial reviews.    |
| **Quorum Models (`UNANIMOUS`, `THRESHOLD`, `FIRST`)** |        **MVP**        | Essential for flexible operational routing.                  |
| **Segregation of Duties (4-Eyes)**                    |        **MVP**        | Critical fraud prevention requirement.                       |
| **HMAC-SHA256 Proof Signing & Verification**          |        **MVP**        | Addresses Step 0 critical security vulnerabilities.          |
| **Rejection & Revision-Required Flow**                |        **MVP**        | Basic operational workflow requirement.                      |
| **Temporary Out-of-Office Delegations**               |        **MVP**        | Prevents approval bottlenecks during staff leaves.           |
| **Multi-Currency FX Snapshot**                        |        **MVP**        | Ensures deterministic foreign currency threshold evaluation. |
| **Dynamic Supervisor Escalation**                     |   _Later Extension_   | Requires full organizational hierarchy tree in DB.           |
| **Email / Slack / Webhook Notifications**             |   _Later Extension_   | Decoupled via Automora event dispatcher in Phase 5.          |
| **Automated SLA Timer Background Cron**               |   _Later Extension_   | Manual check & API endpoint in MVP; background worker later. |
| **Multi-Company Group Governance**                    | _Explicitly Excluded_ | Out of scope for single-tenant organization model.           |

---

## 4. Recommended Implementation Sequence (Phase 4 Step 2)

1. **Step 2A: Database Migration 011**
   - Create 9 approval tables with composite foreign keys `(organization_id, referenced_id)` and RLS.
   - Patch `enforce_quotation_version_immutability()` to include `approval_proof` fields (`CRIT-SEC-01`).
   - Add database check constraint on `quotation_versions` requiring proof for `APPROVED` status (`HIGH-SEC-01`).
   - Add append-only triggers on `approval_decision_records`.
2. **Step 2B: Approvals Domain & Pure Evaluator**
   - Implement `ApprovalPolicy`, `ApprovalRule`, `ApprovalRequest` entities.
   - Implement pure functional `evaluatePolicy()` with 100% test coverage.
3. **Step 2C: Cryptographic Proof Signer & Verifier**
   - Implement canonical JSON serializer, content hasher, and HMAC-SHA256 signer (`HIGH-SEC-02`).
   - Integrate signature verification into `QuotationLifecycleService.applyApprovalProof()`.
4. **Step 2D: Workflow Orchestration & Concurrency**
   - Implement `ApprovalWorkflowService` with `SELECT ... FOR UPDATE` and optimistic status predicates (`MED-CONC-01`).
5. **Step 2E: Presentation & API Controllers**
   - Implement REST controllers, Zod validation schemas, and RBAC guards.
6. **Step 2F: Adversarial Integration & Immutability Test Suite**
   - Verify all security attack scenarios, tenant isolation, and quality gates.

---

## 5. Acceptance Criteria for Phase 4 Implementation

1. **Database Immutability:** Direct SQL `UPDATE` or `DELETE` on `approval_decision_records` fails with database exception.
2. **Quotation Hardening:** Attempting to modify `approval_proof` on an approved quotation version fails with immutability trigger exception.
3. **Direct SQL Approval Blocked:** Attempting to update `status = 'APPROVED'` on `quotation_versions` without valid proof fails with check constraint violation.
4. **Segregation of Duties:** Submitter cannot approve their own quotation revision; returns `403 Forbidden`.
5. **Replay Rejection:** Replaying a proof from Revision 0 onto Revision 1 fails signature and content digest verification.
6. **Quorum Correctness:** Parallel stage transitions to `APPROVED` only when configured quorum ($M\text{-of-}N$ or Unanimous) is met.
7. **Code Governance:** All new source files strictly conform to $\le 250$ LOC ceiling (`pnpm check-size`).
8. **Test Coverage:** All unit and integration suites pass against real PostgreSQL test database with non-superuser role `automora_app`.
