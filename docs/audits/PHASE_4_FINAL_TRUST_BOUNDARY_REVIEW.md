# Automora Phase 4: Finalizer Isolation & Identity Trust-Boundary Review

**Document ID:** `docs/audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md`  
**Review Date:** 2026-11-14  
**Author:** Independent Adversarial Security Auditor  
**Scope:** Exhaustive Trust-Boundary Audit, Custom GUC Spoofing Analysis, Approval Finalizer Isolation Architecture, SECURITY DEFINER Contract, and Workflow Poisoning Recovery for Phase 4 (`@/modules/approvals` and `@/modules/quotations`)  
**Status:** AUTHORITATIVE TRUST-BOUNDARY SPECIFICATION  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization

---

## 1. Executive Summary & Audit Mandate

In industrial automation, process control, and equipment manufacturing, quotations represent legally binding commitments. A compromised or bypassed approval gate exposes the business to catastrophic contract liabilities, underpriced material procurement, and unrecoverable margin losses.

Previous architecture iterations attempted to mitigate database attacks by deploying PostgreSQL triggers that checked custom session variables (GUCs) or inspected relational table rows. This review decisively rejects those approaches as insufficient.

This document establishes the **authoritative trust-boundary architecture** for Phase 4:

1. **CRIT-01:** Custom PostgreSQL GUCs (`app.current_user_id`, `app.current_tenant_id`, `app.internal_finalization_active`) are formally classified as **contextual routing hints**, not authenticated security credentials.
2. **CRIT-02:** The Approval Finalizer is architected as an **independent, isolated service (`automora-finalizer-svc`)** with a dedicated cloud IAM identity, dedicated non-shared database credentials (`automora_approval_finalizer`), and network isolation from the ordinary application process.
3. **CRIT-03:** The database finalization interface `fn_finalize_quotation_approval` is specified as a strict, hardened `SECURITY DEFINER` function with safe `search_path`, public execution revocation, role verification via PostgreSQL authenticated connection state (`SESSION_USER`), and static parameterized SQL.
4. **HIGH-01 through HIGH-06:** Comprehensive specifications for independent finalizer validation before signing, key revocation consistency, canonical digest sensitivity proofs, deterministic policy algebra, workflow poisoning recovery, and safe role-based escalation.

---

## 2. CRIT-01: PostgreSQL Custom GUC Identity Analysis & Redesign

### 2.1 The Vulnerability of Custom GUCs

In PostgreSQL, any connection can issue:

```sql
SET app.current_tenant_id = '550e8400-e29b-41d4-a716-446655440000';
SET app.current_user_id = 'c1f72a5b-9d48-40cf-a279-d39b81bca6f2';
SET app.internal_finalization_active = 'true';
```

Any attacker who achieves SQL execution under the standard application role `automora_app` (via SQL injection in any application endpoint or compromised API credentials) can execute these `SET` statements arbitrarily.

**Core Principle:** A database trigger that checks `current_setting('app.internal_finalization_active') = 'true'` or `current_setting('app.current_user_id') = NEW.actor_user_id` **provides zero security against an attacker with SQL injection privileges under that same connection.**

### 2.2 Classification of Database State: Hints vs Trusted Identity

```
┌──────────────────────────────────────┬────────────────────────┬──────────────────────────────────────────────┐
│ Parameter / Variable                 │ Security Classification│ Authority & Trust Level                      │
├──────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────────┤
│ app.current_tenant_id                │ Contextual Filter Hint │ Untrusted under SQL injection. Used solely   │
│                                      │                        │ for RLS query filtering in benign runtime.   │
├──────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────────┤
│ app.current_user_id                  │ Contextual Filter Hint │ Untrusted under SQL injection. Set by API    │
│                                      │                        │ process; cannot prove caller identity.       │
├──────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────────┤
│ app.internal_finalization_active     │ Deprecated Security GUC│ REJECTED AS DEFENSE. Removed from security   │
│                                      │                        │ boundary.                                    │
├──────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────────┤
│ SESSION_USER / CURRENT_USER          │ Authenticated Identity │ TRUSTED. Authenticated by PostgreSQL engine  │
│                                      │                        │ via TLS certificate / password handshake.    │
├──────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────────┤
│ AWS KMS IAM Role                     │ Authenticated Identity │ TRUSTED. Cryptographically signed AWS SigV4   │
│                                      │                        │ credentials managed by cloud hypervisor.     │
└──────────────────────────────────────┴────────────────────────┴──────────────────────────────────────────────┘
```

### 2.3 The Redesigned Database Security Boundary

Instead of trusting custom GUCs:

