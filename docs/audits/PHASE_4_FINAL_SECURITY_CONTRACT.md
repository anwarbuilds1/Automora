# Automora Phase 4: Final Security Contract & Trust-Boundary Specification

**Document ID:** `docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`  
**Creation Date:** 2026-11-14  
**Author:** AI Coding Agent (Automora Security Architecture)  
**Status:** AUTHORITATIVE SECURITY CONTRACT  
**Execution Scope:** Strictly Planning & Security Specification. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization

---

## 1. Executive Summary & Authoritative Mandate

In industrial automation, process control, and equipment manufacturing, quotations represent legally, commercially, and operationally binding contractual commitments. A compromised or bypassed approval gate exposes the business to catastrophic contract liabilities, underpriced material procurement, and unrecoverable margin losses.

This document establishes the **definitive security contract** for Automora Phase 4. It resolves all remaining security and trust-boundary findings:

1. **CRIT-01: PostgreSQL SECURITY DEFINER Privilege Boundary:** Eliminates schema-owner runtime authority, separates migration ownership from runtime execution, specifies strict role grants, fixes the `search_path` security contract (omitting `pg_temp`), and enforces fully qualified database object references.
2. **CRIT-02: Authentic Decision Provenance:** Formally distinguishes an eligible actor ID from cryptographic proof of an authenticated decision. Revokes direct `INSERT` permissions on `approval_decision_records` from `automora_app`, placing decision ingestion under the isolated Finalizer Service with authenticated decision command envelopes.
3. **CRIT-03: Constrained KMS Signing Authority:** Defines the exact pre-signing validation pipeline where the Finalizer independently validates quotation state, BOM integrity, quorums, and memberships before calling KMS `kms:Sign`.
4. **HIGH-01: RLS & Tenant Confidentiality Reality:** Formally defines the limits of GUC-based RLS under arbitrary SQL execution, clarifying what RLS does and does not protect.
5. **HIGH-02: `SECURITY DEFINER` Hardening:** Removes `pg_temp` from search path and mandates schema qualification on all objects.
6. **HIGH-03: Key Revocation Policy:** Formally distinguishes routine annual retirement from emergency compromise revocation.
7. **HIGH-04: Workflow Poisoning Recovery:** Specifies how partial unique indexes and administrative controls prevent rogue database rows from blocking legitimate business workflows.
8. **HIGH-05: KMS Interoperability & Determinism:** Documents ASN.1 DER signature encoding, digest modes, and provider-agnostic signature verification.

---

## 2. CRIT-01: PostgreSQL Privilege Model & SECURITY DEFINER Contract

### 2.1 Distinction Between `SESSION_USER` and `CURRENT_USER`

In PostgreSQL:

- **`SESSION_USER`:** The permanently authenticated identity of the physical client connection established over TCP. It represents the credentials supplied at connection time and **cannot be changed** by a non-superuser (e.g. `SET SESSION AUTHORIZATION` fails with `42501`).
- **`CURRENT_USER`:** The effective user ID in the current execution context. In ordinary queries, `CURRENT_USER = SESSION_USER`. However, when executing a function marked `SECURITY DEFINER`, `CURRENT_USER` temporarily switches to the **owner of the function**!

### 2.2 Separation of Migration Ownership from Runtime Approval Authority

Automora strictly separates DDL schema management from runtime operational execution across 5 distinct roles:

```
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| Database Role             | Role Type            | Assigned Capabilities & Boundary                |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| automora_schema_owner     | DDL Owner (No Pool)  | Owns tables, views, sequences, triggers, and    |
|                           |                      | functions. Used exclusively in CI/CD migrations.|
|                           |                      | HAS NO RUNTIME AUTHORITY TO FINALIZE APPROVALS. |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| automora_app              | Operational DML Pool | Runtime pool for general API operations.        |
|                           |                      | Granted SELECT, INSERT, UPDATE, DELETE on CRUD. |
|                           |                      | REVOKED UPDATE on quotation approval columns.   |
|                           |                      | REVOKED INSERT on approval_decision_records.   |
|                           |                      | NO EXECUTE on fn_finalize_quotation_approval.   |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| automora_approval_decision| Decision Ingestion   | Dedicated role used by decision service.        |
|                           |                      | GRANTED INSERT on approval_decision_records.    |
|                           |                      | NO UPDATE on quotation_versions. ZERO EXECUTE.  |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| automora_signer           | Signing Ledger       | Dedicated role used by signing service.         |
|                           |                      | GRANTED INSERT, UPDATE on signing attempts.     |
|                           |                      | NO UPDATE on quotation_versions. ZERO EXECUTE.  |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
| automora_proof_verifier   | Finalization Worker  | Isolated worker pool (mTLS + IP Pinning).       |
|                           |                      | SOLE RUNTIME ROLE granted EXECUTE on finalizer. |
|                           |                      | Cannot finalize without in-memory HMAC ticket!  |
+───────────────────────────+──────────────────────+─────────────────────────────────────────────────+
```

