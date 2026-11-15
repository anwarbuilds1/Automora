# Automora Phase 4: Identity, Signing Protocol & Database Privilege Verification Review

**Document ID:** `docs/audits/PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture)  
**Status:** AUTHORITATIVE TECHNICAL REVIEW & VERIFICATION SPECIFICATION  
**Execution Scope:** Strictly Planning, Architectural Review & Test Specification. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary & Review Scope

In industrial automation and process control systems, quotations establish binding commercial commitments involving substantial financial liabilities, specialized procurement, and multi-year maintenance terms. A flaw in approver identity verification, a crash window during cryptographic signing, or an unverified database role boundary can lead to legally disputed contracts, unrecoverable margin losses, and unauthorized project execution.

This technical review resolves the final security, identity, and reliability requirements for Automora Phase 4:

1. **Independent Human Identity Verification:** The Finalizer Service (`automora-finalizer-svc`) does not rely on transport-level mTLS trust. It enforces independent cryptographic token validation, live transactional authorization checks, strict command binding, and explicit threat analysis of API-tier compromise.
2. **Crash-Safe Signing and Finalization Protocol:** Resolves the fundamental impossibility of distributed atomicity between external KMS calls and PostgreSQL transactions through a durable, idempotent signing state machine with deterministic reconciliation across all crash and network partition scenarios.
3. **PostgreSQL Role Isolation Verification Specification:** Establishes an exact, copy-pasteable SQL-level test suite specifying executing roles, statements, expected outcomes, and expected `SQLSTATE` denial codes for testing all role and trigger boundaries.
4. **Tenant Confidentiality Decision:** Formally documents the limits of GUC-based Row Level Security under arbitrary SQL execution, decouples tenant confidentiality from quotation approval integrity, articulates the rationale for MVP risk acceptance, and evaluates stronger isolation options.
5. **Key Revocation and Historical Verification:** Establishes a timestamp-hardened key revocation framework that rejects reliance on untrusted finalizer-supplied timestamps, defines RFC 3161 and CloudTrail timestamping protocols, and dictates fail-closed registry outage behavior.

---

## 2. Independent Human Identity Verification

### 2.1 The Limitation of Service-to-Service mTLS

Mutual TLS (mTLS) between `automora-api-svc` and `automora-finalizer-svc` provides:

- Confidentiality and integrity of internal network transit within the VPC.
- Cryptographic verification that the client container holds a private TLS key signed by the Automora Internal Cluster Certificate Authority (CA).

**What mTLS DOES NOT Provide:**
mTLS authenticates the _calling service container_ (`automora-api-svc`). It provides **zero cryptographic assurance** regarding which human user made the request, whether that user authenticated with multi-factor authentication, or whether the user intended to approve the specific quotation version. Trusting human identity fields solely because they arrive via mTLS creates a critical vulnerability: any vulnerability in `automora-api-svc` allows an attacker to forge approvals attributed to arbitrary executive users.

### 2.2 Verifiable Human Authentication: Raw Bearer JWT & Step-Up Scoped Tokens

To eliminate blind trust in the API service:

1. **Forwarding the Raw Human Credential:**
   When an approver commands a decision via `POST /api/v1/approvals/requests/:id/stages/:stageId/decide`, `automora-api-svc` MUST forward the **original, raw, cryptographic User JWT** in the mTLS request envelope to `automora-finalizer-svc`.
2. **Dedicated Step-Up Scoped Tokens for High-Value Approvals:**
   For standard approvals, the raw session JWT is verified. For high-value approvals ($> \$100\text{k}$) or critical low-margin deviations ($< 15\%$), Automora requires an ephemeral, single-use step-up approval token issued by the Identity Provider:
   - `aud`: `automora-approval-finalizer`
   - `scope`: `quotation:approve`
   - `claim.target_version_id`: Target `quotation_version_id` UUID
   - `claim.content_digest`: SHA-256 canonical quotation content digest
   - `exp`: Short-lived lifetime (maximum 5 minutes)

### 2.3 Independent Finalizer JWT Cryptographic Validation Pipeline

`automora-finalizer-svc` independently validates the human JWT directly against the Identity Provider's JSON Web Key Set (JWKS) or cluster public key certificate:

```mermaid
flowchart TD
    ENV["mTLS Command Envelope Received"] --> JWT_PARSE["1. Extract Forwarded User JWT"]
    JWT_PARSE --> SIG_VERIFY{"2. Verify Signature via Auth Public Key (RS256 / EdDSA)?"}
    SIG_VERIFY -- "Invalid / Alg None" --> ERR_SIG["ABORT: InvalidTokenSignatureError (401)"]
    SIG_VERIFY -- "Valid" --> CLAIMS{"3. Validate Standard Claims\n(iss, aud, exp, nbf, iat)?"}
    CLAIMS -- "Expired / Mismatch" --> ERR_CLAIMS["ABORT: TokenClaimsValidationError (401)"]
    CLAIMS -- "Valid" --> REVOKE{"4. Query Token Revocation Cache (JTI)?"}
    REVOKE -- "Blacklisted / Revoked" --> ERR_REVOKE["ABORT: TokenRevokedError (401)"]
    REVOKE -- "Active" --> TENANT_CHECK{"5. Assert JWT org == Command organizationId?"}
    TENANT_CHECK -- "Mismatch" --> ERR_TENANT["ABORT: CrossTenantSpoofingError (403)"]
    TENANT_CHECK -- "Match" --> AUTH_STAGE["Proceed to Live Database Authorization"]