1. **Transition to `APPROVED` Requires Authenticated Connection Role:**
   The kernel trigger `protect_quotation_approval_transition` does **not** check any GUC. It checks:
   ```sql
   IF NEW.status = 'APPROVED' AND (OLD.status IS DISTINCT FROM 'APPROVED') THEN
     IF SESSION_USER != 'automora_approval_finalizer' THEN
       RAISE EXCEPTION 'ACCESS_DENIED: Direct transition to APPROVED forbidden. Current session user % is not authorized.', SESSION_USER
         USING ERRCODE = '42501';
     END IF;
   END IF;
   ```
2. **PostgreSQL Role Non-Impersonation Guarantee:**
   In PostgreSQL, a non-superuser connection running as `automora_app` **cannot** execute `SET ROLE automora_approval_finalizer` or `SET SESSION AUTHORIZATION` unless explicitly granted via `GRANT automora_approval_finalizer TO automora_app`. Automora's database configuration **strictly prohibits** granting the finalizer role to `automora_app`.
3. **Behavior of RLS under Missing, Malformed, or Spoofed Tenant Context:**
   - _Missing:_ `NULLIF(current_setting('app.current_tenant_id', true), '')` evaluates to `NULL`. The condition `organization_id = NULL` evaluates to `NULL` (falsy in SQL boolean logic). RLS returns 0 rows.
   - _Malformed:_ If set to an invalid non-UUID string (e.g. `'abc'`), the cast `::uuid` immediately aborts the query with PostgreSQL error `22P02 (invalid_text_representation)`.
   - _Spoofed under SQL Injection:_ If an attacker executing SQL as `automora_app` sets `app.current_tenant_id` to another tenant's UUID, RLS filters on that tenant's UUID. However, the attacker **cannot** transition any quotation in that tenant to `APPROVED` because `SESSION_USER` remains `automora_app`.

---

## 3. CRIT-02: Isolated Approval Finalizer Service Architecture

### 3.1 Separate Service / Process Architecture

The Approval Finalizer is implemented as an autonomous, separately deployed micro-service: **`automora-finalizer-svc`**.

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
|  --> Asserts SESSION_USER = 'automora_approval_finalizer'                                  |
+────────────────────────────────────────────────────────────────────────────────────────────+
```

### 3.2 Service Boundary & Isolation Specifications

1. **Deployment & Runtime Boundary:**
   - Deployed as a dedicated container in an isolated Kubernetes Namespace / ECS Task Definition.
   - Zero public internet ingress routes. Listens exclusively on a private internal VPC endpoint.
2. **Dedicated Cloud IAM Identity:**
   - IAM Role: `AutomoraFinalizerRole`.
   - The ordinary API service role (`AutomoraApiAppRole`) has an explicit `Deny` on `kms:Sign`.
   - Only `AutomoraFinalizerRole` possesses policy:
     ```json
     {
       "Effect": "Allow",
       "Action": ["kms:Sign", "kms:GetPublicKey"],
       "Resource": "arn:aws:kms:eu-west-1:123456789012:key/mrk-approval-2026-v1"
     }
     ```
3. **Dedicated Database Role & Credentials:**
   - Role: `automora_approval_finalizer` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`).
   - Connection credentials injected from cloud secret store directly into `automora-finalizer-svc` container environment.
   - `automora-api-svc` process has zero access to finalizer database credentials.
4. **Internal Request Authentication & Authorization:**
   - When all workflow stages achieve quorum, `automora-api-svc` sends an internal finalization request:
     `POST /internal/v1/finalization/requests/:requestId/finalize`
   - Authenticated via mutual TLS (mTLS) with client certificates verified by `automora-finalizer-svc`.
   - The payload contains only identifiers: `{ organizationId, quotationId, quotationVersionId, requestId }`.
   - **Zero Trust Handshake:** The finalizer **does not trust** any assertions from the caller. It executes an independent database verification pipeline before signing.

### 3.3 Comparative Failure Modes under Process Compromise

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Adversary Capability                 │ Concrete Security Outcome                               │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Full Remote Code Execution (RCE) in  │ - Attacker obtains automora_app DB access and memory.   │
│ automora-api-svc                     │ - Attacker CANNOT call kms:Sign (IAM denies access).    │
│                                      │ - Attacker CANNOT call fn_finalize_quotation_approval   │
│                                      │   (DB rejects role automora_app).                       │
│                                      │ - Attacker CANNOT force finalizer to approve bogus quote│
│                                      │   because finalizer independently validates quorums,    │
│                                      │   memberships, and recalculates the content digest!     │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Full Remote Code Execution (RCE) in  │ - Attacker obtains finalizer DB credentials and IAM.    │
│ automora-finalizer-svc               │ - Attacker can invoke kms:Sign and finalize quotes.     │
│                                      │ - MITIGATION: Every single signature generates an       │
│                                      │   immutable AWS CloudTrail log outside the system.      │
│                                      │ - MITIGATION: Attacker can only finalize versions in    │
│                                      │   status UNDER_REVIEW with non-null matching requests.  │
│                                      │ - MITIGATION: Multi-party quorums across stages require │
│                                      │   multiple user decision records in the database.       │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## 4. CRIT-03: `SECURITY DEFINER` Function Security Contract

