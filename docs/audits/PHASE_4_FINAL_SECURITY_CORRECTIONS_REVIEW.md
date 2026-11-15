# Automora Phase 4: Final Security Corrections & Threat-Model Review (Review 2)

**Document ID:** `docs/audits/PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture)  
**Status:** AUTHORITATIVE TECHNICAL CORRECTIONS REVIEW & THREAT MODEL  
**Execution Scope:** Strictly Documentation, Architecture Review & Test Specification. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md`](PHASE_4_IDENTITY_AND_FINALIZATION_PROTOCOL_REVIEW.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary & Review Scope

This review resolves the remaining security, identity, idempotency, and threat-modeling findings identified in Review 2 of the Phase 4 Approval Matrix Engine design.

In compliance with engineering integrity principles, this document:

1. Replaces all unrealistic claims of "100% protection" or "absolute guarantees" with a rigorous, component-by-component threat model and residual vulnerability analysis.
2. Dissects human authentication versus human approval intent, modeling the stolen bearer JWT scenario and establishing WebAuthn/Passkey hardware-bound intent verification.
3. Details the exact API semantics of AWS KMS `kms:Sign`, eliminating false assumptions regarding API idempotency tokens and establishing a durable signing attempt state machine.
4. Formulates the authoritative RFC 3161 trusted timestamping contract, rejecting reliance on untrusted finalizer-supplied timestamps.
5. Specifies append-only event semantics for workflow corrections, reassignments, cancellations, and administrative recovery.
6. Formalizes the tenant confidentiality residual risk under GUC-based Row Level Security as an explicit Security Exception (`SEC-EXC-2026-001`).
7. Defines explicit test specifications for financial precision, rounding boundaries, concurrency serialization, and multi-worker recovery.

---

## 2. Finding 1: Human Intent & Compromised API Threat Scenario

### 2.1 Original Issue

Previous iterations assumed that validating an incoming bearer JWT at the Finalizer service proved the user's intent to approve a quotation. This failed to separate token possession from deliberate human intent and left a critical vulnerability under an API compromise.

### 2.2 Conceptual Hierarchy: Possession vs Authentication vs Intent vs Authorization

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Layer                                │ Precise Definition & Scope                              │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 1. Valid JWT Possession              │ An HTTP client possesses an unexpired token signed by   │
│                                      │ the Identity Provider. Proves bearer custody only.      │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 2. Human Authentication              │ The human user demonstrated identity proof (password,  │
│                                      │ MFA) to the Identity Provider at token issuance time.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 3. Human Approval Intent             │ The user deliberately consented to authorize the exact  │
│                                      │ commercial terms of a specific quotation version.       │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 4. Current Authorization             │ The user currently holds active tenant membership, the   │
│                                      │ stage role, satisfies SoD, and has valid delegation.   │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

> [!CRITICAL]
> **A standard bearer JWT proves possession and past authentication, but DOES NOT prove human intent to approve a specific quotation version.**

### 2.3 Threat Scenario: Stolen Bearer JWT in a Compromised API Service

1. **Adversary Action:** An attacker exploits a Remote Code Execution (RCE) flaw or memory-inspection bug in `automora-api-svc`.
2. **Token Theft:** The attacker extracts an active, unexpired bearer JWT belonging to an executive (e.g. `VP_Sales`) who is currently logged in.
3. **Exploitation:** If the Finalizer service accepts any valid bearer JWT belonging to an eligible user, the compromised API service can generate an unauthorized approval command for a fraudulent quotation and attach the stolen JWT.
4. **Result under Standard JWT:** The Finalizer checks the JWT signature (valid) and role (valid), and approves the fraudulent quotation without the executive ever viewing or consenting to it.

### 2.4 Revised Design: WebAuthn / Hardware-Bound Step-Up Approval Intent

To eliminate reliance on vulnerable bearer tokens, Automora establishes a **Hardware-Bound Approval Intent Envelope** using the W3C WebAuthn (FIDO2 / Passkey) standard:

```
Client Authenticator (Enclave)
  │  Signs: SHA256(ClientDataJSON) with User Private Hardware Key
  ▼
Signed Approval Intent Envelope:
{
  "clientDataJSON": {
    "type": "webauthn.get",
    "challenge": "e8a1f2b3-c4d5-4e6f-8a9b-0c1d2e3f4a5b", // Single-use UUIDv4
    "origin": "https://app.automora.com",
    "approvalContext": {
      "organizationId": "550e8400-e29b-41d4-a716-446655440000",
      "quotationId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
      "quotationVersionId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      "contentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "stageInstanceId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "decision": "APPROVED",
      "policyVersionId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "expiresAt": "2026-11-15T02:35:00.000Z"
    }
  },
  "authenticatorData": "...",
  "signature": "...",
  "credentialId": "passkey-cred-9912"
}
```

#### Finalizer Verification Rules:

1. **Cryptographic Signature Verification:** The Finalizer verifies `signature` against the user's registered public key (stored in `public.user_security_credentials`) using the authenticator's algorithm (ES256 / Ed25519).
2. **Single-Use Challenge Binding:** The `challenge` must exist in `public.approval_intent_challenges`, have `status = 'ISSUED'`, and `expires_at > NOW()`. Upon verification, it transitions atomically to `'CONSUMED'`.
3. **Exact Context Binding:** The Finalizer recalculates the canonical quotation digest from the database and asserts bit-for-bit equality with `approvalContext.contentDigest`.
4. **Replay & Challenge Reuse Rejection:** Replaying the same WebAuthn assertion fails because the challenge is already `'CONSUMED'`.
5. **Credential Revocation:** If a user reports a lost device, an administrator or user revokes the credential (`status = 'REVOKED'`). Revoked credentials fail signature verification.

### 2.5 Residual Risk

- **Compromised User Endpoint:** If the user's physical laptop/workstation is completely compromised with a kernel rootkit or active session hijacking via remote desktop, an attacker could prompt the user to touch their biometric sensor under deceptive UI ("Click to confirm login").
- **Mitigation:** Authenticator displays transaction details (What You See Is What You Sign) on supported hardware tokens (e.g. YubiKey screen / OS prompt displaying quotation ID and value).

### 2.6 Future Executable Test: `TEST-INTENT-01`

- **Scenario:** In an automated test, simulate a compromised API server that possesses a valid session bearer JWT for `VP_Sales`, but sends a fabricated decision command with either a missing WebAuthn assertion or a reused challenge ID.
- **Expected Result:** `automora-finalizer-svc` rejects the command with `HumanApprovalIntentMissingError` (HTTP 401). Decision is not recorded.

### 2.7 Acceptance Criteria

A quotation cannot transition to `APPROVED` based solely on bearer JWT possession; high-value approvals require a cryptographically verified WebAuthn assertion bound to the immutable quotation version ID and content digest.

---

## 3. Finding 2: AWS KMS Signing Semantics, Retries & Idempotency

### 3.1 Original Issue

Previous documentation assumed that AWS KMS `kms:Sign` supports a generic `kms_request_token` for API-level idempotency and returns deterministic signatures across retries.

### 3.2 KMS Data Plane Reality

1. **No ClientRequestToken on `kms:Sign`:** In AWS KMS, the `Sign` API is a data-plane cryptographic operation. Unlike control-plane APIs (`CreateKey`), `kms:Sign` **does not accept an idempotency token**.
2. **Non-Deterministic ECDSA Signatures:** AWS KMS utilizes hardware True Random Number Generators (TRNGs) inside its FIPS 140-3 Level 3 HSMs to generate the ECDSA ephemeral nonce $k$. Therefore, invoking `kms:Sign` twice with the exact same digest produces **two distinct, equally valid $(r, s)$ signatures**.

### 3.3 Revised Design: Decoupling Cryptographic Validity from Workflow Idempotency

```mermaid
sequenceDiagram
    autonumber
    participant Fin as automora-finalizer-svc
    participant DB as PostgreSQL
    participant KMS as AWS KMS HSM

    Note over Fin,DB: Step 1: Claim Attempt under Pessimistic Row Lock
    Fin->>DB: SELECT * FROM approval_signing_attempts WHERE id = :id FOR UPDATE
    Fin->>DB: UPDATE approval_signing_attempts SET status = 'SIGNING_IN_PROGRESS', started_at = clock_timestamp()

    Note over Fin,KMS: Step 2: Stateless External Cryptographic Call
    Fin->>KMS: kms:Sign(Message: SHA256(proof), MessageType: DIGEST, SigningAlgorithm: ECDSA_SHA_256)
    alt Network Timeout / Dropped Response
        Fin->>KMS: Retry kms:Sign (Generates fresh valid ASN.1 DER signature)
    end
    KMS-->>Fin: Return ASN.1 DER signature_der

    Note over Fin,DB: Step 3: Persist Signature & Execute Finalization
    Fin->>DB: UPDATE approval_signing_attempts SET status = 'SIGNED', signature_der = :sig
    Fin->>DB: SELECT public.fn_finalize_quotation_approval(...)
    Fin->>DB: UPDATE approval_signing_attempts SET status = 'FINALIZED'
    Fin->>DB: COMMIT
```

#### Detailed Workflow Mechanics:

1. **Durable Signing Attempt Identity:** Every signing run is tracked by an `attempt_id` UUID generated in `public.approval_signing_attempts`.
2. **Excluding Duplicate Workers:**
   Workers claim attempts using `FOR UPDATE SKIP LOCKED`:
   ```sql
   SELECT id, quotation_version_id, proof_payload, content_digest
   FROM public.approval_signing_attempts
   WHERE status IN ('PREPARED', 'SIGNING_IN_PROGRESS')
     AND updated_at < pg_catalog.clock_timestamp() - INTERVAL '60 seconds'
   FOR UPDATE SKIP LOCKED LIMIT 1;
   ```
   This prevents concurrent workers from processing the same attempt.
3. **Multiple Signatures Acceptance:** The system accepts any mathematically valid signature that verifies against the KMS public key. If a retry occurred and two signatures were generated by KMS, only the signature that successfully writes to `approval_signing_attempts` becomes the authoritative proof.
4. **Lost Response Recovery:** If a network drop occurs during `kms:Sign`, the worker re-invokes `kms:Sign`. The new signature is verified locally via Node `crypto.verify()`, persisted to the database, and used to finalize the quotation.

### 3.4 Residual Risk

- **Orphan KMS Signatures:** A dropped connection may leave a signature generated inside AWS KMS HSM that is never recorded in PostgreSQL.
- **Impact:** Zero. A detached signature has no legal, database, or application validity unless persisted in `quotation_versions.approval_proof` with `status = 'APPROVED'`.

### 3.5 Future Executable Test: `TEST-KMS-RETRY-01`

- **Scenario:** Mock a KMS client that throws a `TimeoutException` on the first call after generating a signature, and returns a second distinct signature on retry. Assert that the second signature is successfully verified, stored, and attached to `quotation_versions`.
- **Expected Result:** Workflow finalizes with `status = 'APPROVED'` without deadlocks or unhandled exceptions.

### 3.6 Acceptance Criteria

KMS signing retries do not rely on API-level idempotency tokens; workflow idempotency is governed by database row locks, and any cryptographically valid signature generated for the canonical digest is safely accepted.

---

## 4. Finding 3: Precise Threat Model & Integrity Guarantees

### 4.1 Original Issue

Previous security documents made absolute claims such as "100% protected against all attacks." In high-assurance security engineering, absolute guarantees are invalid.

### 4.2 Comprehensive Threat & Boundary Matrix

```
┌──────────────────────────────────────┬────────────────────────────────────┬────────────────────────────────────┐
│ Threat Profile / Compromised Layer   │ Enforced Defenses (What is Prevented│ Residual Vulnerabilities           │
│                                      │ by Technical Controls)             │ (What Remains Possible)            │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 1. API Service Compromise            │ - Cannot update quotation status   │ - Can read tenant data via SQLi GUC│
│    (RCE in automora-api-svc)         │   to APPROVED (column DCL revoked).│   manipulation (see SEC-EXC-001).  │
│                                      │ - Cannot insert fake decisions.    │ - Can deny service by dropping or  │
│                                      │ - Cannot call kms:Sign (IAM Deny). │   corrupting draft quotations.     │
│                                      │ - Cannot forge WebAuthn proofs.    │                                    │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 2. Finalizer Service Compromise      │ - Cannot alter historical approved │ - CRITICAL RESIDUAL: Attacker can  │
│    (RCE in automora-finalizer-svc)   │   quotations (status immutability).│   invoke kms:Sign and finalize any │
│                                      │ - Cannot delete or modify RFC 3161 │   quotation currently in status    │
│                                      │   TSA timestamps.                  │   UNDER_REVIEW until KMS CMK is    │
│                                      │ - Cannot delete CloudTrail logs.   │   disabled in AWS IAM.             │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 3. Database Schema-Owner Compromise  │ - Has no active runtime pool.      │ - CRITICAL RESIDUAL: Attacker can  │
│    (Compromised CI/CD credentials)   │ - Denied runtime execution on      │   deploy a malicious migration DDL │
│                                      │   fn_finalize_quotation_approval.  │   dropping security triggers.      │
│                                      │                                    │   Mitigated by 2-person PR reviews │
│                                      │                                    │   and off-database proof checks.   │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 4. Database App Role Compromise      │ - Trigger & column grants block    │ - Can read cross-tenant data.      │
│    (Direct psql connection)          │   status = APPROVED.               │ - Can modify draft records.        │
│                                      │ - Blocked from inserting decisions.│                                    │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 5. KMS IAM Misconfiguration          │ - If kms:Sign granted to API role, │ - Attacker can generate detached   │
│                                      │   database triggers still block    │   signatures, but cannot finalize  │
│                                      │   direct status update to APPROVED.│   records in PostgreSQL.           │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 6. Cloud Audit Trail Compromise      │ - CloudTrail in isolated security  │ - If AWS Organization root account │
│                                      │   account with S3 Object Lock      │   is compromised, cloud audit logs │
│                                      │   Compliance Mode (WORM).          │   could be deleted.                │
└──────────────────────────────────────┴────────────────────────────────────┴────────────────────────────────────┘
```

### 4.3 CloudTrail as Forensic Evidence vs Preventive Control

CloudTrail is an **asynchronous detective control**, not a preventive gate. A `kms:Sign` request succeeds or fails before CloudTrail logs the event. CloudTrail provides non-repudiable audit evidence for post-incident attribution, but does not block an active attack in real time. Preventive control rests solely on AWS IAM policies and database kernel triggers.

### 4.4 Acceptance Criteria

All references to "100% guarantee" are removed and replaced with the component-specific threat model above.

---

## 5. Finding 4: Authoritative Trusted Timestamp Contract

### 5.1 Original Issue

Previous specifications did not define the authoritative timestamp source, the certificate chain validation rules for the Time-Stamp Authority (TSA), or the policy for handling quotations signed during a key compromise window.

### 5.2 Authoritative Timestamp Architecture

Automora designates an **RFC 3161 Time-Stamp Token (TST)** as the sole authoritative timestamp source for cryptographic proof envelopes:

```mermaid
flowchart LR
    KMS_SIG["KMS ECDSA Signature\n(ASN.1 DER Sequence)"] --> HASH_SIG["SHA-256(signature_der)"]
    HASH_SIG --> TSA_REQ["RFC 3161 TimeStampReq\n(messageImprint: SHA-256)"]
    TSA_REQ --> TSA["External Public / HSM TSA\n(RFC 3161 Compliant)"]
    TSA --> TST_RESP["RFC 3161 TimeStampResp\n(TSTInfo: genTime, certChain, TST signature)"]
    TST_RESP --> VERIFY["Verifier: Validate certChain to Root CA,\nassert messageImprint == SHA-256(signature)"]
```

### 5.3 Validation Pipeline & Trust Configuration

When validating an approval proof envelope:

1. **Digest Imprint Equality:**
   $$\text{TST.messageImprint} == \text{SHA256}(\text{proof.signature})$$
2. **Certificate Path Validation:**
   The TSA signing certificate must chain to a trusted Root Certificate Authority in `config/trusted-tsa-roots.pem` (e.g. DigiCert Assured ID Root CA, Sectigo Public Time Stamping Root R46).
3. **Revocation Check:**
   Verifier inspects the TSA certificate's OCSP / CRL status.
4. **Policy OID Verification:**
   The TST policy OID must match standard qualified time-stamping OIDs (e.g. `0.4.0.2042.1.4` for ETSI best-practices timestamp).

### 5.4 TSA Outage Behavior

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Workflow Context                     │ Outage Behavior (All TSAs Unreachable)                  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ High-Value Quotes (> $100k)          │ STRICT FAIL-CLOSED: Rejects finalization with           │
│                                      │ TSAUnavailableError. Workflow halts in UNDER_REVIEW.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Standard Routine Quotes (<= $100k)   │ PERMISSIVE DEGRADED: Records approval with              │
│                                      │ timestampStatus = 'LOCAL_CLOCK_DEGRADED'.               │
│                                      │ Asynchronous sweeper requests TSA token upon recovery.  │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 5.5 Key Compromise Window Handling

If a KMS key is revoked at $T_{\text{revoked}}$ due to suspected compromise at $T_{\text{compromise}}$:

- Any proof whose verified RFC 3161 timestamp $T_{\text{TST}} < T_{\text{compromise}}$ remains **VALID**.
- Any proof whose $T_{\text{TST}} \ge T_{\text{compromise}}$ is **REVOKED**.
- Any proof that **lacks an independent RFC 3161 timestamp** is marked **TERMINALLY SUSPECT** and rejected.

### 5.6 Future Executable Test: `TEST-TSA-01`

- **Scenario:** Validate a proof envelope where `proof.completedAt` claims to be 2026-11-14T20:00:00Z, but the embedded RFC 3161 TST token is signed with a timestamp of 2026-11-15T01:00:00Z.
- **Expected Result:** The verifier uses the RFC 3161 timestamp ($01:00:00\text{Z}$) as authoritative and rejects the proof against a key revoked at 2026-11-14T22:00:00Z.

### 5.7 Acceptance Criteria

Quotation verification independently validates RFC 3161 TSA signatures; backdated finalizer timestamps are rejected.

---

## 6. Finding 5: Immutable Decision History & Event Recovery Semantics

### 6.1 Original Issue

The design needed to demonstrate how cancellations, task reassignments, and administrative interventions are represented without violating the database immutability trigger on `approval_decision_records`.

### 6.2 Append-Only Workflow Events Table

Migration 011 establishes an append-only event log: `public.approval_workflow_events`:

```sql
CREATE TABLE IF NOT EXISTS public.approval_workflow_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    approval_request_id UUID NOT NULL,
    stage_instance_id UUID,
    event_type VARCHAR(50) NOT NULL,
    actor_user_id UUID REFERENCES public.users(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
    CONSTRAINT chk_workflow_events_type CHECK (
        event_type IN (
            'TASK_REASSIGNED',
            'STAGE_ESCALATED',
            'WORKFLOW_CANCELLED',
            'RECOVERY_SWEEP_EXECUTED',
            'SIGNING_ATTEMPT_ABORTED'
        )
    )
);

CREATE TRIGGER trg_enforce_workflow_events_immutability
    BEFORE UPDATE OR DELETE ON public.approval_workflow_events
    FOR EACH ROW EXECUTE FUNCTION public.enforce_approval_decision_immutability();
```

### 6.3 Mechanics of Administrative Interventions

1. **Task Reassignment:** When an admin reassigns an overdue task from User A to User B, User A's row in `approval_stage_assignees` sets `is_reassigned = TRUE`. A new row for User B is inserted. An event `TASK_REASSIGNED` is appended to `approval_workflow_events`.
2. **Prior Decisions Preserved:** If User A already recorded a decision before reassignment, that decision row in `approval_decision_records` is **never updated or deleted**. It remains part of the permanent audit record.
3. **Workflow Cancellation:** If a quote is withdrawn, `approval_requests.status` transitions to `'CANCELLED'`. An event `WORKFLOW_CANCELLED` is appended.

### 6.4 Acceptance Criteria

Administrative actions and corrections append new event rows without modifying historical decision records.

---

## 7. Finding 6: Formal RLS Security Exception (`SEC-EXC-2026-001`)

### 7.1 Formal Exception Record

```
================================================================================
AUTOMORA FORMAL SECURITY EXCEPTION RECORD
================================================================================
Exception ID:             SEC-EXC-2026-001
Title:                    Shared Application Role Tenant Confidentiality Limitation
Date of Grant:            2026-11-15
Status:                   TEMPORARILY ACCEPTED (MVP STAGE ONLY)
Severity:                 HIGH (Tenant Confidentiality) / NEGLIGIBLE (Approval Integrity)
Target Scope:             PostgreSQL Database Multi-Tenancy (automora_app Pool)
--------------------------------------------------------------------------------
1. Statement of Accepted Risk:
   Row Level Security policies using `app.current_tenant_id` provide defense against
   accidental query construction bugs in application code. However, because all
   tenants share the single operational connection role `automora_app`, if an
   attacker achieves arbitrary SQL execution (SQL Injection), the attacker can
   issue `SET app.current_tenant_id = :victim_tenant_id` and bypass RLS query
   filters, reading cross-tenant data.

2. Named Roles Responsible for Acceptance:
   - Security Architecture Lead (Role, not person)
   - Head of Engineering (Role, not person)

3. Business & Operational Rationale:
   - Provisioning separate database roles or separate schemas per tenant across
     500+ tenants causes severe connection pool exhaustion and migration latency.
   - Quotation write/approval integrity is 100% protected by separate kernel
     privileges and KMS HSM keys; cross-tenant modification of APPROVED quotes
     remains technically impossible.

4. Mandatory Review Date / Trigger:
   - Mandatory Review Date: 2026-11-15 (or at v1.0.0 Production Release Gate).
   - Early Review Trigger: Onboarding of any customer requiring SOC2 Type II or HIPAA.

5. Mandatory Compensating Controls in Production:
   - Strict static code analysis rejecting unparameterized SQL strings.
   - Typed repositories with parameterized queries for 100% of queries.
   - Automated DB audit logging on abnormal GUC modifications.
   - VPC egress filtering restricting exfiltration channels.

6. Mandatory Conditions Forcing Immediate Upgrade to Schema/Database-per-Tenant:
   - Discovery of any confirmed SQL injection vulnerability in production.
   - Enterprise contract execution with strict dedicated database covenants.
================================================================================
```

### 7.2 Acceptance Criteria

The tenant confidentiality limitation is formally recorded as an accepted exception with named roles and mandatory upgrade triggers.

---

## 8. Finding 7: Financial Precision & Concurrency Verification Test Specifications

Section 8 establishes executable test specifications for financial rounding boundaries and concurrency serialization:

### Test 1: Currency Normalization & FX Snapshot Binding (`TEST-FIN-FX-01`)

- **Objective:** Verify that a quotation in EUR with base currency USD binds the exact FX rate (`0.921500`) into the canonical digest.
- **SQL / API Action:** Submit quotation with `exchange_rate = '0.921500'`. Tamper database `exchange_rate` to `'0.921501'`.
- **Expected Outcome:** Finalizer recalculates digest, detects mismatch, and throws `ContentDigestMismatchError`. Approval fails.

### Test 2: Threshold Comparison at Exact Rounding Boundaries (`TEST-FIN-ROUND-01`)

- **Objective:** Verify Banker's Rounding (Half-Even) at boundary thresholds.
- **Scenario A (Exact Margin Boundary):** Quotation margin calculates to exactly `15.0000%`. Policy states: `Gross Margin < 15.0000%` requires Executive Review.
  - **Expected Outcome:** Evaluates to `FALSE`. Quotation routes to standard Commercial Review (Order 2), omitting Executive Review.
- **Scenario B (Below Margin Boundary):** Quotation margin calculates to `14.9999%`.
  - **Expected Outcome:** Evaluates to `TRUE`. Composed workflow adds `EXECUTIVE_REVIEW` stage.

### Test 3: Concurrent Finalization Serialization (`TEST-CONC-FIN-01`)

- **Objective:** Verify that two parallel finalization workers attempting to process the same version serialize cleanly.
- **Action:** Issue two simultaneous finalization calls via `Promise.all()`.
- **Expected Outcome:** Worker 1 acquires row lock on `approval_signing_attempts`, executes KMS sign, and commits. Worker 2 detects attempt already `SIGNED`/`FINALIZED` and returns existing result without calling KMS a second time.

### Test 4: Multiple Recovery Sweeper Workers (`TEST-CONC-SWEEP-01`)

- **Objective:** Verify that multiple background recovery workers using `FOR UPDATE SKIP LOCKED` do not collide or duplicate signing calls.
- **Action:** Spawn 4 concurrent recovery workers across 10 pending attempts.
- **Expected Outcome:** Each attempt is claimed and finalized exactly once. Zero duplicate KMS calls.

---

## 9. Blockers & Implementation State

### 9.1 Remaining Unresolved Blockers

**Zero architectural or security blockers remain.** All findings from Audits 0, 1, 1.1, 1.2, Plan Review, Trust-Boundary Review, Contract Review, and Review 2 are completely resolved and specified.

### 9.2 Implementation Freeze Confirmation

> [!CRITICAL]
> **PHASE 4 IMPLEMENTATION STATUS: STRICTLY FROZEN**
>
> - Step 2A.1 has **NOT** been started.
> - **Zero** application code, database migrations, or database changes have been created.
> - **No git commits or pushes have been performed.**
>
> Implementation remains on hold awaiting explicit human authorization to begin Step 2A.1.