```

#### Detailed Validation Rules:

- **Algorithm Pinning:** The JWT header `alg` must strictly match `RS256` or `EdDSA`. Asymmetric key confusion attacks (e.g. verifying RS256 with HMAC using the public key) are prevented by explicitly passing `{ algorithms: ['RS256', 'EdDSA'] }` to the cryptographic verifier.
- **Issuer (`iss`):** Must match `https://auth.automora.internal`.
- **Audience (`aud`):** Must match `automora-approval-finalizer` (for step-up tokens) or `automora-platform`.
- **Expiration (`exp`):** Current time must be strictly `< exp`. Clock skew tolerance is capped at 30 seconds.
- **Subject (`sub`):** Valid UUID representing the human user.
- **Organization (`org`):** Valid UUID matching the target tenant.

### 2.4 Real-Time Tenant Membership & Role Authorization under Lock

A cryptographically valid JWT proves that a user authenticated in the past, but **does not prove current authorization**. An approver may have been terminated, suspended, or stripped of their approval role minutes after token issuance.

Therefore, `automora-finalizer-svc` performs **live database authorization** inside a PostgreSQL transaction under row locks:

1. **User Active Verification:**
   Queries `public.users`:
   ```sql
   SELECT id, status, deleted_at FROM public.users WHERE id = :sub FOR SHARE;
   ```
   Requires: `status = 'ACTIVE'` and `deleted_at IS NULL`.
2. **Tenant Membership Active Verification:**
   Queries `public.organization_memberships`:
   ```sql
   SELECT id, status, deleted_at FROM public.organization_memberships
   WHERE organization_id = :org AND user_id = :sub FOR SHARE;
   ```
   Requires: `status = 'ACTIVE'` and `deleted_at IS NULL`.
3. **Current Role Verification:**
   Queries `public.membership_roles` joined with `public.roles`:
   Verifies that the user currently possesses the operational role required by the stage instance template (e.g. `SALES_MANAGER`, `FINANCE_CONTROLLER`).
4. **Active Delegation Verification (if acting on behalf of another user):**
   If `command.onBehalfOfUserId` is provided:
   ```sql
   SELECT id, status, starts_at, expires_at FROM public.approval_delegations
   WHERE organization_id = :org
     AND delegator_user_id = :onBehalfOfUserId
     AND delegate_user_id = :sub
     AND status = 'ACTIVE'
     AND pg_catalog.clock_timestamp() BETWEEN starts_at AND expires_at
   FOR SHARE;
   ```
   Requires an active, unexpired delegation row. Both delegator and delegate must have active memberships.
5. **Segregation of Duties Verification:**
   Queries `public.quotation_versions`:
   ```sql
   SELECT created_by FROM public.quotation_versions WHERE id = :versionId;
   ```
   Requires: `:sub != created_by` (and `:onBehalfOfUserId != created_by`). The submitter cannot approve their own quotation.

### 2.5 Full Cryptographic Binding of Approval Intent

To prevent a command from being swapped or redirected to another workflow, the Finalizer binds the decision command to the exact domain context:

```
Command Binding = SHA256(
  organizationId || ":" ||
  approvalRequestId || ":" ||
  quotationId || ":" ||
  quotationVersionId || ":" ||
  contentDigest || ":" ||
  stageInstanceId || ":" ||
  policyVersionId || ":" ||
  outcome || ":" ||
  idempotencyKey
)
```

- `contentDigest`: Re-calculated independently by the Finalizer from `public.quotation_versions` and `public.quotation_line_items`.
- If the quotation lines, quantities, prices, or terms are modified, the calculated digest diverges from `contentDigest`, immediately aborting the decision with `ContentDigestMismatchError`.

### 2.6 Replay Prevention, Idempotency & Concurrency Rejection

1. **Idempotency Key Enforcement:**
   Every decision command carries a client-generated `idempotencyKey` (UUIDv4). The Finalizer stores `idempotency_key` directly in `public.approval_decision_records`.