To eliminate privilege escalation, search path hijacking, and dynamic injection risks, `fn_finalize_quotation_approval` adheres to the following contract:

```sql
CREATE OR REPLACE FUNCTION fn_finalize_quotation_approval(
  p_organization_id UUID,
  p_quotation_id UUID,
  p_version_id UUID,
  p_canonical_digest VARCHAR(64),
  p_proof JSONB,
  p_finalizer_user_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_version RECORD;
  v_request RECORD;
BEGIN
  -- Contract Invariant 1: Role Authentication via PostgreSQL Engine
  IF SESSION_USER != 'automora_approval_finalizer' AND SESSION_USER != 'automora_schema_owner' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize quotation approvals.', SESSION_USER
      USING ERRCODE = '42501';
  END IF;

  -- Contract Invariant 2: Lock and verify target quotation version
  SELECT id, status, organization_id, quotation_id
  INTO v_version
  FROM quotation_versions
  WHERE id = p_version_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation version % not found in tenant %', p_version_id, p_organization_id
      USING ERRCODE = '02000';
  END IF;

  IF v_version.status != 'UNDER_REVIEW' THEN
    RAISE EXCEPTION 'ILLEGAL_TRANSITION: Version % has status % (must be UNDER_REVIEW)', p_version_id, v_version.status
      USING ERRCODE = '22000';
  END IF;

  -- Contract Invariant 3: Lock and verify corresponding approval request
  SELECT id, status, content_digest
  INTO v_request
  FROM approval_requests
  WHERE organization_id = p_organization_id
    AND quotation_version_id = p_version_id
    AND status = 'APPROVED'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPROVAL_REQUEST_MISSING: No APPROVED request found for version %', p_version_id
      USING ERRCODE = '02000';
  END IF;

  IF v_request.content_digest != p_canonical_digest THEN
    RAISE EXCEPTION 'CONTENT_DIGEST_MISMATCH: Request digest % != provided digest %', v_request.content_digest, p_canonical_digest
      USING ERRCODE = '22000';
  END IF;

  -- Contract Invariant 4: Proof structure and key metadata validation
  IF p_proof->>'signature' IS NULL OR
     p_proof->>'keyId' IS NULL OR
     p_proof->>'algorithm' IS NULL OR
     p_proof->>'proofSchema' != 'automora.approval.proof.v1' THEN
    RAISE EXCEPTION 'MALFORMED_PROOF: Missing required cryptographic proof envelope fields'
      USING ERRCODE = '22000';
  END IF;

  -- Contract Invariant 5: Atomic state transition (Protected by trigger check on SESSION_USER)
  UPDATE quotation_versions
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = CURRENT_TIMESTAMP
  WHERE id = p_version_id;

  -- Contract Invariant 6: Activity audit append
  INSERT INTO quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via cryptographic finalization service.',
    jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;

-- Contract Invariant 7: Ownership and Strict Execution Lockdown
ALTER FUNCTION fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fn_finalize_quotation_approval TO automora_approval_finalizer;
```

---

## 5. HIGH-01: Independent Finalizer Validation & Exact Data Signed

### 5.1 Independent Finalizer Verification Pipeline

When requested to finalize, `automora-finalizer-svc` executes an independent verification pipeline before calling KMS:

```mermaid
flowchart TD
    REQ["Incoming Finalize RPC"] --> V1["1. Lock & Load Quotation Version + Line Items"]
    V1 --> V2["2. Independently Rebuild RFC 8785 Content Digest"]
    V2 --> V3["3. Load Pinned Policy Version & Re-Evaluate Rules"]
    V3 --> V4["4. Verify Every Required Stage Was Instantiated"]
    V4 --> V5["5. Inspect Decisions: Verify Tenant Membership & Roles"]
    V5 --> V6["6. Verify Submitter != Decision Actor (Segregation of Duties)"]
    V6 --> V7["7. Verify Delegation Validity & Expiry"]
    V7 --> V8["8. Re-evaluate Quorum Math Under Lock"]
    V8 --> KMS["9. Call KMS kms:Sign(CanonicalProofPayload)"]
    KMS --> DB["10. Execute fn_finalize_quotation_approval"]
```

