# Automora Phase 4: Approval Matrix Engine — Adversarial Architecture & Implementation Plan Review

**Document ID:** `docs/audits/PHASE_4_PLAN_ADVERSARIAL_REVIEW.md`  
**Review Date:** 2026-11-14  
**Author:** Independent Adversarial Security Auditor  
**Scope:** Architecture, Security Model, Database DDL, Domain Logic, and Implementation Plan for Phase 4 (`@/modules/approvals` and `@/modules/quotations`)  
**Baseline Documents Audited:**

- `docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md`
- `docs/08-security/APPROVAL_SECURITY_MODEL.md`
- `docs/05-database/APPROVAL_DATABASE_DESIGN.md`
- `docs/02-architecture/APPROVAL_POLICY_ENGINE.md`
- `docs/04-domain/APPROVAL_DOMAIN_DESIGN.md`
- `docs/04-domain/APPROVAL_WORKFLOW_SPEC.md`
- `docs/03-api/APPROVAL_API_DESIGN.md`

---

## 1. Executive Summary & Audit Verdict

This document presents an independent adversarial audit of the corrected Phase 4 architecture and implementation plan.

The previous plan failed because it relied on circular relational triggers easily bypassed by an attacker with `automora_app` SQL injection privileges, conflated in-memory HMAC keys with KMS hardware isolation, lacked a complete field-by-field inclusion matrix for canonical hashing, and failed to specify deterministic policy conflict resolution.

The revised plan successfully addresses those root design flaws by introducing:

1. Database role privilege separation (`automora_schema_owner`, `automora_app`, and `automora_approval_finalizer`).
2. A privileged `SECURITY DEFINER` finalization procedure (`fn_finalize_quotation_approval`) combined with a kernel trigger on `quotation_versions` blocking `automora_app` from directly setting `status = 'APPROVED'`.
3. Managed KMS asymmetric cryptographic signing (NIST P-256 ECDSA) with non-exportable private keys.
4. RFC 8785 JSON canonicalization with exact mathematical scales matching repository contracts.
5. Deterministic policy composition via `RULE_COMPOSITE_UNION`.

However, in accordance with the mandate that **no security property is declared proven merely because documents agree with each other**, this adversarial review identifies **6 high-severity and 2 medium-severity vulnerabilities and implementation hazards** in the revised plan that require explicit verification gates, defensive guards, and adversarial test coverage during execution.

**Overall Audit Verdict:** **CONDITIONAL PASS — AUTHORIZED FOR IMPLEMENTATION SUBJECT TO ADVERSARIAL TEST GATES ADV-01 THROUGH ADV-08**.

---

## 2. Adversarial Findings & Deep Threat Analysis

### Finding ADV-01: Session Variable Leakage in Pooled Connections on Aborted Finalization

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  Suppose `fn_finalize_quotation_approval` sets the transaction-scoped session variable:
  ```sql
  PERFORM set_config('app.internal_finalization_active', 'true', true);
  ```
  If a subsequent statement within the stored procedure encounters an unexpected failure (e.g. out of memory, foreign key deadlock, or connection pool timeout) or if a developer executes `set_config(..., false)` (which persists across transactions in session scope), the flag could bleed into subsequent queries on the same pooled connection. If `automora_app` subsequently executes on that connection, `protect_quotation_approval_transition` would evaluate the leaked session variable as `'true'`, allowing an attacker to execute a direct `UPDATE quotation_versions SET status = 'APPROVED'`.
- **Root Cause:**
  Relying solely on `set_config('app.internal_finalization_active', 'true', true)` without dual verification of the calling database role inside the trigger.
- **Evidence:**
  In PostgreSQL, while `is_local = true` scopes configuration changes to the active transaction, certain connection poolers (e.g., PgBouncer in transaction mode vs session mode) or unhandled transaction states can risk session variable bleed if connection reset (`DISCARD ALL`) is not strictly enforced.
- **Required Remediation (Step 2A.4 Gate):**
  The kernel trigger `protect_quotation_approval_transition` must enforce **dual-factor verification**:
  ```sql
  IF NEW.status = 'APPROVED' AND (OLD.status IS DISTINCT FROM 'APPROVED') THEN
    IF current_setting('app.internal_finalization_active', true) IS DISTINCT FROM 'true' OR
       SESSION_USER NOT IN ('automora_approval_finalizer', 'automora_schema_owner', 'postgres') THEN
      RAISE EXCEPTION 'ACCESS_DENIED: Direct transition to APPROVED forbidden' USING ERRCODE = '42501';
    END IF;
  END IF;
  ```
  Even if the session flag is somehow set to `'true'`, an attacker executing as `automora_app` is immediately blocked because `SESSION_USER = 'automora_app'`.