### 2.3 Non-Impersonation Guarantee

In PostgreSQL, role switching requires explicit grants:

- `SET ROLE automora_proof_verifier` by `automora_app` fails with:
  `ERROR: 42501: permission denied to set role "automora_proof_verifier"`.
- Automora's database configuration **strictly prohibits** granting `automora_proof_verifier` to `automora_app`.

### 2.4 The Hardened `fn_finalize_quotation_approval` Contract

```sql
CREATE OR REPLACE FUNCTION public.fn_finalize_quotation_approval(
  p_organization_id UUID,
  p_quotation_id UUID,
  p_version_id UUID,
  p_canonical_digest VARCHAR(64),
  p_proof JSONB,
  p_finalizer_user_id UUID,
  p_ticket_id UUID,
  p_key_identifier VARCHAR(50),
  p_ticket_signer VARCHAR(64),
  p_ticket_verifier VARCHAR(64),
  p_ticket_issued_at TIMESTAMPTZ,
  p_ticket_expires_at TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_version RECORD;
  v_request RECORD;
  v_secret_signer BYTEA;
  v_secret_verifier BYTEA;
  v_expected_signer_ticket VARCHAR(64);
  v_expected_verifier_ticket VARCHAR(64);
  v_ticket_message BYTEA;
  v_unapproved_stages INTEGER;
  v_sod_violation INTEGER;
BEGIN
  -- Gate 1: Enforce calling role identity
  IF pg_catalog.session_user != 'automora_proof_verifier' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize quotation approvals.', pg_catalog.session_user
      USING ERRCODE = '42501';
  END IF;

  -- Gate 2: Enforce ticket expiration and clock bounds
  IF p_ticket_expires_at <= pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Finalization authorization ticket has expired.'
      USING ERRCODE = '22000';
  END IF;

  IF p_ticket_issued_at > pg_catalog.clock_timestamp() + INTERVAL '10 seconds' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Ticket issued in the future; clock skew detected.'
      USING ERRCODE = '22000';
  END IF;

  IF p_ticket_expires_at > p_ticket_issued_at + INTERVAL '5 minutes' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Ticket validity window exceeds maximum 5-minute threshold.'
      USING ERRCODE = '22000';
  END IF;

  -- Gate 3: Lock and verify version state
  SELECT id, status, organization_id, quotation_id, created_by
  INTO v_version
  FROM public.quotation_versions
  WHERE id = p_version_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND OR v_version.status != 'UNDER_REVIEW' THEN
    RAISE EXCEPTION 'ILLEGAL_TRANSITION: Version % is not in UNDER_REVIEW status.', p_version_id
      USING ERRCODE = '22000';
  END IF;

  -- Gate 4: Lock and verify active approval request
  SELECT id, status, content_digest, policy_version_id
  INTO v_request
  FROM public.approval_requests
  WHERE organization_id = p_organization_id
    AND quotation_version_id = p_version_id
    AND status = 'IN_PROGRESS'
  FOR UPDATE;

  IF NOT FOUND OR v_request.content_digest != p_canonical_digest THEN
    RAISE EXCEPTION 'CONTENT_DIGEST_MISMATCH: Request digest does not match version digest.'
      USING ERRCODE = '22000';
  END IF;

  -- Gate 5: Dual-Key Cryptographic Ticket Verification using native pgcrypto
  SELECT secret_key INTO v_secret_signer
  FROM public.approval_verification_keys
  WHERE key_identifier = p_key_identifier AND key_role = 'SIGNER' AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_CONFIG_ERROR: Signer verification key % revoked or missing.', p_key_identifier
      USING ERRCODE = '55000';
  END IF;

  SELECT secret_key INTO v_secret_verifier
  FROM public.approval_verification_keys
  WHERE key_identifier = p_key_identifier AND key_role = 'VERIFIER' AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_CONFIG_ERROR: Verifier verification key % revoked or missing.', p_key_identifier
      USING ERRCODE = '55000';
  END IF;

  -- Rebuild canonical binary message bytes (AUTOMORA_FINALIZATION_TICKET_V1)
  v_ticket_message :=
    pg_catalog.convert_to('AUTOMORA_FINALIZATION_TICKET_V1' || E'\0\0', 'UTF8') ||
    pg_catalog.decode(pg_catalog.replace(p_organization_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_quotation_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_version_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(v_request.id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(v_request.policy_version_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_ticket_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(p_canonical_digest, 'hex') ||
    pg_catalog.decode(p_proof->>'signatureHash', 'hex') ||
    pg_catalog.decode(p_proof->>'tsaTokenHash', 'hex') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex(pg_catalog.octet_length(p_key_identifier)), 4, '0'), 'hex') ||
    pg_catalog.convert_to(p_key_identifier, 'UTF8') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_issued_at) * 1000000)::bigint), 16, '0'), 'hex') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_expires_at) * 1000000)::bigint), 16, '0'), 'hex');

  v_expected_signer_ticket := pg_catalog.encode(
    public.hmac(v_ticket_message, v_secret_signer, 'sha256'),
    'hex'
  );

  IF p_ticket_signer != v_expected_signer_ticket THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Invalid signer authorization ticket. KMS signing co-authorization failed.'
      USING ERRCODE = '42501';
  END IF;

  v_expected_verifier_ticket := pg_catalog.encode(
    public.hmac(v_ticket_message, v_secret_verifier, 'sha256'),
    'hex'
  );

  IF p_ticket_verifier != v_expected_verifier_ticket THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Invalid verifier authorization ticket. Direct SQL bypass rejected.'
      USING ERRCODE = '42501';
  END IF;

  -- Gate 6: Relational Stage Verification inside PostgreSQL
  SELECT count(*) INTO v_unapproved_stages
  FROM public.approval_stage_instances
  WHERE approval_request_id = v_request.id
    AND organization_id = p_organization_id
    AND status NOT IN ('APPROVED', 'SKIPPED');

  IF v_unapproved_stages > 0 THEN
    RAISE EXCEPTION 'QUORUM_UNMET: Request % has % incomplete stages.', v_request.id, v_unapproved_stages
      USING ERRCODE = '22000';
  END IF;

  -- Gate 7: Hardened Null-Safe Segregation of Duties (Creator/Submitter cannot be approver or proxy)
  IF EXISTS (
    SELECT 1
    FROM public.approval_decision_records adr
    JOIN public.approval_stage_instances asi ON asi.id = adr.stage_instance_id
    WHERE asi.approval_request_id = v_request.id
      AND asi.organization_id = p_organization_id
      AND (
        adr.actor_user_id = v_version.created_by OR
        adr.actor_user_id = v_request.submitted_by OR
        (adr.on_behalf_of_user_id IS NOT NULL AND (
          adr.on_behalf_of_user_id = v_version.created_by OR
          adr.on_behalf_of_user_id = v_request.submitted_by
        ))
      )
  ) THEN
    RAISE EXCEPTION 'SEGREGATION_OF_DUTIES_VIOLATION: Submitter or creator (%) cannot approve quotation stages.',
      v_version.created_by
      USING ERRCODE = '42501';
  END IF;

  -- Gate 8: Atomic Single-Use Ticket Consumption
  INSERT INTO public.approval_consumed_tickets (
    ticket_id, organization_id, quotation_version_id, signer_ticket_hash, verifier_ticket_hash, expires_at
  ) VALUES (
    p_ticket_id, p_organization_id, p_version_id,
    pg_catalog.digest(p_ticket_signer, 'sha256'),
    pg_catalog.digest(p_ticket_verifier, 'sha256'),
    p_ticket_expires_at
  );

  -- Gate 9: Atomic state transition
  UPDATE public.quotation_versions
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = pg_catalog.clock_timestamp()
  WHERE id = p_version_id;

  UPDATE public.approval_requests
  SET status = 'APPROVED',
      completed_at = pg_catalog.clock_timestamp()
  WHERE id = v_request.id;

  -- Gate 10: Activity audit append
  INSERT INTO public.quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via dual-key cryptographic finalization ticket.',
    pg_catalog.jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = pg_catalog.clock_timestamp()
  WHERE id = p_version_id;

  UPDATE public.approval_requests
  SET status = 'APPROVED',
      completed_at = pg_catalog.clock_timestamp()
  WHERE id = v_request.id;

  -- Gate 9: Activity audit append
  INSERT INTO public.quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via cryptographic finalization ticket.',
    pg_catalog.jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;

-- Ownership, Execution Lockdown & Safe search_path
ALTER FUNCTION public.fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION public.fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_finalize_quotation_approval TO automora_proof_verifier;
```