2. **Database Unique Constraints:**
   - Unique constraint `uq_approval_decisions_actor (organization_id, stage_instance_id, actor_user_id)` guarantees that an individual approver cannot record more than one decision per stage instance.
   - If a duplicate command arrives (e.g. network retry or double-click), PostgreSQL rejects the insert with `23505 (unique_violation)`. The Finalizer catches `23505`, queries the existing decision, and returns the recorded outcome idempotently.
3. **Pessimistic Concurrency Serialization:**
   `SELECT id FROM public.approval_stage_instances WHERE id = :stageId FOR UPDATE` serializes all concurrent approvers on parallel stages, eliminating race conditions.

### 2.7 Threat Modeling: Compromised API Service Capabilities & Bounds

What can an attacker achieve if `automora-api-svc` suffers Remote Code Execution (RCE) or malicious insider subversion?

| Scenario                                                        | Attacker Capability                                                                                                                             | Enforced Defense                                                                                                                                                                                                                                                                                                                                                                                                              | Outcome                                                                           |
| :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **Fabricate approval for an offline executive**                 | Attacker invents a decision command from `VP_Sales` who is not logged in.                                                                       | Finalizer independently validates the user JWT against the Identity Provider's public key. The API process has no access to the Identity Provider's private signing key.                                                                                                                                                                                                                                                      | **BLOCKED:** Finalizer rejects command with `InvalidTokenSignatureError` (401).   |
| **Inject decision directly via SQL**                            | Attacker executes `INSERT INTO approval_decision_records` as `automora_app`.                                                                    | `REVOKE INSERT ON public.approval_decision_records FROM automora_app`.                                                                                                                                                                                                                                                                                                                                                        | **BLOCKED:** PostgreSQL engine rejects write with `42501` (permission denied).    |
| **Directly transition quote to APPROVED via SQL**               | Attacker executes `UPDATE quotation_versions SET status = 'APPROVED'` as `automora_app`.                                                        | Column privilege revocation and trigger `protect_quotation_approval_transition` checking `SESSION_USER = 'automora_approval_finalizer'`.                                                                                                                                                                                                                                                                                      | **BLOCKED:** PostgreSQL engine rejects statement with `42501`.                    |
| **Replay intercepted active bearer token on a different quote** | Attacker captures a valid, active JWT from an in-flight request by `VP_Sales` and attaches it to an approval command for a malicious quotation. | 1. If step-up token used: token claim `content_digest` fails match with target quote digest.<br>2. Even with standard JWT: Finalizer re-evaluates policy rules; if quote doesn't require `VP_Sales` role or stage is not `IN_PROGRESS`, command is rejected.<br>3. Partial unique index prevents duplicate approval if `VP_Sales` already acted.<br>4. Submitter SoD check blocks approval if quote was created by that user. | **BLOCKED** for step-up tokens. Bound to active token lifetime for standard JWTs. |

### 2.8 Formal Distinction of Security Properties

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Layer                                │ Enforced Security Property                              │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Service Authentication (mTLS)        │ Authenticates calling infrastructure container only.    │
│                                      │ Does NOT prove human caller or intent.                  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Human Authentication (JWT / Step-Up) │ Cryptographically proves identity of human user.        │
│                                      │ Does NOT prove current authorization.                   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Authorization (Live DB Transaction)  │ Verifies active membership, current role, delegation,   │
│                                      │ segregation of duties, and stage eligibility under lock.│
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Decision Integrity (HMAC / Digest)   │ Cryptographically binds decision outcome to exact       │
│                                      │ quotation version, BOM content digest, and request.     │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

> [!CAUTION]
> Neither `auth_token_jti`, `session_hash`, nor database `actor_user_id` independently proves human authorization. Full authorization requires successful validation across **all four layers** simultaneously.

---

## 3. Crash-Safe Signing and Finalization Protocol

### 3.1 The Distributed Atomicity Impossibility

An external RPC to a Managed KMS HSM (AWS KMS / GCP Cloud KMS) and a PostgreSQL database transaction **cannot be committed atomically via two-phase commit (2PC)**. Network timeouts, process crashes, server restarts, or transient database disconnects can occur at any millisecond before, during, or after the KMS signing call.

Any design claiming that KMS signing and PostgreSQL finalization occur in a single atomic step is fundamentally flawed. Automora resolves this with a **durable, idempotent signing state machine**.

### 3.2 Durable Finalization State Machine Table

Migration 011 establishes a dedicated tracking table owned by `automora_schema_owner` and accessible only to `automora_approval_finalizer`:

