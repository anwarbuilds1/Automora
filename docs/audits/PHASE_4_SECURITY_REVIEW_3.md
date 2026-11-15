# Automora Phase 4: Security Review 3 — Protocol Correctness & Final Acceptance

**Document ID:** `docs/audits/PHASE_4_SECURITY_REVIEW_3.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture)  
**Status:** AUTHORITATIVE TECHNICAL CORRECTIONS & PROTOCOL SPECIFICATION  
**Execution Scope:** Strictly Documentation, Architecture Review & Test Specification. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md`](PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_WORKFLOW_SPEC.md`](../04-domain/APPROVAL_WORKFLOW_SPEC.md)
- [`IMPLEMENTATION_STATE.md`](../11-ai-development/IMPLEMENTATION_STATE.md)

---

## 1. Executive Summary & Review Scope

This document provides the authoritative resolution of the remaining technical inaccuracies, protocol inconsistencies, and threat-modeling gaps identified in Review 3 of the Phase 4 Approval Matrix Engine design.

In adherence to strict security engineering and distributed systems invariants:

1. **KMS Lost-Response Recovery Protocol:** Eliminates false claims regarding AWS KMS request-ID signature retrieval. Explicitly decouples physical KMS signing operations, durable database signing attempts, persisted signatures, and finalized proof records. Establishes the `OUTCOME_UNKNOWN` state, worker leasing, supervised retries, and orphan signature reconciliation.
2. **WebAuthn Protocol Correctness:** Replaces ambiguous string concatenation with RFC 8785 JSON Canonicalization Scheme (JCS) domain-separated hashing. Establishes complete verification rules (type, challenge, origin, RP ID hash, UV flag), single-use challenge consumption, credential revocation, and What-You-See-Is-What-You-Sign (WYSIWYS) display requirements. Explicitly clarifies passkey sync and user verification realities.
3. **Comprehensive Finalizer Threat Model:** Formally classifies AWS CloudTrail as an asynchronous detective control (never preventive). Models 4 distinct compromise scenarios (Process, DB credentials, KMS IAM credentials, Combined) with exact attacker capabilities, preventative controls, detective controls, and residual risks. Clarifies the division of responsibility between the database relational engine and the Node.js cryptographic verifier.
4. **RFC 3161 Trusted Timestamp Semantics:** Corrects timestamp validation semantics ($t_{\text{sig}} \le t_{\text{TST}}$), defining the exact behavior for key compromise intervals, the treatment of signatures timestamped inside that interval, and the mandatory rejection of untimestamped signatures upon key revocation.
5. **Adversarial RLS Verification & Exception Governance:** Corrects `TEST-RLS-ADVERSARIAL-01` to demonstrate empirical GUC spoofing under `automora_app`. Formalizes `SEC-EXC-2026-001` as `DRAFT_PENDING_EXECUTIVE_APPROVAL` with named governance authorities (CISO, CTO), review expiry, and mandatory production deployment restrictions.
6. **Exhaustive Append-Only Workflow Event Model:** Defines all 22 state transitions and event types, aggregate sequence numbers, monotonic event ordering, idempotency keys, pessimistic/optimistic concurrency control, and deterministic event replay projections.
7. **Financial Threshold Correctness & Precision:** Strictly aligns approval policy evaluation with the Phase 3 `QuotationMath` contract (internal scale 8 BigInt, Banker's Rounding Half-Even). Formulates currency normalization via frozen exchange-rate snapshots, currency-specific minor units (JPY 0, USD 2, KWD 3 decimals), exact boundary comparison operators, and fail-safe handling for undefined/null gross margins.

---

## 2. Finding 1: KMS Lost-Response Recovery & Signing State Machine

### 2.1 Distinction of Counts in Distributed Cryptographic Signing

In a distributed architecture communicating with AWS KMS over HTTP/TLS, physical API calls and database commits diverge during failures. The system explicitly tracks and distinguishes four separate quantities:

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Metric / Entity                      │ Definition & Cardinality Invariant                      │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 1. KMS Signing Operations            │ Number of physical HTTP POST requests to AWS KMS        │
│    (N_kms_ops)                       │ kms:Sign executed by HSMs. May be >= 1 due to retries.  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 2. Durable Signing Attempts          │ Number of rows in public.approval_signing_attempts.     │
│    (N_signing_attempts)              │ Each worker claim or recovery sweep allocates 1 row.    │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 3. Persisted Signatures              │ Number of valid ASN.1 DER ECDSA signatures recorded in  │
│    (N_persisted_signatures)          │ approval_signing_attempts.signature_der across attempts.│
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 4. Finalized Proof Records           │ STRICT INVARIANT: Exactly 0 or 1 per approval request   │
│    (N_finalized_proofs)              │ and quotation version. Enforced by database UNIQUE      │
│                                      │ constraint on approval_proof_records.                   │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 2.2 AWS KMS Data-Plane Reality: No Signature Query by Request ID

> [!CRITICAL]
> **AWS KMS has no API to query or retrieve past signatures by `RequestId`.**
>
> The AWS KMS `Sign` operation is a stateless cryptographic transformation. AWS KMS CloudTrail events record metadata (`KeyArn`, `SigningAlgorithm`, `MessageType`, `eventTime`, `requestId`), but **never record the cryptographic signature bytes**. If a client dispatches `kms:Sign` and the network socket drops before the HTTP response body is parsed, the generated signature is **permanently unretrievable from AWS**.

### 2.3 Signing Attempt Lifecycle & `OUTCOME_UNKNOWN` State

To prevent deadlocks and safely reconcile lost responses, `public.approval_signing_attempts` enforces a 7-state lifecycle:

```mermaid
stateDiagram-v2
    [*] --> PREPARED: Worker creates attempt row
    PREPARED --> SIGNING_DISPATCHED: Worker claims attempt with lease
    SIGNING_DISPATCHED --> SIGNED: kms:Sign returns signature_der
    SIGNING_DISPATCHED --> OUTCOME_UNKNOWN: Network timeout / socket drop / HTTP 5xx
    SIGNING_DISPATCHED --> FAILED_TERMINAL: KMS returns 4xx (AccessDenied, KeyDisabled)
    OUTCOME_UNKNOWN --> SIGNING_DISPATCHED: Supervised retry acquires fresh lease
    OUTCOME_UNKNOWN --> SUPERSEDED_ORPHAN: Sweeper detects another attempt finalized proof
    SIGNED --> FINALIZED: fn_finalize_quotation_approval succeeds
    SIGNED --> SUPERSEDED_ORPHAN: Another worker finalized proof first
    FINALIZED --> [*]
    SUPERSEDED_ORPHAN --> [*]
    FAILED_TERMINAL --> [*]
```

#### Complete State Definitions:

1. **`PREPARED`:** Attempt initialized by the finalizer service with the canonical RFC 8785 content digest and proof payload. No external network call dispatched yet.
2. **`SIGNING_DISPATCHED`:** Worker acquired row lease (`leased_by_worker_id`, `lease_expires_at = clock_timestamp() + INTERVAL '30 seconds'`) and dispatched the HTTP request to AWS KMS.
3. **`OUTCOME_UNKNOWN`:** Network timeout occurred, TCP socket closed prematurely, or HTTP 500/503 returned. The finalizer cannot know whether the KMS HSM executed the signature or aborted before processing.
4. **`SIGNED`:** Signature payload successfully received over TLS, parsed as ASN.1 DER, and verified locally via `crypto.verify()`. Pending final database commit.
5. **`FINALIZED`:** Signature committed to `approval_proof_records` via `public.fn_finalize_quotation_approval()`, and `quotation_versions.status` updated to `APPROVED`.
6. **`SUPERSEDED_ORPHAN`:** Valid signature received late or generated on a retried attempt after the quotation version was already finalized by an earlier or parallel attempt. Preserved strictly for cryptographic audit reconciliation.
7. **`FAILED_TERMINAL`:** Non-retryable error (e.g. AWS KMS `DisabledException`, `AccessDeniedException`, malformed digest). Halts automatic retries.

### 2.4 Worker Leasing, Supervised Retries & Multiple Signature Acceptance

1. **Worker Leasing with `SKIP LOCKED`:**
   ```sql
   SELECT id, approval_request_id, quotation_version_id, proof_payload, canonical_digest
   FROM public.approval_signing_attempts
   WHERE status IN ('PREPARED', 'OUTCOME_UNKNOWN')
     AND (lease_expires_at IS NULL OR lease_expires_at < pg_catalog.clock_timestamp())
   ORDER BY created_at ASC
   LIMIT 1
   FOR UPDATE SKIP LOCKED;
   ```
2. **Supervised Retry Execution:**
   - When claiming an `OUTCOME_UNKNOWN` attempt whose lease has expired, the worker first checks whether `approval_proof_records` already contains a finalized proof for that `approval_request_id`.
   - If a finalized proof exists: The attempt transitions to `SUPERSEDED_ORPHAN`.
   - If no proof exists: The worker updates the attempt row (`status = 'SIGNING_DISPATCHED'`, `lease_expires_at = pg_catalog.clock_timestamp() + INTERVAL '30 seconds'`) and dispatches a fresh `kms:Sign` request.
3. **Multiple Valid Signatures for the Same Digest:**
   - Because AWS KMS uses hardware True Random Number Generators (TRNGs) inside HSMs for the ECDSA nonce $k$, successive calls generate distinct, equally valid $(r, s)$ signatures:
     $$\text{Sig}_1 = (r_1, s_1), \quad \text{Sig}_2 = (r_2, s_2), \quad \text{Sig}_1 \ne \text{Sig}_2$$
   - The system accepts any mathematically valid signature verifying against the authoritative KMS public key.
   - Database constraint `UNIQUE (approval_request_id)` on `public.approval_proof_records` strictly enforces that **only one signature is ever finalized**.
4. **Late-Response & Orphan Signature Handling:**
   - If a slow worker finally receives a delayed response from a previous timed-out call:
   - It begins a transaction, checks `approval_proof_records`.
   - If finalized: It records the late signature in `approval_signing_attempts` with `status = 'SUPERSEDED_ORPHAN'` and logs an informational audit event. It does **not** alter the finalized quotation.

---

## 3. Finding 2: WebAuthn Protocol Correctness & Intent Binding

### 3.1 Replacement of Ambiguous String Concatenation with RFC 8785 JCS Hashing

Raw string concatenation (e.g. `"automora:" + orgId + ":" + ...`) is vulnerable to delimiter collision and parsing ambiguity. Automora strictly standardizes on **RFC 8785 JSON Canonicalization Scheme (JCS)** with a domain-separated cryptographic schema.

#### Canonical Approval Intent Schema:

```json
{
  "domain": "automora.approval.intent.v1",
  "organizationId": "550e8400-e29b-41d4-a716-446655440000",
  "quotationId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "quotationVersionId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "contentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "stageInstanceId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "decision": "APPROVED",
  "policyVersionId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "serverNonce": "Mzg1OGE0OGUtYTMwOS00YWI5LWJkYTgtYzg2NDJkZDFhOTYy",
  "expiresAt": "2026-11-15T02:35:00.000Z"
}
```

The WebAuthn `challenge` presented to the browser `navigator.credentials.get()` is computed deterministically as:

$$\text{WebAuthn Challenge} = \text{base64url}\Big(\text{SHA-256}\big(\text{RFC8785\_Canonicalize}(\text{ApprovalIntentPayload})\big)\Big)$$

### 3.2 Complete Verification Protocol

Upon receiving the WebAuthn assertion envelope, `automora-finalizer-svc` executes the following verification pipeline:

1. **Atomic Single-Use Challenge Consumption:**
   ```sql
   UPDATE public.approval_step_up_challenges
   SET status = 'CONSUMED', consumed_at = pg_catalog.clock_timestamp()
   WHERE id = :challenge_id
     AND status = 'ISSUED'
     AND expires_at > pg_catalog.clock_timestamp()
   RETURNING *;
   ```
   If zero rows are updated, the request is immediately rejected with `ChallengeExpiredOrReusedError`. This guarantees protection against concurrent replay attacks.
2. **Client Data JSON Verification:**
   - Parse `clientDataJSON`.
   - Verify `clientDataJSON.type === "webauthn.get"`.
   - Verify `clientDataJSON.challenge === expectedChallenge`.
   - Verify `clientDataJSON.origin === process.env.EXPECTED_ORIGIN` (e.g. `https://app.automora.com`).
3. **Authenticator Data Verification:**
   - Verify `authenticatorData.length >= 37`.
   - Compute `SHA256(rpId)` (e.g. `rpId = "automora.com"`) and assert bit-for-bit equality with `authenticatorData[0..31]`.
   - Inspect flags byte (`authenticatorData[32]`):
     - **User Present (UP) Flag (Bit 0):** MUST be `1` (`flags & 0x01 !== 0`).
     - **User Verified (UV) Flag (Bit 2):** MUST be `1` (`flags & 0x04 !== 0`).
4. **Cryptographic Signature Verification:**
   - Retrieve registered public key from `public.user_security_credentials` matching `credentialId`.
   - Verify `status = 'ACTIVE'`. If `'REVOKED'`, reject with `CredentialRevokedError`.
   - Verify ECDSA/Ed25519 signature over:
     $$\text{Verification Payload} = \text{authenticatorData} \mathbin{\Vert} \text{SHA-256}(\text{clientDataJSON})$$
5. **Context Binding Check:**
   - Verify `organizationId`, `quotationVersionId`, and `contentDigest` match the target database records.

### 3.3 Reality Clarifications: Passkeys, User Verification & Commercial Intent

1. **Passkeys Are Not Necessarily Hardware-Bound:** Standard FIDO2/Passkey credentials may be synced across user devices via Apple iCloud Keychain, Google Password Manager, or 1Password. If enterprise policy requires non-exportable physical tokens (e.g. YubiKey 5 FIPS), the registration policy must specify `authenticatorAttachment: 'cross-platform'` and validate the authenticator's AAGUID against the FIDO Alliance Metadata Service (MDS).
2. **User Verification Is Not Necessarily Biometric:** The WebAuthn UV flag (`0x04`) signifies that the local authenticator performed verification. Depending on the device and platform, this may be a device PIN, password, or biometric sensor (TouchID, FaceID). The server cannot distinguish PIN verification from biometric match.
3. **WebAuthn Does Not Guarantee Commercial Comprehension:** A cryptographic assertion over a hash proves that the user interacted with an authenticator. It does not prove that the user understood multi-currency pricing, warranty risk clauses, or margin rollups.

### 3.4 What-You-See-Is-What-You-Sign (WYSIWYS) Interface Contract

Before invoking `navigator.credentials.get()`, the Automora frontend must render an unavoidable commercial confirmation modal displaying:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   COMMERCIAL APPROVAL COMMITMENT                       │
├────────────────────────────────────────────────────────────────────────┤
│ Quotation Reference:    QT-2026-0042 Rev 2                             │
│ Customer Legal Entity:  AZtec Automation Solutions Pvt Ltd             │
│ Currency & Net Total:   USD 245,500.00                                 │
│ Base Subtotal:          USD 280,000.00                                 │
│ Project Discount:       12.32% (USD 34,500.00)                         │
│ Outbound Freight:       USD 0.00 (Ex-Works)                            │
│ Statutory Tax:          USD 0.00 (Tax Exempt / Export)                 │
│ Calculated Gross Margin:14.20% (USD 34,861.00)                         │
├────────────────────────────────────────────────────────────────────────┤
│ Triggered Policies:                                                    │
│  - RULE-01: Total net value exceeds USD 100,000.00                     │
│  - RULE-03: Gross margin (14.20%) falls below floor threshold (15.00%) │
├────────────────────────────────────────────────────────────────────────┤
│ LEGAL NOTICE:                                                          │
│ By confirming with your passkey, you legally authorize Automora to     │
│ dispatch this quotation. This action is permanently cryptographically   │
│ signed, timestamped, and irreversible.                                 │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Finding 3: Comprehensive Finalizer Threat Model & Boundary Verification

### 4.1 CloudTrail Classification: Detective Only

> [!IMPORTANT]
> **AWS CloudTrail is 100% detective and forensic.**
>
> CloudTrail streams event logs asynchronously to S3. It does not inspect `kms:Sign` parameters in real time and cannot block an unauthorized signing request. Preventative security relies strictly on AWS IAM policy evaluation, VPC network boundaries, and database engine privileges.

### 4.2 Comprehensive Component Compromise Matrix

```
┌──────────────────────────────────────┬────────────────────────────────────┬────────────────────────────────────┐
│ Compromise Scenario                  │ Preventative Technical Controls    │ Detective Technical Controls       │
│                                      │ (What Is Blocked)                  │ (What Is Alerted / Logged)         │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 1. Finalizer Process Compromise      │ - Immutability trigger blocks      │ - CloudTrail records all kms:Sign  │
│    (RCE in container)                │   altering already APPROVED rows.  │   calls with IP, time, and digest. │
│                                      │ - Cannot modify RFC 3161 TSA       │ - SIEM alerts on unexpected signing│
│                                      │   timestamps.                      │   volume or non-whitelisted quotes.│
│                                      │ - Scope restricted to UNDER_REVIEW.│                                    │
│                                      │ RESIDUAL: Can finalize any active  │                                    │
│                                      │ quotation currently UNDER_REVIEW.  │                                    │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 2. Finalizer DB Credentials Stolen   │ - Cannot call kms:Sign (requires   │ - Database connection audit logs   │
│    (automora_approval_finalizer)     │   AWS IAM SigV4 role).             │   source IP outside container VPC. │
│                                      │ - fn_finalize aborts on null proof │ - Relational error 22000 logged    │
│                                      │   or invalid proofSchema.          │   on malformed proof payloads.     │
│                                      │ RESIDUAL: Attacker can insert fake │                                    │
│                                      │ decisions into decision_records.   │                                    │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 3. Finalizer KMS IAM Role Stolen     │ - Cannot update quotation_versions │ - CloudTrail records detached      │
│    (AutomoraFinalizerRole)           │   status to APPROVED (PostgreSQL   │   signing operations.              │
│                                      │   blocks role).                    │ - Anomaly alerts fire on KMS calls │
│                                      │ RESIDUAL: Attacker can generate    │   originating outside AWS VPC.     │
│                                      │ detached signatures in memory.     │                                    │
├──────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 4. Combined Compromise               │ - Cannot modify already APPROVED   │ - CloudTrail WORM audit logs       │
│    (Process + DB + IAM)              │   quotations (kernel immutability).│   in isolated AWS account.         │
│                                      │ - Cannot forge RFC 3161 TSA token. │ - Disabling KMS CMK in IAM halts   │
│                                      │ RESIDUAL: Can forge approval on any│   all platform signing instantly.  │
│                                      │ pending quotation.                 │                                    │
└──────────────────────────────────────┴────────────────────────────────────┴────────────────────────────────────┘
```

### 4.3 Verification of Database Stored Function Cryptographic Capabilities

> [!CRITICAL]
> **PostgreSQL does NOT natively verify ECDSA NIST P-256 signatures.**
>
> The standard `pgcrypto` extension supports symmetric encryption, HMAC, and RSA/OpenPGP keys, but does **not** implement arbitrary NIST P-256 elliptic-curve verification.
>
> Therefore, `public.fn_finalize_quotation_approval()` **relies on the Finalizer service** for cryptographic curve validation. The database function verifies:
>
> 1. Caller identity: `pg_catalog.session_user = 'automora_approval_finalizer'`.
> 2. Relational invariants: `approval_requests.status = 'APPROVED'`, `content_digest` equality.
> 3. Proof envelope completeness: Non-null `signature`, `keyId`, `algorithm`.
>
> Cryptographic signature verification (`crypto.verify`) is executed in Node.js before database finalization is called.

---

## 5. Finding 4: RFC 3161 Trusted Timestamps & Key Compromise Windows

### 5.1 Correct RFC 3161 Time Semantics

An RFC 3161 Time-Stamp Token (TST) proves that a given byte sequence existed **at or before** the timestamp generation time:

$$t_{\text{signature\_creation}} \le t_{\text{TST}}$$

A timestamp **does not prove** that the signature was created before the start of a key compromise window if the compromise began prior to timestamp generation.

```
Time Axis ──────────────────────────────────────────────────────────────────────────►
            │                                 │                          │
            ▼                                 ▼                          ▼
     t_compromise_start                     t_TST               t_revocation_published
            │                                 │                          │
            └─────── Compromise Window ───────┴──────────────────────────┘
```

If an attacker extracts the private KMS key at $t_{\text{compromise\_start}}$, any signature created by the attacker and submitted to an RFC 3161 TSA at $t_{\text{TST}}$ will receive a valid, trusted timestamp. Because $t_{\text{TST}} > t_{\text{compromise\_start}}$, the timestamp **cannot distinguish legitimate signatures from forged signatures**.

### 5.2 Compromise Window Policy & Classification Rules

When a signing key is revoked in the `KeyRevocationRegistry` with compromise window $[t_{\text{compromise\_start}}, t_{\text{revocation\_published}}]$:

1. **Pre-Compromise Proofs ($t\_{\text{TST}} < t\_{\text{compromise\_start}}$):**
   - **Classification:** `VALID`.
   - The RFC 3161 timestamp mathematically proves the signature existed prior to any key leakage.
2. **Window Proofs ($t\_{\text{compromise\_start}} \le t\_{\text{TST}} \le t\_{\text{revocation\_published}}$):**
   - **Classification:** `SUSPECT_KEY_COMPROMISE_WINDOW`.
   - The proof cannot be cryptographically trusted. Quotations are quarantined and require manual administrative and commercial re-authorization.
3. **Post-Revocation Proofs ($t\_{\text{TST}} > t\_{\text{revocation\_published}}$):**
   - **Classification:** `INVALID_KEY_REVOKED`.
   - Terminally rejected.
4. **Missing or Invalid Timestamp Tokens:**
   - **Classification:** `SUSPECT_TIMESTAMP_MISSING`.
   - If a quotation proof lacks a valid RFC 3161 TST, it cannot establish its creation time. Upon key revocation, all untimestamped proofs signed by that key are marked `TERMINALLY_UNVERIFIED`.

### 5.3 Technical Timestamp Validation Pipeline

```mermaid
flowchart TD
    TST["RFC 3161 TimeStampToken (ASN.1 DER)"] --> PARSE["1. Parse ContentInfo (SignedData OID 1.2.840.113549.1.9.16.1.4)"]
    PARSE --> TSTINFO["2. Extract TSTInfo (genTime, messageImprint, policy OID)"]
    TSTINFO --> OID_CHECK{"Policy OID Whitelisted?\n(e.g. 0.4.0.2042.1.4)"}
    OID_CHECK -- "No" --> FAIL_OID["REJECT: InvalidTimestampPolicyError"]
    OID_CHECK -- "Yes" --> IMPRINT{"messageImprint == SHA-256(signature_der)?"}
    IMPRINT -- "No" --> FAIL_IMPRINT["REJECT: TimestampMessageImprintMismatchError"]
    IMPRINT -- "Yes" --> CERT["3. Validate TSA Signing Certificate Chain to Trusted Root"]
    CERT --> REV_CHECK{"TSA Cert Active?\n(Check OCSP / CRL)"}
    REV_CHECK -- "No" --> FAIL_REV["REJECT: TSACertificateRevokedError"]
    REV_CHECK -- "Yes" --> PASS["TIMESTAMP VERIFIED: Authoritative Time = genTime"]
```

---

## 6. Finding 5: RLS Exception Governance & Adversarial Verification

### 6.1 Correction of `TEST-RLS-ADVERSARIAL-01`

Previous test specifications incorrectly claimed that GUC spoofing "cannot happen." Under PostgreSQL, any session connected as `automora_app` can execute `SET LOCAL app.current_tenant_id = :victim_uuid` without error.

#### Corrected Adversarial Test Specification:

- **Test Name:** `TEST-RLS-ADVERSARIAL-01: Empirical Verification of GUC Spoofing Limitation`
- **Setup:** Create Organization A (Tenant A) and Organization B (Tenant B). Insert a quotation version for Tenant B.
- **Adversarial Action:** Connect to database as `automora_app`. Execute:
  ```sql
  SET LOCAL app.current_tenant_id = '00000000-0000-0000-0000-000000000002'; -- Tenant B
  SELECT id, quotation_id, grand_total FROM public.quotation_versions;
  ```
- **Observed Result:** PostgreSQL evaluates RLS against the modified GUC and **returns Tenant B's quotation records**.
- **Security Conclusion:** Confirms that GUC-based RLS does **not** protect tenant confidentiality against SQL injection. Formally logs this result as the empirical basis for `SEC-EXC-2026-001`.

### 6.2 Formal Governance of Security Exception `SEC-EXC-2026-001`

```
================================================================================
AUTOMORA FORMAL SECURITY EXCEPTION RECORD (DRAFT)
================================================================================
Exception ID:             SEC-EXC-2026-001
Title:                    Shared Application Role Tenant Confidentiality Limitation
Current Status:           DRAFT_PENDING_EXECUTIVE_APPROVAL
Risk Severity:            HIGH (Tenant Confidentiality) / LOW (Approval Integrity)
Target Scope:             PostgreSQL Multi-Tenancy (automora_app Pool)
--------------------------------------------------------------------------------
1. Statement of Accepted Limitation:
   PostgreSQL Row Level Security using custom GUCs (app.current_tenant_id)
   relies on application-layer query parameterization. If an adversary executes
   arbitrary SQL via automora_app, the adversary can set the GUC to another
   tenant ID and read cross-tenant records.

2. Designated Governance Authority for Acceptance:
   - Chief Information Security Officer (CISO)
   - Chief Technology Officer (CTO) / VP of Engineering
   *NOTE: This exception remains DRAFT until signed by both authorities.*

3. Review Expiry Date:
   - Exactly 6 months from issue: May 15, 2027.

4. Mandatory Production Deployment Restrictions:
   - Disallow multi-tenant shared database deployment for any customer requiring
     FedRAMP, HIPAA, or strict ISO 27001 dedicated data boundaries.
   - Enforce mandatory AST query linting forbidding unparameterized SQL strings.
   - Database user automora_app denied DDL, table grants, and admin privileges.

5. Mandatory Triggers Forcing Transition to Dedicated Tenant Roles / Schemas:
   - Discovery of any confirmed SQL injection flaw in production or penetration tests.
   - Onboarding of any customer with contractual single-tenant database covenants.
   - Platform scale exceeding 500 active tenants or $5M ARR.
================================================================================
```

---

## 7. Finding 6: Complete Append-Only Workflow Event Model

### 7.1 Complete State Transitions & Event Enumeration

The `public.approval_workflow_events` table captures all 22 state transitions across the approval lifecycle:

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Event Type                           │ Trigger / State Transition                              │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 1. WORKFLOW_INITIALIZED              │ Request created in PENDING; policy version resolved.    │
│ 2. STAGE_ACTIVATED                   │ Stage instance transitions to IN_PROGRESS.              │
│ 3. ASSIGNEE_ASSIGNED                 │ User or role bound to stage instance.                   │
│ 4. STEP_UP_CHALLENGED                │ WebAuthn intent challenge issued for high-value quote.  │
│ 5. STEP_UP_VERIFIED                  │ WebAuthn assertion cryptographically validated.         │
│ 6. STEP_UP_EXPIRED                   │ WebAuthn challenge expired without verification.        │
│ 7. DECISION_SUBMITTED                │ Approver submits APPROVED, REJECTED, or REVISION.       │
│ 8. STAGE_COMPLETED                   │ Stage quorum satisfied; stage marks COMPLETED.          │
│ 9. QUORUM_SATISFIED                  │ All required stages completed successfully.             │
│ 10. WORKFLOW_REJECTED                │ Any stage fast-fails; workflow marks REJECTED.          │
│ 11. REVISION_REQUESTED               │ Approver requests revision; workflow locks version.     │
│ 12. PROOF_SIGNING_REQUESTED          │ Finalizer queues signing attempt (status PREPARED).     │
│ 13. SIGNING_DISPATCHED               │ Worker claims attempt lease and dispatches to KMS.      │
│ 14. PROOF_SIGNING_SUCCEEDED          │ KMS signature received and verified locally.            │
│ 15. SIGNING_OUTCOME_UNKNOWN          │ Network timeout / socket drop during KMS call.          │
│ 16. SIGNING_FAILED_TERMINAL          │ Non-retryable KMS error (key disabled / access denied). │
│ 17. SIGNING_RETRY_SCHEDULED          │ Recovery worker schedules retry after lease expiration. │
│ 18. FINALIZATION_COMMITTED           │ fn_finalize succeeds; version updated to APPROVED.      │
│ 19. WORKFLOW_CANCELLED               │ Admin or owner cancels pending approval request.        │
│ 20. TASK_REASSIGNED                  │ Admin reassigns overdue task to another eligible user.  │
│ 21. RECOVERY_CLAIMED                 │ Sweeper claims stalled or timed-out signing attempt.    │
│ 22. RECOVERY_RESOLVED                │ Stalled workflow reconciled to FINALIZED or SUPERSEDED. │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

### 7.2 Event Ordering, Idempotency & Concurrency Model

```sql
CREATE TABLE IF NOT EXISTS public.approval_workflow_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    aggregate_type VARCHAR(50) NOT NULL DEFAULT 'APPROVAL_REQUEST',
    aggregate_id UUID NOT NULL, -- approval_request_id
    sequence_number BIGINT NOT NULL,
    stage_instance_id UUID,
    event_type VARCHAR(50) NOT NULL,
    actor_user_id UUID REFERENCES public.users(id) ON DELETE RESTRICT,
    idempotency_key VARCHAR(128) NOT NULL,
    reason TEXT NOT NULL,
    event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.clock_timestamp(),
    CONSTRAINT uq_workflow_events_sequence UNIQUE (aggregate_id, sequence_number),
    CONSTRAINT uq_workflow_events_idempotency UNIQUE (organization_id, idempotency_key),
    CONSTRAINT chk_workflow_events_type CHECK (
        event_type IN (
            'WORKFLOW_INITIALIZED', 'STAGE_ACTIVATED', 'ASSIGNEE_ASSIGNED',
            'STEP_UP_CHALLENGED', 'STEP_UP_VERIFIED', 'STEP_UP_EXPIRED',
            'DECISION_SUBMITTED', 'STAGE_COMPLETED', 'QUORUM_SATISFIED',
            'WORKFLOW_REJECTED', 'REVISION_REQUESTED', 'PROOF_SIGNING_REQUESTED',
            'SIGNING_DISPATCHED', 'PROOF_SIGNING_SUCCEEDED', 'SIGNING_OUTCOME_UNKNOWN',
            'SIGNING_FAILED_TERMINAL', 'SIGNING_RETRY_SCHEDULED', 'FINALIZATION_COMMITTED',
            'WORKFLOW_CANCELLED', 'TASK_REASSIGNED', 'RECOVERY_CLAIMED', 'RECOVERY_RESOLVED'
        )
    )
);
```

#### Deterministic Concurrency Control:

1. **Strict Monotonic Sequencing:** Every event for a given `aggregate_id` increments `sequence_number` ($1, 2, 3\dots$).
2. **Pessimistic Concurrency:** Appending an event requires locking the parent row:
   `SELECT id FROM public.approval_requests WHERE id = :id FOR UPDATE;`
3. **Deterministic Replay Projection:** Replaying events in order of `sequence_number ASC` deterministically reconstructs the state of `ApprovalRequest`, `StageInstances`, and `Decisions` at any point in history.

---

## 8. Finding 7: Financial Precision, FX Normalization & Threshold Semantics

### 8.1 Alignment with Phase 3 Financial Engine (`QuotationMath`)

All approval policy condition calculations strictly inherit the Phase 3 financial contract:

- **Internal Representation:** 64-bit BigInt with scale 8 (`INTERNAL_FACTOR = 100000000n`, $10^8$).
- **Rounding Algorithm:** Banker's Rounding Half-Even (`QuotationMath.roundHalfEven`).
- **Precision Preservation:** Divisions maintain internal scale 8 before rounding to display minor units.

### 8.2 Currency Normalization via Frozen FX Snapshot

Quotations may be drafted in non-base currencies (e.g. EUR, JPY, GBP). Approval policy thresholds are defined in the organization's base currency (e.g. USD).

> [!CRITICAL]
> **Policy evaluation MUST strictly use `quotation_versions.exchange_rate` (frozen snapshot).**
>
> Floating or live foreign exchange rates must **never** be queried during approval evaluation. Normalization to base currency is calculated deterministically as:
>
> $$\text{Normalized Base Total} = \text{QuotationMath.div}\Big(\text{QuotationMath.parse}(\text{baseGrandTotal}), \text{QuotationMath.parse}(\text{exchangeRate})\Big)$$

### 8.3 Minor Units Across Currency Standards

The engine strictly respects currency minor units:

```
┌──────────────────────────────────────┬──────────────┬────────────────────────┬─────────────────────────┐
│ Currency Code                        │ Minor Units  │ Decimal Places         │ Example Value           │
├──────────────────────────────────────┼──────────────┼────────────────────────┼─────────────────────────┤
│ JPY, KRW, VND, CLP                   │ 0            │ 0                      │ JPY 1,500,000           │
│ USD, EUR, GBP, INR, CAD, AUD         │ 2            │ 2                      │ USD 150,000.50          │
│ KWD, BHD, OMR, JOD, TND              │ 3            │ 3                      │ KWD 45,125.750          │
└──────────────────────────────────────┴──────────────┴────────────────────────┴─────────────────────────┘
```

### 8.4 Exact Comparison Operators & Boundary Semantics

Approval conditions enforce unambiguous mathematical operators:

1. **Gross Margin Floor (Minimum Margin):**
   - **Operator:** Strict inequality: $\text{GrossMargin} < \text{Threshold}$.
   - **Boundary Example:** If policy threshold is `15.0000%`:
     - Quotation margin calculates to `15.0000%` $\implies$ Evaluates to `FALSE` (Rule NOT triggered; standard routing).
     - Quotation margin calculates to `14.9999%` $\implies$ Evaluates to `TRUE` (Rule TRIGGERED; approval required).
2. **Project Discount Ceiling (Maximum Discount):**
   - **Operator:** Strict inequality: $\text{DiscountPercent} > \text{Threshold}$.
   - **Boundary Example:** If policy threshold is `10.0000%`:
     - Quotation discount is `10.0000%` $\implies$ Evaluates to `FALSE` (Rule NOT triggered).
     - Quotation discount is `10.0001%` $\implies$ Evaluates to `TRUE` (Rule TRIGGERED).
3. **Total Value Threshold:**
   - **Operator:** Strict inequality: $\text{NormalizedGrandTotal} > \text{Threshold}$.

### 8.5 Fail-Safe Handling of Null / Undefined Gross Margin

Under `FinancialCalculator`, when net revenue is zero or negative ($\text{netRevenue} \le 0$), `trueGrossMarginPercent` is mathematically undefined and outputs `null`.

> [!CRITICAL]
> **FAIL-SAFE POLICY RULE FOR NULL MARGIN:**
>
> If `trueGrossMarginPercent` is `NULL` (e.g. zero-dollar quotation, unpriced BOM, gift/sample quote), any policy rule specifying a gross margin floor MUST **fail-safe by evaluating to `TRIGGERED`**. Under no circumstances should an uncalculated or `NULL` margin be treated as meeting margin requirements.

### 8.6 Financial Boundary Cases Across Currencies

```
┌──────────────────────────────────────┬────────────────────────┬────────────────────────┬────────────────────────┐
│ Test Dimension                       │ JPY (0 Decimals)       │ USD (2 Decimals)       │ KWD (3 Decimals)       │
├──────────────────────────────────────┼────────────────────────┼────────────────────────┼────────────────────────┤
│ Quote Currency Total                 │ JPY 15,000,000         │ USD 100,000.00         │ KWD 30,500.000         │
│ Exchange Rate Snapshot               │ 150.00000000           │ 1.00000000             │ 0.30750000             │
│ Normalized Base (USD)                │ USD 100,000.00         │ USD 100,000.00         │ USD 99,187.00          │
│ Policy Threshold                     │ USD 100,000.00         │ USD 100,000.00         │ USD 100,000.00         │
│ Operator                             │ Total > Threshold      │ Total > Threshold      │ Total > Threshold      │
│ Triggered?                           │ FALSE (Exact boundary) │ FALSE (Exact boundary) │ FALSE (< Threshold)    │
└──────────────────────────────────────┴────────────────────────┴────────────────────────┴────────────────────────┘
```

---

## 9. Comprehensive Acceptance Criteria & Verification Matrix

For every finding in Review 3, the following table specifies the corrected design, remaining limitations, future executable tests, and exact acceptance criteria:

```
┌───────────────────────────────┬─────────────────────────────────┬───────────────────────────────────┬───────────────────────────────────┐
│ Finding / Focus Area          │ Corrected Technical Design      │ Future Executable Test            │ Exact Acceptance Criteria         │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 1. KMS Lost-Response Recovery │ - OUTCOME_UNKNOWN state added.  │ TEST-KMS-RECOVERY-01:             │ Exactly 1 proof finalized in DB;  │
│                               │ - Supervised retry defined.     │ Simulates dropped response;       │ retried signatures safely recorded│
│                               │ - Multiple valid sigs accepted. │ asserts retry completes workflow  │ as SUPERSEDED_ORPHAN without      │
│                               │ - Lease expiration & sweeper.   │ without duplicate proof records.  │ state corruption.                 │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 2. WebAuthn Protocol          │ - RFC 8785 JCS canonicalization.│ TEST-INTENT-WEBAUTHN-01:          │ Missing/reused challenge, bad     │
│                               │ - Atomic challenge consumption. │ Simulates challenge replay, bad   │ origin, missing UV flag, or bad   │
│                               │ - Origin, RP ID, UV flag checks.│ origin, and missing UV flag.      │ signature rejected with 401/403.  │
│                               │ - WYSIWYS confirmation modal.   │ Asserts strict rejection.         │                                   │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 3. Finalizer Threat Model     │ - CloudTrail classified as      │ TEST-FINALIZER-THREAT-01:         │ Database blocks status=APPROVED   │
│                               │   detective control only.       │ Simulates direct SQL injection    │ from automora_app; off-db verifier│
│                               │ - 4 compromise vectors modeled. │ and detached KMS signature calls. │ catches forged proofs.            │
│                               │ - Clarified DB vs Node verifier.│ Asserts kernel defense limits.    │                                   │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 4. RFC 3161 Timestamps        │ - t_sig <= t_TST semantics.     │ TEST-TSA-INTERVAL-01:             │ Signatures timestamped inside key │
│                               │ - Compromise interval modeled.  │ Tests signature created inside    │ compromise window are marked      │
│                               │ - Missing timestamp rejection   │ compromise window; asserts marked │ SUSPECT; untimestamped rejected.  │
│                               │   upon key revocation.          │ SUSPECT_KEY_COMPROMISE_WINDOW.    │                                   │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 5. RLS Exception Governance   │ - Corrected TEST-RLS-ADV-01 to  │ TEST-RLS-ADVERSARIAL-01:          │ Empirical test confirms GUC       │
│                               │   demonstrate GUC spoofing.     │ Executes SET LOCAL tenant_id as   │ spoofing under raw SQL; exception │
│                               │ - SEC-EXC-001 marked DRAFT.     │ automora_app; verifies RLS leak   │ formally documented with CISO/CTO.│
│                               │ - Named authorities & expiry.   │ and records security exception.   │                                   │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 6. Workflow Event Model       │ - 22 exhaustive event types.    │ TEST-EVENT-REPLAY-01:             │ Event sequence is strictly        │
│                               │ - Sequence numbers (1..N).      │ Replays linear events to rebuild  │ monotonic; replay recreates exact │
│                               │ - Idempotency key uniqueness.   │ exact workflow state.             │ workflow state without data loss. │
├───────────────────────────────┼─────────────────────────────────┼───────────────────────────────────┼───────────────────────────────────┤
│ 7. Financial Precision & FX   │ - Scale 8 BigInt + Half-Even.   │ TEST-FIN-THRESHOLD-01:            │ Exact boundary comparisons        │
│                               │ - Frozen FX snapshot binding.   │ Boundary test for JPY, USD, KWD;  │ evaluate cleanly; NULL margin     │
│                               │ - Exact < / > operator rules.   │ asserts fail-safe on NULL margin. │ strictly triggers review.         │
│                               │ - Fail-safe on NULL margin.     │                                   │                                   │
└───────────────────────────────┴─────────────────────────────────┴───────────────────────────────────┴───────────────────────────────────┘
```

---

## 10. Implementation Boundary & Freezing Confirmation

> [!CRITICAL]
> **PHASE 4 IMPLEMENTATION STATUS: STRICTLY FROZEN**
>
> - Step 2A.1 has **NOT** been started.
> - **Zero application code, zero database migrations, and zero database modifications executed.**
> - **Zero git commits or pushes executed.**
> - Implementation remains strictly on hold awaiting explicit human authorization.