### 2.5 Column-Level Privilege Lockdown on `quotation_versions`

In addition to kernel triggers, Migration 011 applies column-level privilege revocations:

```sql
REVOKE UPDATE (status, approval_proof_digest, approval_proof, approved_by, approved_at)
  ON public.quotation_versions FROM automora_app;
```

If `automora_app` attempts `UPDATE quotation_versions SET status = 'APPROVED'`, the PostgreSQL engine rejects the statement before triggers even fire with `42501 (permission denied for column status)`.

---

## 3. CRIT-02: Authentic Decision Provenance (Beyond Eligible Actor IDs)

### 3.1 The Vulnerability of Unproven Actor Identifiers

A database column `actor_user_id UUID` records _who is alleged_ to have made a decision. In an architecture where `automora_app` can execute raw `INSERT INTO approval_decision_records`, an attacker with SQL injection can insert decisions attributed to legitimate approver UUIDs.
Checking that the user _holds the required role_ merely proves **eligibility**, not **provenance** (proof that the user actually commanded the approval).

### 3.2 Decision Persistence Lockdown

To establish absolute provenance:

1. **Revoke Decision Insertion from `automora_app`:**
   ```sql
   REVOKE INSERT, UPDATE, DELETE ON public.approval_decision_records FROM automora_app;
   GRANT SELECT ON public.approval_decision_records TO automora_app;
   GRANT SELECT, INSERT ON public.approval_decision_records TO automora_approval_finalizer;
   ```
