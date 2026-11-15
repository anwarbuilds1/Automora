# Approval Matrix Engine: Workflow Execution Specification

**Document ID:** `docs/04-domain/APPROVAL_WORKFLOW_SPEC.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED SPECIFICATION  
**Author:** AI Coding Agent (Automora Software Architecture)  
**Target Module:** `@/modules/approvals`  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`APPROVAL_DOMAIN_DESIGN.md`](APPROVAL_DOMAIN_DESIGN.md)
- [`APPROVAL_POLICY_ENGINE.md`](../02-architecture/APPROVAL_POLICY_ENGINE.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary

This document specifies the runtime execution mechanics for multi-stage quotation approvals. It defines how requests traverse sequential and parallel stages, how concurrent approver decisions are serialized without deadlocks, how notifications are guaranteed via a transactional outbox, and how quorums and consensus are mathematically evaluated.

---

## 2. Concurrency Control, Lock Ordering & Deadlock Prevention

### 2.1 The Concurrent Decision Race Condition

In parallel approval stages (e.g. Stage 2 requires sign-off from both `FINANCE_CONTROLLER` and `SALES_VP`), two approvers may submit their decisions simultaneously. Without deterministic locking:

1. Approver A evaluates quorum: sees 0 approved decisions, records approval, computes total approvals = 1 (stage incomplete).
2. Approver B evaluates quorum concurrently: sees 0 approved decisions, records approval, computes total approvals = 1 (stage incomplete).
3. **Defect:** Both approvers approved, but the stage remains permanently stuck in `IN_PROGRESS` because neither transaction detected the other's commit!

### 2.2 Strict Lock Ordering Standard

To guarantee serialization and completely prevent database deadlocks (`40P01`), every transaction recording a decision must acquire pessimistic row locks in a strictly defined hierarchical order:

```
┌────────────────────────────────────────────────────────────────────────┐
│ STRICT PESSIMISTIC LOCK ORDER                                          │
│                                                                        │
│ 1. quotation_versions      (SELECT ... FOR UPDATE WHERE id = :ver_id)   │
│ 2. approval_requests       (SELECT ... FOR UPDATE WHERE id = :req_id)   │
│ 3. approval_stage_instances(SELECT ... FOR UPDATE WHERE id = :stg_id)   │
└────────────────────────────────────────────────────────────────────────┘
```

```typescript
/**
 * Decision recording and quorum evaluation under strict pessimistic locks.
 * Executed strictly by automora-finalizer-svc using the automora_approval_finalizer role
 * in response to an Authenticated Decision Command Envelope over mTLS (CRIT-02).
 */
export async function recordApproverDecisionWithLock(
  client: PoolClient,
  tenantId: string,
  requestId: string,
  stageId: string,
  command: AuthenticatedDecisionCommand,
): Promise<DecisionResult> {
  // Step 1: Lock the parent approval request
  const reqRes = await client.query(
    `SELECT quotation_version_id, status FROM public.approval_requests
     WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
    [requestId, tenantId],
  );
  if (reqRes.rows[0].status !== 'IN_PROGRESS') {
    throw new InvalidWorkflowStateError('Approval request is not in progress.');
  }

  // Step 2: Lock the target stage instance
  const stgRes = await client.query(
    `SELECT id, stage_order, status, quorum_rule, quorum_threshold
     FROM public.approval_stage_instances
     WHERE id = $1 AND approval_request_id = $2 AND organization_id = $3
     FOR UPDATE`,
    [stageId, requestId, tenantId],
  );
  const stage = stgRes.rows[0];
  if (stage.status !== 'IN_PROGRESS') {
    throw new InvalidWorkflowStateError('Stage is not open for decisions.');
  }

  // Step 3: Insert decision record with full session provenance (CRIT-02)
  await client.query(
    `INSERT INTO public.approval_decision_records
     (organization_id, stage_instance_id, actor_user_id, on_behalf_of_user_id, outcome, comments,
      auth_token_jti, auth_session_hash, idempotency_key, provenance_signature)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      tenantId,
      stageId,
      command.actorUserId,
      command.onBehalfOfUserId,
      command.outcome,
      command.comments,
      command.authTokenJti,
      command.sessionSignatureHash,
      command.idempotencyKey,
      command.provenanceSignature,
    ],
  );

  // Step 4: Re-evaluate quorum with guaranteed locked state
  return evaluateStageQuorumUnderLock(client, tenantId, stage);
}
```

### 2.3 Transient Deadlock & Serialization Failure Retries

If PostgreSQL raises a serialization failure (`40001`) or deadlock (`40P01`), the transaction runner automatically retries execution with exponential backoff and jitter (maximum 3 attempts, base backoff 50ms).

---

## 3. Transactional Outbox Pattern for Notification Guarantees

### 3.1 The Dual-Write Problem

Updating the database and making an HTTP/SMTP call to send emails or webhooks in the same controller method creates an unrecoverable failure mode: if the email service fails, the transaction is rolled back or inconsistent; if the database commits but the process crashes before sending email, notifications are permanently lost.

### 3.2 Outbox Schema & Delivery Architecture

```sql
CREATE TABLE IF NOT EXISTS approval_notifications_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL, -- 'STAGE_ASSIGNED', 'DECISION_RECORDED', 'WORKFLOW_APPROVED'
    aggregate_id UUID NOT NULL, -- approval_request_id
    payload JSONB NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- PENDING, PROCESSING, SENT, FAILED
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 5,
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMPTZ,
    error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_approval_outbox_pending
    ON approval_notifications_outbox (status, next_retry_at)
    WHERE status IN ('PENDING', 'FAILED');