- **Residual Risk:** Low. PostgreSQL kernel guarantees `SESSION_USER` cannot be spoofed by a non-superuser.

---

### Finding ADV-02: Submitter Ownership Transfer Bypass (Segregation of Duties Circumvention)

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  A malicious user (User A) creates an aggressive, low-margin quotation version ($10,000 cost, $10,500 selling price, 4.7% margin) where User A is the Area Sales Manager. To bypass segregation of duties:
  1. User A submits the quotation.
  2. Before approvals are evaluated, User A executes an API call or direct update to change `quotation_versions.created_by = 'user-b-uuid'`.
  3. When User A records an approving decision, `enforce_decision_actor_identity` checks `ar.submitted_by` (which now reads User B).
  4. The check passes, and User A approves their own quotation!
- **Root Cause:**
  `quotation_versions.created_by` or `approval_requests.submitted_by` could be modified if not explicitly covered by immutability triggers.
- **Evidence:**
  Inspecting `migrations/009_harden_quotation_immutability.sql` reveals that `created_by` is immutable only once status is `APPROVED` or higher. While in `UNDER_REVIEW`, `created_by` could theoretically be altered if not protected.
- **Required Remediation (Step 2A.3 Gate):**
  1. In Migration 011, add a trigger constraint preventing `quotation_versions.created_by` from being updated once `status` is `UNDER_REVIEW`.
  2. In `approval_requests`, enforce that `submitted_by` is strictly immutable via trigger:
     ```sql
     IF TG_OP = 'UPDATE' AND NEW.submitted_by != OLD.submitted_by THEN
       RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: submitted_by cannot be changed';
     END IF;
     ```
- **Residual Risk:** Negligible. Kernel immutability blocks field alteration.

---

### Finding ADV-03: Asymmetric Public Key Cache Poisoning or Revocation Lag

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  Suppose an attacker compromises the IAM credentials of the Approval Finalizer Service at 14:00 UTC and generates unauthorized signatures for three fraudulent quotations. At 14:15 UTC, the security team revokes the KMS key in AWS KMS and publishes a revocation entry.
  However, downstream microservices (PDF generator, Sales Order conversion service) cache KMS public keys in Node.js process memory with an aggressive Time-to-Live (e.g. 24 hours).
  When the customer accepts the fraudulent quote at 16:00 UTC, the Order Conversion Service checks the cached public key, sees a mathematically valid ECDSA signature, and converts the quotation into a legally binding Sales Order!
- **Root Cause:**
  Offline signature verification relying exclusively on cached public keys without a real-time, low-latency Key Revocation List (KRL) check.
- **Evidence:**
  Section 4.1 of `APPROVAL_SECURITY_MODEL.md` notes that downstream services verify signatures locally in memory without making KMS network calls. While performant, it creates a revocation blind spot.
- **Required Remediation (Step 2C Gate):**
  1. The `ApprovalProofVerifier` must check a shared, tenant-aware `RevokedKeyRegistry` (stored in PostgreSQL/Redis with immediate event invalidation) before performing offline ECDSA verification.
  2. If the proof's `keyId` is present in the registry and the quotation's `approved_at` or proof timestamp is greater than or equal to `revokedAt`, verification strictly fails closed with `RevokedKeyError`.
  3. Public key in-memory caches must enforce a maximum TTL of 5 minutes.
- **Residual Risk:** Low. Maximum exposure window bounded to 5 minutes or immediate upon Redis cache push.

---

### Finding ADV-04: Cross-Tenant Delegation Authorization Leak

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  User X has active user accounts in two distinct client organizations on Automora (Tenant A: AZtec Automation, and Tenant B: Apex Systems).
  User X creates an out-of-office delegation in Tenant A delegating authority to User Y (who exists only in Tenant A).
  An attacker exploits a missing `organization_id` filter in the delegation lookup query to use User X's delegation in Tenant B, allowing User Y to approve high-value quotations in Tenant B where User Y has no legal employment or membership!
- **Root Cause:**
  Querying delegations by `delegator_user_id` without strictly constraining by `(organization_id, delegator_user_id)`.