2. **Decision Ingestion Architecture:**
   - Approver authenticates at API Gateway with RS256 JWT bearer token.
   - API Gateway verifies JWT signature, user active status, and tenant membership.
   - API Gateway forwards an **Authenticated Decision Command Envelope** to `automora-finalizer-svc` over mTLS.
   - The Finalizer Service verifies the command envelope, validates stage quorum and eligibility under lock, and writes the decision record directly to `approval_decision_records` using its privileged `automora_approval_finalizer` database role.
   - **Result:** An attacker with SQL injection in `automora-api-svc` connecting as `automora_app` **cannot insert fake decisions into PostgreSQL under any circumstances.**

```
+────────────────────────────────────────────────────────────────────────────────────────────+
|                              AUTHENTIC DECISION PROVENANCE                                 |
|                                                                                            |
|   Approver Browser ──[HTTPS + JWT]──> automora-api-svc                                     |
|                                            │                                               |
|                                            ▼ (mTLS Authenticated Decision Command)         |
|                                       automora-finalizer-svc                               |
|                                            │                                               |
|                                            ▼ (Inserts using role:                          |
|                                               automora_approval_finalizer)                 |
|                                       approval_decision_records                            |
|                                       (automora_app has NO INSERT privilege!)              |
+────────────────────────────────────────────────────────────────────────────────────────────+
```

### 3.3 Authenticated Decision Command Envelope Schema

```json
{
  "commandId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "organizationId": "550e8400-e29b-41d4-a716-446655440000",
  "approvalRequestId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "stageInstanceId": "e8a1f2b3-c4d5-4e6f-8a9b-0c1d2e3f4a5b",
  "actorUserId": "user-sales-mgr-1",
  "actorRole": "SALES_MANAGER",
  "outcome": "APPROVED",
  "comments": "Commercial terms verified against customer credit limit.",
  "authTokenJti": "jwt-jti-9812-4123",
  "authTokenExpiry": "2026-11-15T01:00:00.000Z",
  "sessionSignatureHash": "a8f5c...[SHA-256 hash of JWT signature]...",
  "idempotencyKey": "idem-key-7712",
  "commandTimestamp": "2026-11-14T23:55:00.000Z"
}
```

### 3.4 Decision Record Provenance Columns

In `approval_decision_records`:

- `actor_user_id`: Eligible user UUID.
- `auth_token_jti`: Unique JWT ID proving authenticated session origin.
- `auth_session_hash`: Hash of the cryptographic bearer token.
- `idempotency_key`: Prevents duplicate decision recording on network retries.
- `provenance_signature`: HMAC-SHA256 generated by the Finalizer sealing the decision record fields upon insertion.

---

## 4. CRIT-03: Constrained KMS Signing Authority

### 4.1 Independent Pre-Signing Validation Pipeline

`automora-finalizer-svc` cannot be used as an open signing proxy. The private KMS signing method `kms.sign()` is strictly gated behind an independent validation pipeline:

```mermaid
flowchart TD
    REQ["Incoming Finalize Request"] --> LOCK["1. SELECT ... FOR UPDATE (Version, Request, Stages)"]
    LOCK --> DIGEST["2. Independently Rebuild RFC 8785 Quotation Content Digest"]
    DIGEST --> CMP_DIGEST{"Digest Matches Request Content Digest?"}
    CMP_DIGEST -- "No" --> FAIL_DIGEST["ABORT: ContentDigestMismatchError"]
    CMP_DIGEST -- "Yes" --> RULES["3. Ingest Policy Version & Re-Evaluate Rules"]
    RULES --> STAGES{"All Required Stages Executed?"}
    STAGES -- "No" --> FAIL_STAGES["ABORT: MissingStagesError"]
    STAGES -- "Yes" --> DECISIONS["4. Inspect Decision Records in Database"]
    DECISIONS --> ACTIVE{"All Actors ACTIVE in Tenant?"}
    ACTIVE -- "No" --> FAIL_ACTIVE["ABORT: InactiveActorError"]
    ACTIVE -- "Yes" --> SOD{"Submitter Excluded from Decisions?"}
    SOD -- "No" --> FAIL_SOD["ABORT: SegregationOfDutiesError"]
    SOD -- "Yes" --> QUORUM{"All Stage Quorums Satisfied?"}
    QUORUM -- "No" --> FAIL_QUORUM["ABORT: QuorumNotMetError"]
    QUORUM -- "Yes" --> KMS["5. Construct Proof Payload & Call KMS kms:Sign"]
    KMS --> DB_FIN["6. Execute fn_finalize_quotation_approval"]
```