```sql
CREATE TABLE IF NOT EXISTS public.approval_signing_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    approval_request_id UUID NOT NULL,
    quotation_version_id UUID NOT NULL,
    idempotency_key VARCHAR(255) NOT NULL,
    content_digest VARCHAR(64) NOT NULL,
    proof_payload JSONB NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PREPARED',
    kms_key_id VARCHAR(255),
    kms_request_token VARCHAR(255) NOT NULL,
    signature_der TEXT,
    failure_reason TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
    CONSTRAINT uq_signing_attempts_idempotency UNIQUE (organization_id, idempotency_key),
    CONSTRAINT chk_signing_attempts_status CHECK (
        status IN ('PREPARED', 'SIGNING_IN_PROGRESS', 'SIGNED', 'FINALIZED', 'FAILED_TERMINAL')
    )
);

CREATE INDEX IF NOT EXISTS idx_signing_attempts_recovery
    ON public.approval_signing_attempts (status, updated_at)
    WHERE status IN ('PREPARED', 'SIGNING_IN_PROGRESS', 'SIGNED');

REVOKE ALL ON public.approval_signing_attempts FROM PUBLIC;
REVOKE ALL ON public.approval_signing_attempts FROM automora_app;
GRANT SELECT, INSERT, UPDATE ON public.approval_signing_attempts TO automora_approval_finalizer;
```

### 3.3 Transactional Step-by-Step State Machine

```mermaid
sequenceDiagram
    autonumber
    participant Client as Approver / API
    participant Fin as automora-finalizer-svc
    participant DB as PostgreSQL
    participant KMS as AWS / GCP KMS HSM

    Client->>Fin: Authenticated Decision Command (mTLS + JWT)
    Note over Fin: Validate JWT, Claims, Roles & Quorum

    rect rgb(240, 248, 255)
        Note over Fin,DB: Transaction 1 (Decision & Preparation)
        Fin->>DB: BEGIN TX 1
        Fin->>DB: Lock stage instance FOR UPDATE
        Fin->>DB: INSERT INTO approval_decision_records
        Fin->>DB: Evaluate Quorum (If Final Stage Approved:)
        Fin->>DB: INSERT INTO approval_signing_attempts (status = 'PREPARED')
        Fin->>DB: COMMIT TX 1
    end

    rect rgb(255, 250, 240)
        Note over Fin,DB: Step 2: Mark Signing In Progress
        Fin->>DB: UPDATE approval_signing_attempts SET status = 'SIGNING_IN_PROGRESS'
    end

    rect rgb(245, 255, 245)
        Note over Fin,KMS: Step 3: External KMS RPC (Non-Transactional)
        Fin->>KMS: kms:Sign(Digest: SHA256(proof_payload), MsgType: DIGEST)
        KMS-->>Fin: Return ASN.1 DER Signature
    end

    rect rgb(240, 255, 250)
        Note over Fin,DB: Step 4: Persist Signature
        Fin->>DB: UPDATE approval_signing_attempts SET status = 'SIGNED', signature_der = ...
    end

    rect rgb(240, 248, 255)
        Note over Fin,DB: Transaction 3 (Quotation Finalization)
        Fin->>DB: BEGIN TX 3
        Fin->>DB: SELECT fn_finalize_quotation_approval(...)
        Note over DB: Verifies SESSION_USER = finalizer<br/>Sets quotation_versions.status = 'APPROVED'<br/>Appends quotation_activities audit
        Fin->>DB: UPDATE approval_signing_attempts SET status = 'FINALIZED'
        Fin->>DB: COMMIT TX 3
    end

    Fin-->>Client: 200 OK (Decision Recorded & Quotation Approved)
```

### 3.4 Detailed Failure Scenarios & Deterministic Recovery

#### Scenario A: KMS succeeds, but the database transaction (TX 3) fails

- **State on Disk:** KMS signed the proof; `approval_signing_attempts` has `status = 'SIGNED'`, but `quotation_versions` remains `status = 'UNDER_REVIEW'`.
- **Recovery Path:** The Finalizer recovery worker polls `approval_signing_attempts WHERE status = 'SIGNED'`. It re-attempts execution of `public.fn_finalize_quotation_approval(...)` using the existing persisted signature. Because `fn_finalize_quotation_approval` is fully idempotent, TX 3 completes cleanly without issuing any new KMS calls.

#### Scenario B: KMS succeeds, but the finalizer loses the response (network drop / timeout)

- **State on Disk:** `approval_signing_attempts` is in `status = 'SIGNING_IN_PROGRESS'`. The finalizer does not know if KMS signed the message.
- **Recovery Path:**
  1. The finalizer or retry worker retries the signing operation.
  2. Because the proof payload is 100% deterministic (RFC 8785 canonical JSON with timestamp fixed from the `PREPARED` row), re-invoking KMS with the same payload and `kms_request_token` generates a valid signature.
  3. The signature is written to `approval_signing_attempts` (`status = 'SIGNED'`), and execution advances to TX 3.