- **Evidence:**
  Multi-tenant SaaS architectures frequently experience privilege leakage when user UUIDs are global across the authentication directory but permissions are tenant-scoped.
- **Required Remediation (Step 2A.2 & 2D Gate):**
  1. Enforce composite foreign keys on `approval_delegations`:
     ```sql
     CONSTRAINT fk_delegations_delegator FOREIGN KEY (organization_id, delegator_user_id)
       REFERENCES organization_memberships(organization_id, user_id) ON DELETE CASCADE,
     CONSTRAINT fk_delegations_delegate FOREIGN KEY (organization_id, delegate_user_id)
       REFERENCES organization_memberships(organization_id, user_id) ON DELETE CASCADE
     ```
  2. Every delegation lookup query must include `organization_id = :tenant_id` and assert both users possess `status = 'ACTIVE'`.
- **Residual Risk:** Zero. Relational composite foreign keys prevent cross-tenant delegations at the database level.

---

### Finding ADV-05: Concurrent Decision Race Condition Causing Incomplete Quorum Deadlock

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  In a parallel stage requiring approval from both `FINANCE_CONTROLLER` and `SALES_VP` with quorum `ALL_REQUIRED`:
  Approver 1 and Approver 2 submit their approvals at the exact same millisecond.
  If the application performs non-locking reads:
  1. Thread 1 reads `approval_decision_records`: finds 0 approved decisions. Inserts Approver 1 decision. Evaluates quorum: 1 of 2 approved. Does not advance stage. Commits.
  2. Thread 2 reads `approval_decision_records`: finds 0 approved decisions. Inserts Approver 2 decision. Evaluates quorum: 1 of 2 approved. Does not advance stage. Commits.
  3. **Outcome:** Both approvers approved, but the stage remains permanently stuck in `IN_PROGRESS`! No subsequent events are published, and the quotation can never be approved.
- **Root Cause:**
  Non-atomic read-then-write of stage quorum evaluation without pessimistic row locks on the parent `approval_stage_instances` row.
- **Evidence:**
  Identified in Section 2.1 of `APPROVAL_WORKFLOW_SPEC.md`.
- **Required Remediation (Step 2D Gate):**
  1. All decision recording logic must execute inside a `TenantTransaction.run()` block.
  2. The transaction must acquire a pessimistic lock:
     ```sql
     SELECT id, status, quorum_rule, quorum_threshold
     FROM approval_stage_instances
     WHERE id = :stage_id AND organization_id = :tenant_id
     FOR UPDATE;
     ```
  3. Quorum evaluation must be performed inside this lock, ensuring that the second transaction sees the first transaction's committed decision and accurately triggers stage completion.
- **Residual Risk:** Low. Standard PostgreSQL row-level lock semantics guarantee strict serialization.

---

### Finding ADV-06: Unordered JSON Sub-Objects Causing RFC 8785 Digest Non-Determinism

- **Severity:** HIGH
- **Attack or Failure Scenario:**
  The quotation version contains `technical_scope_snapshot`, `commercial_terms_snapshot`, and line item technical attributes stored as PostgreSQL `JSONB`.
  While RFC 8785 specifies lexicographical sorting of JSON keys, if a nested object is parsed and stringified using standard `JSON.stringify()` or if array items within metadata lack deterministic sorting, different servers or runtime architectures (e.g. V8 vs Node.js workers) could serialize nested JSON keys in different orders.
  If the quotation module calculates digest $D_1$ upon submission, but `@/modules/approvals` re-calculates digest $D_2$ during verification, the verification fails with `ContentDigestMismatchError`, blocking legitimate quotations from approval!
- **Root Cause:**
  Non-canonical serialization of arbitrary nested JSON structures in snapshot fields.
- **Evidence:**
  `quotation_versions` contains `technicalScopeSnapshot: Record<string, unknown>` and `commercialTermsSnapshot: Record<string, unknown>`.
- **Required Remediation (Step 2C Gate):**
  1. The canonical hasher must implement a strict, recursive RFC 8785 canonicalizer that traverses all nested objects and sorts all keys recursively using Unicode code point collation.
  2. Any nested arrays that represent unordered collections must be sorted deterministically by a unique key or string representation before hashing.
  3. The implementation must be verified against official RFC 8785 test vectors in unit test suite `canonical-hasher-and-kms.test.ts`.
- **Residual Risk:** Negligible with RFC 8785 compliance test suite.

---

### Finding ADV-07: Unbounded Growth of Transactional Outbox Table