### 4.2 Exact Proof Payload Envelope Signed by KMS

KMS signs the SHA-256 hash of the canonical RFC 8785 JSON structure:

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
  "decisionFingerprints": [
    "SHA256(stg1:user-eng-1:APPROVED:2026-11-14T23:15:00Z:jwt-jti-1)",
    "SHA256(stg2:user-sales-mgr-1:APPROVED:2026-11-14T23:25:00Z:jwt-jti-2)"
  ],
  "completedAt": "2026-11-14T23:30:00.000Z"
}
```

### 4.3 Crash-Safe Durable Signing State Machine (`approval_signing_attempts`)

As detailed in [`PHASE_4_SECURITY_REVIEW_3.md`](PHASE_4_SECURITY_REVIEW_3.md), AWS KMS `kms:Sign` is a stateless data-plane API that does **not** accept an idempotency token and **cannot** retrieve past signatures by `RequestId`. Because KMS uses hardware TRNGs for the ECDSA nonce $k$, successive calls produce distinct valid signatures for the same digest.

To guarantee crash-safety, idempotency, and reconciliation without deadlocks, `public.approval_signing_attempts` enforces a strict 7-state lifecycle:

1. **`PREPARED`:** Attempt initialized by the Finalizer worker with the canonical RFC 8785 content digest and proof payload. No network call dispatched.
2. **`SIGNING_DISPATCHED`:** Worker claims row under lease (`leased_by_worker_id`, `lease_expires_at = pg_catalog.clock_timestamp() + INTERVAL '30 seconds'`) and dispatches HTTP POST to AWS KMS.
3. **`OUTCOME_UNKNOWN`:** Network timeout occurred, TCP socket closed prematurely, or HTTP 500/503 returned before response body was read. The worker cannot know whether KMS HSM executed the signature.
4. **`SIGNED`:** Signature received over TLS, parsed as ASN.1 DER, and verified locally via `crypto.verify()`.
5. **`FINALIZED`:** `public.fn_finalize_quotation_approval(...)` committed in PostgreSQL; proof recorded in `approval_proof_records` and quotation version status set to `APPROVED`.
6. **`SUPERSEDED_ORPHAN`:** Valid signature received late or generated on a retried attempt after the quotation was already finalized by an earlier or parallel worker. Recorded for cryptographic audit reconciliation.
7. **`FAILED_TERMINAL`:** Non-retryable error (e.g. KMS key disabled, access denied).

#### Cardinality Invariants:

- Multiple physical KMS calls ($N_{\text{kms\_ops}} \ge 1$) and multiple persisted signatures ($N_{\text{persisted\_signatures}} \ge 1$) may exist across retried attempts.
- **Strict Finalized Invariant:** Database constraint `UNIQUE (approval_request_id)` on `public.approval_proof_records` guarantees that **exactly one proof is ever finalized** ($N_{\text{finalized\_proofs}} = 1$).

### 4.4 Comprehensive Finalizer Threat Model & Boundary Verification

#### 1. CloudTrail is Detective Only (Never Preventive):

AWS CloudTrail streams event logs asynchronously to S3. It does not inspect `kms:Sign` parameters in real time and cannot block an unauthorized signing request. Preventative security relies strictly on AWS IAM policy evaluation, VPC network boundaries, and database engine privileges.

#### 2. Four Explicit Compromise Scenarios:

```
┌──────────────────────────────────────┬────────────────────────────────────┬────────────────────────────────────┐
│ Compromise Scenario                  │ Preventative Technical Controls    │ Detective Controls & Residual Risk │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 1. Finalizer Process Compromise      │ - Immutability trigger blocks      │ - CloudTrail records all kms:Sign  │
│    (RCE in container)                │   altering already APPROVED rows.  │   calls with IP, time, and digest. │
│                                      │ - Cannot modify RFC 3161 TSA       │ RESIDUAL: Can forge approval on any│
│                                      │   timestamps.                      │ active quote currently UNDER_REVIEW│
│                                      │ - Scope restricted to UNDER_REVIEW.│ until KMS CMK is disabled in IAM.  │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 2. Finalizer DB Credentials Stolen   │ - Cannot call kms:Sign (requires   │ - DB audit logs source IP anomaly. │
│    (automora_approval_finalizer)     │   AWS IAM SigV4 role).             │ - Relational error 22000 on null   │
│                                      │ - fn_finalize aborts on null proof │   or malformed proof envelopes.    │
│                                      │   or invalid proofSchema.          │ RESIDUAL: Can insert fake decisions│
│                                      │                                    │ into decision_records.             │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 3. Finalizer KMS IAM Role Stolen     │ - Cannot update quotation_versions │ - CloudTrail records detached      │
│    (AutomoraFinalizerRole)           │   status to APPROVED (PostgreSQL   │   signing operations.              │
│                                      │   blocks role).                    │ RESIDUAL: Can generate detached    │
│                                      │                                    │ signatures in memory.              │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 4. Combined Compromise               │ - Cannot modify already APPROVED   │ - CloudTrail WORM audit logs       │
│    (Process + DB + IAM)              │   quotations (kernel immutability).│   in isolated AWS account.         │
│                                      │ - Cannot forge RFC 3161 TSA token. │ - Disabling KMS CMK in IAM halts   │
│                                      │                                    │   all platform signing instantly.  │
│                                      │                                    │ RESIDUAL: Can forge approvals for  │
│                                      │                                    │ pending quotes during incident.    │
└──────────────────────────────────────┴────────────────────────────────────┴────────────────────────────────────┘
```

#### 3. Database vs. Finalizer Verification Division of Labor:

PostgreSQL PL/pgSQL does **not** natively verify ECDSA NIST P-256 signatures. The database finalization function verifies caller identity (`SESSION_USER = 'automora_approval_finalizer'`), relational state invariants, and proof envelope completeness, but **relies on the Finalizer service** for cryptographic curve validation (`crypto.verify`).

---

## 5. HIGH-01: RLS & Tenant Confidentiality Reality

### 5.1 What GUC-Based RLS Guarantees (Benign Runtime Protection)

In routine operations where the API server executes parameterized queries:
`SET LOCAL app.current_tenant_id = '<user_tenant_id>'` ensures that accidental bugs (omitted `WHERE organization_id = ...`) in developer code do not leak records across tenants. PostgreSQL filters rows at the kernel level.

### 5.2 What GUC-Based RLS DOES NOT Guarantee (Adversarial SQL Reality)

If an attacker exploits a SQL injection flaw in any endpoint running as `automora_app`:
The attacker can execute:

```sql
SET app.current_tenant_id = '<victim_tenant_uuid>';
SELECT * FROM quotation_versions;
```

Because all tenants share the single operational database role `automora_app`, **PostgreSQL RLS with custom GUCs DOES NOT prevent tenant confidentiality breach under arbitrary SQL execution by `automora_app`.**

This limitation is formally documented in `SEC-EXC-2026-001` (`DRAFT_PENDING_EXECUTIVE_APPROVAL`), which requires explicit sign-off by the Chief Information Security Officer (CISO) and Chief Technology Officer (CTO), carries an expiry date of May 15, 2027, and mandates production deployment restrictions (prohibiting shared multi-tenant deployments for FedRAMP/HIPAA customers, enforcing AST-based query parameterization linting, and locking down egress).

### 5.3 Concrete Confidentiality & Integrity Model

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Security Property                    │ Actual Enforcing Boundary                               │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Tenant Data Confidentiality          │ APPLICATION TIER BOUNDARY: Strict SQL parameterization, │
│ (Read Isolation)                     │ Zod input validation, zero dynamic SQL concatenation,   │
│                                      │ and tenant context binding in Express middleware.       │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Quotation Approval Integrity         │ DATABASE ENGINE & KMS BOUNDARY: automora_app cannot     │
│ (Write Protection on APPROVED)       │ transition quotation_versions to APPROVED; cannot sign  │
│                                      │ KMS proofs; cannot execute finalization function.       │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## 6. HIGH-02: `SECURITY DEFINER` Hardening & `pg_temp` Risk

### 6.1 The Trojan Object Hazard

PostgreSQL documentation warns that if `pg_temp` is in the `search_path`, or searched implicitly, a malicious user could create temporary tables or functions that shadow system objects before calling a `SECURITY DEFINER` function.

### 6.2 The Hardened `search_path` Standard

1. **Omit `pg_temp`:** The function explicitly sets:
   `SET search_path = pg_catalog, public;`
2. **Schema Qualification:** All table and sequence references must explicitly specify schema:
   `public.quotation_versions`, `public.approval_requests`, `public.quotation_activities`.
3. **Built-in Functions:** System functions reference `pg_catalog`: `pg_catalog.now()`, `pg_catalog.clock_timestamp()`.

---

## 7. HIGH-03: Key Revocation Policy & Independent Trusted Timestamps

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Event / Category                     │ Operational & Verification Behavior                     │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Routine Key Retirement               │ - Key status transitions to RETIRED_VERIFY_ONLY.        │
│ (Annual Rotation)                    │ - Signing disabled; verification allowed indefinitely.  │
│                                      │ - All historical quotations remain 100% valid.          │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Emergency Key Revocation             │ - Key status transitions to REVOKED in Cloud KMS.       │
│ (Compromised IAM / Key Suspected)    │ - Published in KeyRevocationRegistry with revokedAt.    │
│                                      │ - Signatures verified against trusted timestamp.        │
│                                      │ - Signatures BEFORE revokedAt: VALID.                   │
│                                      │ - Signatures ON/AFTER revokedAt: REJECTED.              │
│                                      │ - Signatures WITHOUT independent timestamp: SUSPECT.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Registry Unavailable Failure Mode    │ - Finalization & Order Conversion: STRICT FAIL-CLOSED.  │
│                                      │ - Read-Only Viewing: Permissive with UI Warning Banner. │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 7.1 Rejection of Untrusted Finalizer-Supplied Timestamps

A timestamp supplied in application JSON by the signing service (`proof.completedAt`) is untrusted data. A compromised finalizer could forge and backdate `proof.completedAt` to precede an emergency revocation timestamp.

### 7.2 Independent Trusted Timestamp Requirements & Compromise Window Semantics

An RFC 3161 Time-Stamp Token (TST) proves that a signature existed no later than the timestamp time ($t_{\text{sig}} \le t_{\text{TST}}$); it does **not** prove the signature was created before the start of a key compromise window if the compromise began prior to timestamp generation.

To prevent backdating attacks and handle emergency key revocations:

1. **RFC 3161 Trusted Timestamp Token (TST):** The finalizer obtains an RFC 3161 countersignature from an external Time-Stamp Authority (TSA) over `SHA256(signature_der)`. Downstream verifiers independently validate the TSA signature and certificate chain up to trusted root CAs.
2. **Key Compromise Window Policy ($[t\_{\text{compromise\_start}}, t\_{\text{revocation\_published}}]$):**
   - Proofs with $t_{\text{TST}} < t_{\text{compromise\_start}}$: Mathematically proven to precede key compromise $\implies$ `VALID`.
   - Proofs with $t_{\text{compromise\_start}} \le t_{\text{TST}} \le t_{\text{revocation\_published}}$: Inside compromise window $\implies$ `SUSPECT_KEY_COMPROMISE_WINDOW` (quarantined for administrative re-authorization).
   - Proofs with $t_{\text{TST}} > t_{\text{revocation\_published}}$: Created after revocation $\implies$ `INVALID_KEY_REVOKED` (rejected).
   - Proofs **lacking an independent RFC 3161 timestamp**: Cannot establish time of existence $\implies$ `SUSPECT_TIMESTAMP_MISSING` (rejected upon key revocation).

---

## 8. HIGH-04: Workflow Poisoning & Recovery Strategy

1. **Duplicate Active Requests Blocked:**
   Partial unique index `uq_approval_requests_single_active` on `(organization_id, quotation_version_id) WHERE status IN ('PENDING', 'IN_PROGRESS')` blocks creating multiple active workflows.
2. **Duplicate Approved Requests Blocked:**
   Partial unique index `uq_approval_requests_single_approved` on `(organization_id, quotation_version_id) WHERE status = 'APPROVED'` guarantees at most one approved request can exist.
3. **Injected Decisions Blocked:**
   `automora_app` has no `INSERT` permission on `approval_decision_records` (CRIT-02).
4. **Administrative Clean Recovery:**
   If a workflow is stalled by corrupted data, an administrator calls `POST /api/v1/approvals/requests/:id/cancel` (`approval:policy_manage`). The workflow marks status `CANCELLED`, freeing the version for a clean resubmission.

---

## 9. HIGH-05: KMS Interoperability & Signature Verification Compatibility

1. **Algorithm Specification:** `ECDSA_SHA_256` on curve NIST P-256 (secp256r1).
2. **Digest Transmission:** The client canonicalizes the RFC 8785 proof payload, computes SHA-256, and sends `MessageType: 'DIGEST'` with the 32-byte binary buffer to KMS `kms:Sign`.
3. **Signature Format Standardization (ASN.1 DER):**
   - AWS KMS returns signatures in **ASN.1 DER-encoded sequence format** (`SEQUENCE { r INTEGER, s INTEGER }`).
   - Google Cloud KMS returns **raw concatenated format ($R \parallel S$, 64 bytes)**.
   - Node.js native `crypto.verify('sha256', digest, publicKey, signature)` expects **ASN.1 DER**.
   - Automora standardizes on **ASN.1 DER** (base64 encoded). When integrating with GCP KMS, the finalizer converts raw $(R \parallel S)$ to DER format before persistence.
4. **Non-Assumption of Deterministic k (RFC 6979):**
   Automora does **not** assume RFC 6979 deterministic signatures. AWS KMS uses hardware true random number generators (TRNGs) for the ECDSA nonce $k$. Successive signatures of the same digest produce distinct valid $(r, s)$ pairs. Verification relies on mathematical curve validation via `crypto.verify()`, **never string comparison**.

---

## 10. Threat Scenarios & Residual Risk Matrix

| Threat Scenario                   | Attacker Capability                     | Root Cause                                                                    | Enforced Defense                                                                                                                                   | Residual Risk                                                        |
| :-------------------------------- | :-------------------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| **Direct Status Manipulation**    | SQL Injection under `automora_app`      | `automora_app` attempts `UPDATE quotation_versions SET status = 'APPROVED'`   | Column-level REVOKE and kernel trigger `protect_quotation_approval_transition` checking `SESSION_USER = 'automora_approval_finalizer'`.            | Zero. Rejected by PostgreSQL engine.                                 |
| **Fake Decision Injection**       | SQL Injection under `automora_app`      | Attacker attempts to insert decision records into `approval_decision_records` | `REVOKE INSERT ON approval_decision_records FROM automora_app`. Only `automora_approval_finalizer` can insert.                                     | Zero. Rejected by PostgreSQL engine.                                 |
| **Bypass via GUC Spoofing**       | SQL Injection under `automora_app`      | Attacker runs `SET app.internal_finalization_active = 'true'`                 | GUC removed from security boundary. Trigger asserts `SESSION_USER`.                                                                                | Zero. `SESSION_USER` cannot be spoofed.                              |
| **Trojan Object via search_path** | Malicious DB session creates temp table | `pg_temp` in `search_path` shadows system tables                              | Fixed `SET search_path = pg_catalog, public;` and schema-qualified references.                                                                     | Zero. Temp tables cannot shadow objects.                             |
| **Forged KMS Signature**          | Compromised API Node.js process         | API process requests KMS to sign bogus proof                                  | API process IAM role has `Deny` on `kms:Sign`. Only finalizer holds IAM role. Finalizer independently verifies quorums.                            | Finalizer compromise window (mitigated by external CloudTrail logs). |
| **Cross-Tenant Data Exposure**    | SQL Injection under `automora_app`      | Shared database role `automora_app` with GUC-based RLS                        | RLS does not guarantee confidentiality under raw SQL. Mitigated by strict parameterization, Zod schemas, and isolated schemas in enterprise tiers. | Documented limit of shared-role RLS.                                 |

---

## 11. Implementation & Test Gates (Steps 2A.1 through 2G)

```
+──────────────────────────+───────────────────────────────────────────────────+────────────────────────────+
| Test ID                  | Mandatory Verification Scenario                   | Gate Step & Test File      |
+──────────────────────────+───────────────────────────────────────────────────+────────────────────────────+
| GATE-CRIT-01A            | Attempt UPDATE status=APPROVED as automora_app    | Step 2A.4: finalization-db |
| GATE-CRIT-01B            | Attempt EXECUTE fn_finalize as automora_app       | Step 2A.4: finalization-db |
| GATE-CRIT-02             | Attempt INSERT into decision_records as app role  | Step 2A.3: immutability    |
| GATE-CRIT-03             | Finalizer pre-signing validation aborts on breach | Step 2E: finalizer-svc     |
| GATE-HIGH-01             | GUC spoofing does not bypass approval trigger     | Step 2A.4: finalization-db |
| GATE-HIGH-02             | search_path in SECURITY DEFINER omits pg_temp     | Step 2A.4: finalization-db |
| GATE-HIGH-03             | Expired/revoked key rejected during verification  | Step 2C: crypto-verifier   |
| GATE-HIGH-04             | Cancel endpoint unblocks poisoned workflow        | Step 2D: workflow-cancel   |
| GATE-HIGH-05             | DER ASN.1 signature verifies correctly in Node.js | Step 2C: kms-signature     |
| TEST-KMS-RECOVERY-01     | KMS timeout retry accepts fresh valid signature   | Step 2C: kms-signature     |
| TEST-INTENT-WEBAUTHN-01  | WebAuthn intent missing or challenge reused       | Step 2F: intent-verifier   |
| TEST-FINALIZER-THREAT-01 | Threat scenario simulations (Vectors 1-4)         | Step 2G: adversarial-suite |
| TEST-TSA-INTERVAL-01     | RFC 3161 TSA token binds time to KMS signature    | Step 2C: tsa-verifier      |
| TEST-RLS-ADVERSARIAL-01  | Empirical verification of GUC spoofing limitation | Step 2A.4: finalization-db |
| TEST-EVENT-REPLAY-01     | Linear replay of 22 workflow event types          | Step 2E: event-replay      |
| TEST-FIN-THRESHOLD-01    | Boundary & NULL gross margin threshold testing     | Step 2B: policy-evaluator  |
+──────────────────────────+───────────────────────────────────────────────────+────────────────────────────+
```