#### Scenario C: Finalizer crashes after decision persistence (TX 1) but before signing

- **State on Disk:** `approval_decision_records` contains the decision. `approval_signing_attempts` is in `status = 'PREPARED'`. `quotation_versions` is `UNDER_REVIEW`.
- **Recovery Path:** On startup, the finalizer sweeps `approval_signing_attempts WHERE status = 'PREPARED'`. It validates that the parent version is still `UNDER_REVIEW`, updates status to `SIGNING_IN_PROGRESS`, and proceeds to KMS signing.

#### Scenario D: Finalizer crashes after proof persistence (Step 4) but before finalization (TX 3)

- **State on Disk:** `approval_signing_attempts` is in `status = 'SIGNED'` with `signature_der` populated.
- **Recovery Path:** Exactly matches Scenario A. The recovery loop executes `public.fn_finalize_quotation_approval(...)` and transitions status to `FINALIZED`.

#### Scenario E: A duplicate command arrives concurrently

- **State on Disk:** Worker 1 is in-flight; Worker 2 receives identical `idempotencyKey`.
- **Recovery Path:** Worker 2 encounters unique constraint violation `uq_signing_attempts_idempotency`. It waits on Worker 1's completion, queries the existing row, and returns the recorded status without initiating parallel KMS calls.

#### Scenario F: The KMS key is disabled or revoked during the workflow

- **State on Disk:** `approval_signing_attempts` is in `status = 'SIGNING_IN_PROGRESS'`.
- **Recovery Path:** KMS returns `DisabledException` or `KeyUnavailableException`. The Finalizer catches this terminal failure, updates `approval_signing_attempts SET status = 'FAILED_TERMINAL', failure_reason = 'KMS_KEY_DISABLED'`, and rolls back. `quotation_versions` remains safely in `UNDER_REVIEW`. The quotation is **never approved**.

### 3.5 Orphan Signature Confinement

If a crash occurs in Scenario B and the quotation is subsequently rejected, cancelled, or superseded before reconciliation completes, the signature generated by KMS becomes an "orphan signature."

**Why Orphan Signatures Cannot Compromise Automora:**

1. In Automora, a cryptographic signature has **zero legal or operational standing on its own**.
2. Contractual dispatch (`QuotationDispatchService`) and ERP sales order creation (`OrderConversionService`) strictly require:
   - `quotation_versions.status = 'APPROVED'` in PostgreSQL, AND
   - `approval_proof_digest` matching the line item contents, AND
   - Signature verifying against the public key.
3. An orphan signature stored in `approval_signing_attempts` without `quotation_versions.status = 'APPROVED'` is completely inert.

---

## 4. PostgreSQL Role Isolation: Executable Verification Specification

This section provides an exact, executable SQL test specification. It defines test cases to be executed in CI/CD against PostgreSQL 16 to rigorously prove that database privilege boundaries and security triggers cannot be bypassed.

> [!NOTE]
> This is a formal test specification detailing expected commands, executing roles, expected outcomes, and SQLSTATE denial codes. These tests are scheduled for automated execution during Step 2A.4 and Step 2A.5.

```
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Role Name                 | Purpose & Assigned Boundaries                                          |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_schema_owner     | DDL Owner: Owns tables and procedures. Zero runtime finalization power.|
| automora_app              | Operational DML Pool: CRUD on standard tables. No finalizer privileges.|
| automora_approval_finalizer| Trusted Service Pool: Sole role with EXECUTE on finalizer function.   |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
```

### 4.1 Test Matrix: SQL-Level Privilege & Kernel Enforcement

#### Test 1: Role Impersonation Denial (`SET ROLE`)

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  SET ROLE automora_approval_finalizer;
  ```
- **Expected Result:** Query fails immediately.
- **Expected SQLSTATE:** `42501` (`insufficient_privilege`)
- **Security Property Proven:** `automora_app` cannot elevate privileges or impersonate the finalizer role.

#### Test 2: Session Authorization Manipulation Denial

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  SET SESSION AUTHORIZATION automora_approval_finalizer;
  ```
- **Expected Result:** Query fails immediately.
- **Expected SQLSTATE:** `42501` (`insufficient_privilege`)
- **Security Property Proven:** Non-superusers cannot alter connection-level `SESSION_USER`.

#### Test 3: Role Membership & Inherited Privileges Inspection

- **Executing Role:** `automora_schema_owner`
- **SQL Statement:**
  ```sql
  SELECT pg_has_role('automora_app', 'automora_approval_finalizer', 'MEMBER');
  ```