```

1. **Atomic Outbox Insertion:** When a stage activates or decision is recorded, the notification record is inserted into `approval_notifications_outbox` within the **exact same database transaction** that updates stage state.
2. **Asynchronous Dispatch Worker:** A background worker polls `approval_notifications_outbox` using `SELECT ... FOR UPDATE SKIP LOCKED`, dispatches emails/webhooks, and marks rows `SENT`.
3. **Exponential Backoff:** Failed dispatches increment `retry_count` and set `next_retry_at = CURRENT_TIMESTAMP + (2^retry_count * 30 seconds)`.

---

## 4. Quorum Models & Mathematical Evaluation

When a stage has multiple assigned reviewers, stage completion is determined by its `QuorumRule`:

| Quorum Rule                    | Description                                                            | Completion Condition                                                     | Fast-Fail Condition                                                                                       |
| :----------------------------- | :--------------------------------------------------------------------- | :----------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| **`ALL_REQUIRED`** _(Default)_ | Every assigned approver must explicitly record an `APPROVED` decision. | $\text{ApprovedCount} == \text{TotalAssignees}$                          | $\text{RejectedCount} > 0$ (single rejection fails stage immediately)                                     |
| **`MAJORITY`**                 | A strict majority ($> 50\%$) of assigned approvers must approve.       | $\text{ApprovedCount} > \lfloor \frac{\text{TotalAssignees}}{2} \rfloor$ | $\text{RejectedCount} \ge \lceil \frac{\text{TotalAssignees}}{2} \rceil$ (impossible to achieve majority) |
| **`ANY_APPROVER`**             | The first approver to record a decision decides the stage.             | $\text{ApprovedCount} \ge 1$                                             | $\text{RejectedCount} \ge 1$                                                                              |

### 4.1 Request for Revision Semantics

- If any approver records `REVISION_REQUIRED`:
  - The stage instance immediately transitions to `REVISION_REQUIRED`.
  - The parent approval request transitions to `REVISION_REQUIRED`.
  - All remaining open review tasks for that request are cancelled.
  - The quotation version is permanently locked. Resubmission requires branching revision $N+1$.

---

## 5. HIGH-05: Workflow Poisoning & Recovery Strategy

### 5.1 Threat Scenarios under Direct SQL Execution as `automora_app`

An adversary with raw SQL execution could attempt to poison workflow tables:

1. **Rogue Approval Request Injection:** Inserting an extra `approval_requests` row in status `APPROVED`.
2. **Fake Decision Record Injection:** Inserting fake rows into `approval_decision_records`.
3. **Duplicate Active Requests:** Creating conflicting active workflows on the same quotation version.
4. **Invalid Stage Assignments:** Inserting unauthorized users into `approval_stage_assignees`.

### 5.2 Multi-Layer Recovery Architecture

1. **Partial Unique Indexes Prevent Duplicate Poisoning:**
   - `uq_approval_requests_single_active` prevents more than one active request per quotation version.
   - `uq_approval_requests_single_approved` guarantees at most one approved request can ever exist per version.
2. **Finalizer Independent Re-Evaluation Blocks Injected Decisions:**
   - When `automora-finalizer-svc` processes finalization, it queries `organization_memberships` for every decision actor.
   - Injected decisions attributed to non-existent users, inactive members, or users lacking the stage role trigger immediate rejection.
   - The finalizer independently re-evaluates the active policy against the quotation version and line items. If stage templates do not match the policy evaluation output, finalization halts.
3. **Administrative Recovery Protocol:**
   - If an active workflow is poisoned by rogue data, administrators invoke `POST /api/v1/approvals/requests/:id/cancel` (requires `approval:policy_manage`).
   - The corrupted request transitions to `CANCELLED`.
   - The quotation owner can cleanly re-submit the quotation for approval, generating a fresh, untampered workflow.

---

## 6. HIGH-06: Safe Escalation & ORG_ADMIN Role Guardrails

### 6.1 Role Authority Separation

- `ORG_ADMIN` is an administrative tenant governance role (manages users, integrations, and policies).
- **Holding `ORG_ADMIN` does NOT confer commercial approval signatory authority.**
- An `ORG_ADMIN` **cannot** approve quotations unless they are explicitly assigned an operational commercial role (e.g. `SALES_MANAGER`, `FINANCE_CONTROLLER`, `MANAGING_DIRECTOR`).

### 6.2 Approver Deficiency Escalation Protocol

If an assigned approver leaves the organization or has their membership suspended:

1. **Designated Operational Escalation:** The workflow routes the task to the **policy-defined operational escalation role** (e.g., `COMMERCIAL_REVIEW` escalates to `MANAGING_DIRECTOR`, `TECHNICAL_REVIEW` escalates to `CHIEF_ENGINEER`).
2. **Administrative Reassignment (`approval:reassign`):**
   - An `ORG_ADMIN` may reassign an overdue or inactive task via `POST /api/v1/approvals/requests/:reqId/reassign`.
   - **Strict Target Eligibility:** The reassignment API validates that the target user holds an `ACTIVE` membership and possesses the operational role required by the stage.
   - **Segregation of Duties Enforcement:** The API strictly rejects reassigning the task to the quotation submitter (`quotation_versions.created_by`).

---

## 7. Append-Only Workflow Event Stream & Replay Semantics

### 7.1 Exhaustive Event Stream (22 State Transitions)

As specified in [`PHASE_4_SECURITY_REVIEW_3.md`](../audits/PHASE_4_SECURITY_REVIEW_3.md), every approval lifecycle transition appends an immutable event to `public.approval_workflow_events`:

1. `WORKFLOW_INITIALIZED`: Request created in `PENDING`; policy version resolved.
2. `STAGE_ACTIVATED`: Stage instance transitions to `IN_PROGRESS`.
3. `ASSIGNEE_ASSIGNED`: User or role bound to stage instance.
4. `STEP_UP_CHALLENGED`: WebAuthn intent challenge issued for high-value quote.
5. `STEP_UP_VERIFIED`: WebAuthn assertion cryptographically validated.
6. `STEP_UP_EXPIRED`: WebAuthn challenge expired without verification.
7. `DECISION_SUBMITTED`: Approver submits `APPROVED`, `REJECTED`, or `REVISION`.
8. `STAGE_COMPLETED`: Stage quorum satisfied; stage marks `COMPLETED`.
9. `QUORUM_SATISFIED`: All required stages completed successfully.
10. `WORKFLOW_REJECTED`: Any stage fast-fails; workflow marks `REJECTED`.
11. `REVISION_REQUESTED`: Approver requests revision; workflow locks version.
12. `PROOF_SIGNING_REQUESTED`: Finalizer queues signing attempt (`status = 'PREPARED'`).
13. `SIGNING_DISPATCHED`: Worker claims attempt lease and dispatches to KMS.
14. `PROOF_SIGNING_SUCCEEDED`: KMS signature received and verified locally.
15. `SIGNING_OUTCOME_UNKNOWN`: Network timeout / socket drop during KMS call.
16. `SIGNING_FAILED_TERMINAL`: Non-retryable KMS error (key disabled / access denied).
17. `SIGNING_RETRY_SCHEDULED`: Recovery worker schedules retry after lease expiration.
18. `FINALIZATION_COMMITTED`: `fn_finalize` succeeds; version updated to `APPROVED`.
19. `WORKFLOW_CANCELLED`: Admin or owner cancels pending approval request.
20. `TASK_REASSIGNED`: Admin reassigns overdue task to another eligible user.
21. `RECOVERY_CLAIMED`: Sweeper claims stalled or timed-out signing attempt.
22. `RECOVERY_RESOLVED`: Stalled workflow reconciled to `FINALIZED` or `SUPERSEDED`.

### 7.2 Event Sequencing & Replay Projection

- **Monotonic Sequence Numbers:** Every event for a given `aggregate_id` (`approval_request_id`) strictly increments `sequence_number` ($1, 2, 3\dots$).
- **Linear State Projection:** Replaying events in order of `sequence_number ASC` deterministically reconstructs the state of `ApprovalRequest`, `StageInstances`, and `Decisions` at any point in history.

---

## 8. Financial Precision, FX Normalization & Boundary Semantics

### 8.1 Alignment with Phase 3 Financial Engine (`QuotationMath`)

All approval policy condition calculations strictly inherit the Phase 3 financial contract:

- **Internal Precision:** 64-bit BigInt with scale 8 (`INTERNAL_FACTOR = 100000000n`, $10^8$).
- **Rounding Algorithm:** Banker's Rounding Half-Even (`QuotationMath.roundHalfEven`).
- **Currency Normalization:** Strictly uses `quotation_versions.exchange_rate` (frozen snapshot). Floating FX rates must never be queried during policy evaluation.
- **Minor Units:** JPY (0 decimals), USD/EUR/INR (2 decimals), KWD/BHD (3 decimals).
- **Exact Boundary Comparison Operators:**
  - Margin floor: strict inequality ($\text{GrossMargin} < \text{Threshold}$). If margin is exactly 15.0000%, condition does not trigger.
  - Discount ceiling: strict inequality ($\text{DiscountPercent} > \text{Threshold}$). If discount is exactly 10.0000%, condition does not trigger.
- **Fail-Safe on Null Margin:** If `trueGrossMarginPercent` is `NULL` (zero revenue or gift quote), any policy rule specifying a gross margin floor MUST **fail-safe by evaluating to `TRIGGERED`**.