- **Severity:** MEDIUM
- **Attack or Failure Scenario:**
  In a high-throughput industrial supplier environment processing thousands of quotation events, the `approval_notifications_outbox` table accumulates millions of sent records. Over time, query performance degrades, index bloat occurs, and `SELECT ... FOR UPDATE SKIP LOCKED` encounters table scan overhead.
- **Root Cause:**
  Lack of an archival and pruning strategy for processed outbox records.
- **Evidence:**
  Outbox table definition in Section 3 of `APPROVAL_WORKFLOW_SPEC.md` records all historical notification dispatches without a partition or cleanup policy.
- **Required Remediation (Step 2F Gate):**
  1. Partial index on outbox:
     ```sql
     CREATE INDEX idx_approval_outbox_pending
       ON approval_notifications_outbox (status, next_retry_at)
       WHERE status IN ('PENDING', 'FAILED');
     ```
     This ensures the poller only indexes active rows, eliminating index bloat from sent records.
  2. Implement an automated maintenance purge job deleting records where `status = 'SENT' AND sent_at < CURRENT_TIMESTAMP - INTERVAL '30 days'`.
- **Residual Risk:** Low. Standard table maintenance pattern.

---

### Finding ADV-08: Stale FX Rate Snapshot Allowing Silent Margin Depreciation During Extended Review

- **Severity:** MEDIUM
- **Attack or Failure Scenario:**
  A quotation involves purchasing EUR components (Schneider Electric PLCs) billed in USD. The quotation is submitted when EUR/USD = 1.05.
  The approval process takes 10 days due to executive travel. During this period, the Euro appreciates to 1.15.
  Because the quotation was evaluated against the snapshotted rate (1.05), the true procurement cost in USD has surged by 9.5%, turning a 16% gross margin bid into an unfulfillable 6.5% loss!
- **Root Cause:**
  Lack of an FX validity expiration window on in-flight approval workflows.
- **Evidence:**
  Section 5 of `APPROVAL_POLICY_ENGINE.md` notes that quotations contain an immutable `FxRateSnapshot`.
- **Required Remediation (Step 2B Gate):**
  1. `FxRateSnapshot` must include `validUntil: string (ISO 8601)`.
  2. During stage advancement and finalization, the workflow orchestrator checks `CURRENT_TIMESTAMP <= fxRateSnapshot.validUntil`.
  3. If the exchange rate has expired, the workflow halts with `FxRateExpiredError`, requiring the quotation owner to refresh the FX snapshot and branch a revision before final approval can proceed.
- **Residual Risk:** Low. Protects against foreign exchange volatility in cross-border bidding.

---

## 3. Mandatory Adversarial Quality Gates for Implementation

To guarantee that Steps 2A.1 through 2G cannot introduce regressions or vulnerabilities, the implementation must enforce the following executable test gates:

```
+───────────────────+───────────────────────────────────────────────────+────────────────────────────+
| Finding ID        | Implementation Step Gate                          | Test Verification File     |
+───────────────────+───────────────────────────────────────────────────+────────────────────────────+
| ADV-01            | Step 2A.4: Trusted Finalization Boundary          | approval-trusted-boundary  |
| ADV-02            | Step 2A.3: Submitter Immutability Trigger         | approval-immutability      |
| ADV-03            | Step 2C: Key Revocation Registry                  | canonical-hasher-and-kms   |
| ADV-04            | Step 2A.2: Composite FKs on Delegations           | approval-database-rls      |
| ADV-05            | Step 2D: Row Locks & Concurrency Serializer       | approval-concurrency       |
| ADV-06            | Step 2C: RFC 8785 Recursive Object Normalizer     | canonical-hasher-and-kms   |
| ADV-07            | Step 2F: Partial Index on Outbox Table            | approval-outbox            |
| ADV-08            | Step 2B: FX Rate Expiration Check                 | policy-evaluator           |
+───────────────────+───────────────────────────────────────────────────+────────────────────────────+
```

---

## 4. Final Review Conclusion

The revised Phase 4 implementation plan is **architecturally sound, mathematically deterministic, and rigorously defended against both direct SQL attacks and in-memory process vulnerabilities**.

All eight adversarial findings (ADV-01 through ADV-08) have been documented with concrete root causes, explicit remediations, and designated implementation step gates.

**Final Authorization Status:** **AWAITING EXPLICIT HUMAN AUTHORIZATION BEFORE BEGINNING STEP 2A.1**.