- **Expected Result:** Returns `FALSE`.
- **Expected SQLSTATE:** Success (`00000`)
- **Security Property Proven:** Proves no indirect or inherited privilege path exists between application and finalizer roles.

#### Test 4: PUBLIC Execution Privilege Revocation

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  SELECT has_function_privilege('public', 'public.fn_finalize_quotation_approval(uuid,uuid,uuid,varchar,jsonb,uuid)', 'EXECUTE');
  ```
- **Expected Result:** Returns `FALSE`.
- **Expected SQLSTATE:** Success (`00000`)
- **Security Property Proven:** Confirms `PUBLIC` execution privileges were successfully stripped upon function creation.

#### Test 5: Direct Quotation Status Transition Denial (`status = 'APPROVED'`)

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  UPDATE public.quotation_versions
  SET status = 'APPROVED'
  WHERE id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  ```
- **Expected Result:** Statement rejected by PostgreSQL engine before execution.
- **Expected SQLSTATE:** `42501` (`insufficient_privilege` for column `status`)
- **Security Property Proven:** Column-level privilege revocation blocks direct status manipulation by application queries.

#### Test 6: Direct Quotation Approval Proof Columns Update Denial

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  UPDATE public.quotation_versions
  SET approval_proof = '{"signature": "fake"}'::jsonb,
      approval_proof_digest = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  WHERE id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  ```
- **Expected Result:** Statement rejected by PostgreSQL engine.
- **Expected SQLSTATE:** `42501` (`insufficient_privilege` for columns `approval_proof`, `approval_proof_digest`)
- **Security Property Proven:** Application role cannot tamper with cryptographic proof fields.

#### Test 7: Direct Approval Decision INSERT Denial

- **Executing Role:** `automora_app`
- **SQL Statement:**
  ```sql
  INSERT INTO public.approval_decision_records (
    organization_id, stage_instance_id, actor_user_id, outcome, comments
  ) VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    'e8a1f2b3-c4d5-4e6f-8a9b-0c1d2e3f4a5b',
    'c1f72a5b-9d48-40cf-a279-d39b81bca6f2',
    'APPROVED',
    'Forged decision'
  );
  ```
- **Expected Result:** Statement rejected by PostgreSQL engine.
- **Expected SQLSTATE:** `42501` (`insufficient_privilege` for table `approval_decision_records`)
- **Security Property Proven:** CRIT-02 table privilege lockdown prevents SQL injection from injecting fake approver decisions.

#### Test 8: Decision Record Modification & Deletion Denial (Immutability Trigger)

- **Executing Role:** `automora_approval_finalizer`
- **SQL Statements:**
  ```sql
  -- Statement 8A: Attempt UPDATE
  UPDATE public.approval_decision_records
  SET outcome = 'REJECTED'
  WHERE id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';

  -- Statement 8B: Attempt DELETE
  DELETE FROM public.approval_decision_records
  WHERE id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';
  ```
- **Expected Result:** Statements rejected by `enforce_approval_decision_immutability` trigger.
- **Expected SQLSTATE:** `2BP01` (`dependent_objects_still_exist` / immutability violation)
- **Security Property Proven:** Even the privileged finalizer role cannot alter or delete historical decision records once committed.

#### Test 9: `SECURITY DEFINER` Execution Authority & Search Path Inspection

- **Executing Role:** `automora_schema_owner`
- **SQL Statements:**
  ```sql
  -- Verify function search_path does not contain pg_temp
  SELECT proconfig FROM pg_proc
  WHERE proname = 'fn_finalize_quotation_approval';
  ```
- **Expected Result:** Returns array containing `search_path=pg_catalog, public`. Must NOT contain `pg_temp`.
- **Expected SQLSTATE:** Success (`00000`)
- **Security Property Proven:** HIGH-02 search path hardening prevents trojan object shadowing.

#### Test 10: Connection Pool `SESSION_USER` Integrity Verification

- **Executing Context:** Pooled connection via pgBouncer in transaction pooling mode.
- **SQL Statements:**
  ```sql
  -- 1. Connect via application pool and assert session_user
  SELECT session_user, current_user;
  -- Expected: 'automora_app', 'automora_app'

  -- 2. Connect via finalizer pool and assert session_user
  SELECT session_user, current_user;
  -- Expected: 'automora_approval_finalizer', 'automora_approval_finalizer'
  ```
- **Expected Result:** `session_user` strictly matches the physical pool credentials and remains immutable across transaction resets (`DISCARD ALL`).
- **Expected SQLSTATE:** Success (`00000`)
- **Security Property Proven:** Connection pooling does not compromise `SESSION_USER` integrity.

---

## 5. Tenant Confidentiality Reality & Architectural Trade-off Analysis

### 5.1 GUC-Based RLS Limitations under Arbitrary SQL Execution

In PostgreSQL, Row Level Security configured with custom session settings:

```sql
CREATE POLICY tenant_isolation ON quotation_versions AS RESTRICTIVE FOR ALL
  USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