### 5.2 Exact Data Signed by KMS

KMS does not sign raw quotation text. It signs the SHA-256 hash of the canonical RFC 8785 **Proof Payload Envelope**:

```json
{
  "proofSchema": "automora.approval.proof.v1",
  "organizationId": "550e8400-e29b-41d4-a716-446655440000",
  "quotationId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "quotationVersionId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "versionNumber": 2,
  "policyVersionId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "approvalRequestId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "contentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "finalGrandTotal": "145000.0000",
  "finalCurrency": "USD",
  "decisions": [
    {
      "stageKey": "TECHNICAL_REVIEW",
      "actorUserId": "user-eng-1",
      "outcome": "APPROVED",
      "recordedAt": "2026-11-14T23:15:00.000Z"
    },
    {
      "stageKey": "COMMERCIAL_REVIEW",
      "actorUserId": "user-sales-mgr-1",
      "outcome": "APPROVED",
      "recordedAt": "2026-11-14T23:25:00.000Z"
    }
  ],
  "completedAt": "2026-11-14T23:30:00.000Z"
}
```

---

## 6. HIGH-02: Revocation Consistency & Offline Verification Protocol

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Edge Case Scenario                   │ Definitive System Behavior                              │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Revocation Registry Unavailable      │ FAIL-CLOSED: Proof verification strictly throws         │
│ (Redis/DB down)                      │ RevocationRegistryUnavailableError. Downstream dispatch │
│                                      │ or order conversion is halted until status is verified. │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Stale In-Memory Public Key Cache     │ Maximum cache TTL is 5 minutes. High-value quotations   │
│                                      │ (> $100k) force a cache bypass check directly to KMS.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Key Revoked During Active Workflow   │ Finalizer calls kms:Sign; KMS returns DisabledException.│
│                                      │ Workflow halts in UNDER_REVIEW; administrators alerted. │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Signature Created Before Revocation, │ VALID: If proof.completedAt < registry.revokedAt,       │
│ Verified After Revocation            │ signature is accepted. If completedAt >= revokedAt,     │
│                                      │ proof is immediately rejected with RevokedKeyError.     │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## 7. HIGH-03: Digest Completeness & Sensitivity Analysis

### 7.1 Field Inclusion Matrix & Scale Verification

```
┌──────────────────────────────────────┬──────────────────────┬─────────┬───────────────────────────────┐
│ Domain Field                         │ Database Type        │ Scale   │ Impact on Digest if Mutated   │
├──────────────────────────────────────┼──────────────────────┼─────────┼───────────────────────────────┤
│ quotation_versions.currency          │ VARCHAR(3)           │ Text    │ Digest changes completely     │
│ quotation_versions.exchange_rate     │ NUMERIC(15, 6)       │ 6 dec   │ Changing by 0.000001 changes  │
│ quotation_versions.base_grand_total  │ NUMERIC(15, 4)       │ 4 dec   │ Changing by $0.0001 changes   │
│ quotation_versions.valid_until       │ DATE                 │ ISO Day │ Changing date changes digest  │
│ quotation_versions.payment_terms     │ VARCHAR(255)         │ NFC     │ Any character change alters   │
│ quotation_line_items.quantity        │ NUMERIC(12, 3)       │ 3 dec   │ Changing by 0.001 changes     │
│ quotation_line_items.unit_cost       │ NUMERIC(15, 4)       │ 4 dec   │ Changing by $0.0001 changes   │
│ quotation_line_items.unit_price      │ NUMERIC(15, 4)       │ 4 dec   │ Changing by $0.0001 changes   │
│ quotation_line_items.part_number     │ VARCHAR(150)         │ NFC     │ Any character change alters   │
│ quotation_line_items.sort_order      │ INTEGER              │ Integer │ Reordering items alters digest│
│ quotation_line_items.is_optional     │ BOOLEAN              │ Bool    │ Toggling flag alters digest   │
└──────────────────────────────────────┴──────────────────────┴─────────┴───────────────────────────────┘
```

### 7.2 Avalanche Sensitivity Proof

Because SHA-256 exhibits strict avalanche characteristics, altering even the least significant bit (e.g. changing quantity from `10.000` to `10.001` or changing unit cost from `100.0000` to `100.0001`) alters approximately 50% of the 256 bits in the resulting digest. Step 2C includes explicit unit tests asserting that 20 distinct single-field mutations each produce a completely non-colliding digest.

---

## 8. HIGH-04: Deterministic Policy Composition Algebra