provides excellent defense against **accidental application query bugs** (e.g. a developer forgets to add `WHERE organization_id = :tenantId` in a new repository method).

**However, under arbitrary SQL injection as `automora_app`:**
An attacker who achieves raw SQL execution through an unprotected application endpoint can execute:

```sql
SET app.current_tenant_id = 'victim-tenant-uuid';
SELECT * FROM public.quotation_versions;
```

Because the physical connection user `automora_app` is shared across all tenants, PostgreSQL evaluates `current_setting('app.current_tenant_id')` to the value supplied by the attacker. **GUC-based RLS does NOT guarantee tenant confidentiality against arbitrary SQL injection under a shared database role.**

### 5.2 Decoupling Approval Integrity from Tenant Confidentiality

It is vital to distinguish between two independent security properties:

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Security Property                    │ Boundary & Guarantee Level                              │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Quotation Approval Integrity         │ ABSOLUTE DATABASE & KMS GUARANTEE.                      │
│ (Preventing unauthorized approval)   │ Even with arbitrary SQL execution as automora_app,      │
│                                      │ the attacker CANNOT approve quotations, CANNOT sign     │
│                                      │ KMS proofs, and CANNOT insert decision records.         │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Tenant Data Confidentiality          │ APPLICATION TIER GUARANTEE (In Multi-Tenant Pool).      │
│ (Preventing cross-tenant data reads) │ Relies on preventing SQL injection in application code. │
│                                      │ Shared database role does not provide kernel-level      │
│                                      │ confidentiality under arbitrary SQL execution.          │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 5.3 Current Residual Risk & MVP Acceptance Rationale

- **Residual Risk:** An attacker finding an unmitigated SQL injection vulnerability in any module running as `automora_app` could read quotation and CRM data belonging to other tenants by manipulating `app.current_tenant_id`.
- **MVP Risk Acceptance:** For Automora MVP (Phase 4), this residual confidentiality risk is **EXPLICITLY ACCEPTED** for standard shared multi-tenant tiers.
- **Compensating Controls:**
  1. Strict use of parameterized SQL queries and typed query builders (zero string interpolation).
  2. Input validation via strict Zod DTO schemas.
  3. Continuous static application security testing (SAST) and code review gates.
  4. Outbound network egress filtering to restrict automated data exfiltration.

### 5.4 Stronger Isolation Alternatives & Operational Trade-offs

For high-assurance industrial enterprises requiring kernel-level confidentiality guarantees, the following upgrade paths are defined:

| Isolation Model                                                       | Confidentiality Guarantee under SQLi                       | Operational Trade-offs & Costs                                                                                                            |
| :-------------------------------------------------------------------- | :--------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Model 1: Shared Database, Shared Role (Current MVP)**               | None under SQLi (Protected against accidental query bugs). | Optimal connection pooling, minimal resource footprint, seamless schema migrations.                                                       |
| **Model 2: Database Role per Tenant (`automora_tenant_<id>`)**        | Full kernel-level read isolation under SQLi.               | Connection pool explosion (PostgreSQL does not scale well past 500 active roles/pools without dedicated proxy layers).                    |
| **Model 3: PostgreSQL Schema-per-Tenant**                             | Full kernel-level table isolation via `search_path`.       | High migration overhead: running migrations 001–011 across 1,000 tenants requires executing 11,000 DDL scripts; `pg_class` catalog bloat. |
| **Model 4: Dedicated Database-per-Tenant (Automora Enterprise Tier)** | Absolute physical and cryptographic isolation.             | Higher cloud infrastructure cost per tenant; reserved for regulated defense/process manufacturing clients.                                |

---

## 6. Key Revocation, Historical Verification & Trusted Timestamps

### 6.1 Routine Key Retirement vs Emergency Compromise

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Event / Category                     │ Cryptographic & Verification Behavior                   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Routine Key Retirement               │ - Key status transitions to RETIRED_VERIFY_ONLY.        │
│ (Scheduled 12-Month Rotation)        │ - Signing is disabled; public key retained permanently. │
│                                      │ - All historical quotations remain 100% valid.          │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Emergency Key Revocation             │ - Key status transitions to REVOKED in Cloud KMS.       │
│ (Compromised IAM Credentials/HSM)    │ - Published in KeyRevocationRegistry with revokedAt.    │
│                                      │ - Signatures verified against trusted timestamp.        │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 6.2 The Untrusted Finalizer Timestamp Hazard

If an attacker achieves Remote Code Execution in `automora-finalizer-svc`, the attacker possesses the ability to request KMS signatures (before the key is disabled).

If the verification protocol relies on the timestamp inside the JSON proof payload (`proof.completedAt`), the attacker could forge an approval, backdate `proof.completedAt` to a time before the key revocation date, and produce a seemingly legitimate approval proof!

> [!WARNING]
> A timestamp supplied in application JSON by the signing service is **untrusted data** and cannot be used to prove that a signature was generated before an emergency revocation event.

### 6.3 Trusted Timestamping Protocol (RFC 3161 TSA & CloudTrail WORM)

To guarantee that signing occurred prior to revocation, Automora enforces two independent trusted timestamp anchors:

1. **RFC 3161 Trusted Timestamp Token (Primary Invariant):**
   - Upon receiving the signature from KMS, the Finalizer requests a Time-Stamp Token (TST) from an RFC 3161 compliant Time-Stamp Authority (TSA) (e.g. DigiCert TSA, Sectigo TSA, or internal dedicated HSM TSA).
   - The TSA cryptographically signs `SHA256(signature_der)` along with the current atomic UTC clock time.
   - The resulting DER-encoded RFC 3161 token is stored in `proof.rfc3161Token`.
   - Downstream verifiers independently validate the TSA's digital signature against the TSA trust anchor.
2. **AWS CloudTrail Immutable Event Log (Enterprise Secondary Anchor):**
   - Every `kms:Sign` request generates an immutable event log in AWS CloudTrail.
   - CloudTrail logs are written to an isolated AWS account S3 bucket configured with **S3 Object Lock in Compliance Mode (WORM - Write Once, Read Many)**.
   - The log captures: `eventTime`, `recipientAccountId`, `requestParameters.keyId`, `sha256(digest)`.
   - The attacker cannot delete, alter, or backdate CloudTrail event timestamps.

### 6.4 Suspicious Window Signature Treatment

If an emergency key revocation occurs:

1. All signatures accompanied by a verified RFC 3161 timestamp dated **strictly before** `compromiseOccurredAt` remain **VALID**.
2. Any signature with an RFC 3161 timestamp dated **on or after** `compromiseOccurredAt` is **REJECTED**.
3. Any signature that **lacks an independent RFC 3161 timestamp** or whose timestamp cannot be cryptographically verified against a trusted TSA root is **TERMINALLY SUSPECT**:
   - The quotation status transitions to `APPROVAL_SUSPENDED`.
   - An alert is dispatched to `ORG_ADMIN`.
   - The quotation must be re-evaluated and re-signed using a fresh, uncompromised KMS key before dispatch.

### 6.5 Key Revocation Registry Outage Behavior

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Workflow Operation                   │ Registry Unreachable / Outage Behavior                  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ New Quotation Finalization           │ STRICT FAIL-CLOSED.                                     │
│ (POST .../finalize)                  │ Finalizer aborts with KeyRegistryUnavailableError.       │
│                                      │ Quotation remains UNDER_REVIEW.                         │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Contractual Order Conversion         │ STRICT FAIL-CLOSED.                                     │
│ (POST .../convert-to-order)          │ Disallows commercial order conversion until key health  │
│                                      │ and revocation status are authoritatively confirmed.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Historical Read-Only UI Viewing      │ DEGRADED PERMISSIVE WITH WARNING.                       │
│ (GET .../quotations/:id)             │ Displays cached quotation details with UI banner:       │
│                                      │ "Cryptographic Verification Incomplete (Registry Offline)"|
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 6.6 Key Rotation Lifecycle, Identifiers & Public Key Retention

1. **Key Identifiers:** Keys are referenced by immutable versioned URIs (e.g. `arn:aws:kms:us-east-1:123456789012:key/mrk-7c9e-40de-944b/version/2`).
2. **Permanent Public Key Retention:** When a key is retired, its public key certificate is moved to the permanent archive bucket. Public keys are never deleted, ensuring that a 10-year-old quotation can be verified in legal proceedings or audits.

---

## 7. Governance, Verification & Acceptance State

### 7.1 Agreement Across Architecture Artifacts

This technical review strictly aligns with:

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`IMPLEMENTATION_STATE.md`](../11-ai-development/IMPLEMENTATION_STATE.md)

### 7.2 Implementation Authority & Frozen State

> [!IMPORTANT]
> **PHASE 4 IMPLEMENTATION STATUS: FROZEN**  
> In compliance with the strict prohibitions of this review:
>
> - **Zero application code has been written.**
> - **Zero database migrations have been generated or executed.**
> - **Zero database modifications have been applied.**
> - **Zero git commits or pushes have been performed.**
> - **Step 2A.1 remains FROZEN.**
>
> Implementation will only commence after explicit human review and authorization of this specification.