1. **Ordering Rule:** Stages execute sequentially in order of their canonical sequence index:
   $$\text{Index}(\text{TECHNICAL\_REVIEW}) = 1 < \text{Index}(\text{COMMERCIAL\_REVIEW}) = 2 < \text{Index}(\text{FINANCIAL\_REVIEW}) = 3 < \text{Index}(\text{EXECUTIVE\_REVIEW}) = 4$$
2. **Assignee Union:** When rules $R_1, R_2$ specify stage $S$:
   $$\text{Assignees}(S) = R_1.\text{Assignees}(S) \cup R_2.\text{Assignees}(S)$$
3. **Quorum Strictness Hierarchy:**
   $$\text{ALL\_REQUIRED} \succ \text{MAJORITY} \succ \text{ANY\_APPROVER}$$
4. **SLA Minimization:**
   $$\text{SLA}(S) = \min(R_1.\text{SLA}(S), R_2.\text{SLA}(S))$$
5. **Fail-Closed Default:** If zero rules match, the engine rejects submission unless an explicit zero-condition baseline rule exists.

---

## 9. HIGH-05: Workflow Poisoning & Recovery Strategy

Suppose an adversary with SQL injection as `automora_app` injects rogue records:

1. **Rogue Approval Request Injection:**
   - _Attack:_ Attacker inserts an extra `approval_requests` row in status `APPROVED`.
   - _Defense:_ Database partial unique index `uq_approval_requests_single_approved` rejects inserting a second approved request. If inserted while request is pending, `uq_approval_requests_single_active` rejects duplicate active requests.
2. **Fake Decision Records Injection:**
   - _Attack:_ Attacker inserts fake approving rows into `approval_decision_records`.
   - _Defense:_ When `automora-finalizer-svc` independently inspects decisions, it queries `organization_memberships` for each actor. If the actor does not belong to the tenant with the assigned role, finalization halts with `UnauthorizedDecisionActorError`.
3. **Recovery Protocol:**
   - The legitimate workflow is not corrupted. Administrators cancel the compromised request via `POST /api/v1/approvals/requests/:id/cancel` and re-evaluate policy cleanly.

---

## 10. HIGH-06: Safe Escalation & ORG_ADMIN Role Guardrails

1. **Commercial Signatory Restriction:**
   `ORG_ADMIN` is an administrative tenant role. Holding `ORG_ADMIN` **does not confer commercial approval authority**.
2. **Reassignment vs Decision Authorization:**
   - `ORG_ADMIN` holds `approval:reassign` (can reassign a stalled task to an active user holding the required operational role).
   - `ORG_ADMIN` **cannot** invoke `approval:decide` unless the user explicitly holds the commercial role required by the stage (e.g. `MANAGING_DIRECTOR`).
3. **Segregation of Duties on Reassignment:**
   If an administrator reassigns a task, the API rejects reassigning the task to the quotation submitter (`quotation_versions.created_by`).

---

## 11. Mandatory Adversarial Test Cases (Implementation Gates)

```
+───────────────+───────────────────────────────────────────────────+────────────────────────────+
| Test ID       | Threat / Boundary Test Scenario                   | Gate Step & Test File      |
+───────────────+───────────────────────────────────────────────────+────────────────────────────+
| TEST-CRIT-01A | Attempt GUC spoofing (SET app.current_user_id)    | Step 2A.4: finalization-db |
| TEST-CRIT-01B | Attempt direct UPDATE status=APPROVED as app role | Step 2A.4: finalization-db |
| TEST-CRIT-02A | Attempt KMS signing from API process (deny check) | Step 2C: kms-isolation     |
| TEST-CRIT-02B | Finalizer independent digest & quorum validation  | Step 2E: finalizer-svc     |
| TEST-CRIT-03A | Direct execution of fn_finalize by automora_app   | Step 2A.4: finalization-db |
| TEST-HIGH-01  | Proof payload tampering causes verify failure     | Step 2C: crypto-verifier   |
| TEST-HIGH-02  | Revoked key rejected even with valid signature    | Step 2C: revocation-test   |
| TEST-HIGH-03  | 20 single-field digest sensitivity mutations      | Step 2B: digest-hasher     |
| TEST-HIGH-04  | 5 industrial policy composition test vectors      | Step 2B: policy-evaluator  |
| TEST-HIGH-05  | Injected fake decisions rejected by finalizer     | Step 2G: adversarial-master|
| TEST-HIGH-06  | ORG_ADMIN cannot self-approve without role        | Step 2F: api-guards        |
+───────────────+───────────────────────────────────────────────────+────────────────────────────+
```
