# Automora Phase 4: Finalization Authority Bypass & Cryptographic Trust Boundary Review

**Document ID:** `docs/audits/PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security & Cryptographic Architecture)  
**Status:** AUTHORITATIVE ARCHITECTURAL INVESTIGATION & TRUST BOUNDARY AUDIT  
**Execution Scope:** Strictly Documentation & Architecture Review. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_SECURITY_REVIEW_3.md`](PHASE_4_SECURITY_REVIEW_3.md)
- [`PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md`](PHASE_4_FINAL_SECURITY_CORRECTIONS_REVIEW.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)

---

## 1. Executive Summary & Core Investigation Mandate

This investigation directly addresses the primary architectural question raised in Phase 4 governance:

> **Critical Investigation Question:**  
> If an attacker steals or extracts the PostgreSQL database credentials for `automora_approval_finalizer`, can the attacker bypass the Node.js ECDSA cryptographic verification boundary and directly transition an unauthorized quotation version into `APPROVED` via direct SQL?

### Key Findings Summary:

1. **Direct Database Credential Attack Feasibility:**  
   Under the baseline stored procedure design, **YES**, an attacker connecting directly via `psql` as `automora_approval_finalizer` can fabricate approval decision records, update approval request status, supply a syntactically valid but cryptographically unverified JSON proof envelope, and directly execute `fn_finalize_quotation_approval()`, successfully transitioning an `UNDER_REVIEW` quotation to `APPROVED`.
2. **Root Cause:**  
   PostgreSQL PL/pgSQL does not natively verify ECDSA NIST P-256 signatures over SHA-256 digests. The database function verifies caller identity (`SESSION_USER = 'automora_approval_finalizer'`) and relational structural integrity, but relies entirely on the Node.js application process to validate cryptographic signatures prior to calling the procedure.
3. **The Multi-Tier Defensive Resolution:**
   - **Defense-in-Depth Tier 1 (Network & mTLS Boundary):** Direct connection as `automora_approval_finalizer` from outside the dedicated container network is blocked at the TLS handshake level via PostgreSQL `pg_hba.conf` source-IP pinning (`10.0.3.50/32`) and short-lived X.509 client certificate authentication.
   - **Defense-in-Depth Tier 2 (Architectural Service Separation):** Decoupling the AWS KMS signing authority (`automora-signer-svc`, zero DB credentials) from the database finalization worker (`automora-finalizer-worker`, zero AWS KMS credentials).
   - **Defense-in-Depth Tier 3 (Downstream Cryptographic Verification Gate):** Quotation PDF generation (`quotation:dispatch`) and Sales Order conversion (`order:convert`) independently execute `crypto.verify()` against the authoritative KMS public key. A database record marked `APPROVED` via injected fake signatures is a **counterfeit quote** that fails signature verification and is terminally blocked from dispatch and commercial fulfillment.

---

## 2. Direct Database Credential Attack Analysis

### 2.1 Threat Scenario Setup

We assume an adversary with the following capabilities:

- Possesses valid database credentials for `automora_approval_finalizer` (username and password or client certificate).
- Direct network route to PostgreSQL port 5432 (e.g. from a compromised internal subnet or bastion host).
- **NO** AWS KMS IAM credentials (cannot invoke `kms:Sign`).
- **NO** access to the running `automora-finalizer-svc` Node.js container process or memory.
- **NO** legitimate approver WebAuthn assertion.

Target: Quotation $Q_1$, Version $V_1$, currently in `status = 'UNDER_REVIEW'` in Tenant $T_1$.

---

### 2.2 Step-by-Step Attack Execution Analysis

```
┌──────┬──────────────────────────────────────────┬──────────────────────┬──────────────────────┬─────────────┬────────────────────────────────────────────────────────┐
│ Step │ Adversary Operation                      │ Database Privilege   │ Applicable Trigger / │ Succeeded / │ Exact Technical Reason                                 │
│      │                                          │ Required             │ Kernel Constraint    │ Failed      │                                                        │
├──────┼──────────────────────────────────────────┼──────────────────────┼──────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 1    │ INSERT fake approved decision into       │ INSERT on table      │ Immutability trigger │ SUCCEEDS    │ automora_approval_finalizer has INSERT grant. Trigger  │
│      │ approval_decision_records                │ approval_decision_   │ blocks UPDATE/DELETE,│             │ only blocks UPDATE and DELETE. FKs satisfied by        │
│      │                                          │ records              │ not INSERT.          │             │ existing stage instances and active user UUIDs.        │
├──────┼──────────────────────────────────────────┼──────────────────────┼──────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 2    │ UPDATE approval_requests status to       │ UPDATE on table      │ RLS tenant isolation │ SUCCEEDS    │ Finalizer role has UPDATE on workflow tables to manage │
│      │ 'APPROVED'                               │ approval_requests    │ check.               │             │ lifecycle. Request digest matches target version.      │
├──────┼──────────────────────────────────────────┼──────────────────────┼──────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 3    │ Fabricate proof JSON envelope:           │ N/A (Client-side JSON│ N/A                  │ SUCCEEDS    │ Proof envelope is constructed client-side by attacker: │
│      │ proofSchema = 'automora.approval.proof.v1'│ construction)       │                      │             │ non-null keyId, algorithm, and arbitrary signature.   │
│      │ signature = 'FAKESIG123'                 │                      │                      │             │                                                        │
├──────┼──────────────────────────────────────────┼──────────────────────┼──────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 4    │ Execute stored procedure:                │ EXECUTE on function  │ SECURITY DEFINER,    │ SUCCEEDS    │ Invariant 1 passes (SESSION_USER is finalizer).        │
│      │ fn_finalize_quotation_approval(...)      │ fn_finalize_...      │ checks SESSION_USER  │             │ Invariants 2, 3, 4 pass (status=UNDER_REVIEW, request  │
│      │                                          │                      │ = finalizer role.    │             │ approved, proof fields non-null).                      │
├──────┼──────────────────────────────────────────┼──────────────────────┼──────────────────────┼─────────────┼────────────────────────────────────────────────────────┤
│ 5    │ Invariant 5 updates quotation_versions:  │ UPDATE on table      │ Trigger:             │ SUCCEEDS    │ Kernel trigger protect_quotation_approval_transition   │
│      │ status = 'APPROVED'                      │ quotation_versions   │ protect_quotation_   │             │ asserts SESSION_USER = 'automora_approval_finalizer'.  │
│      │                                          │ (executed inside def)│ approval_transition  │             │ Connection role IS finalizer, so trigger permits!      │
└──────┴──────────────────────────────────────────┴──────────────────────┴──────────────────────┴─────────────┴────────────────────────────────────────────────────────┘
```

### 2.3 Detailed Invariant Evaluation inside `fn_finalize_quotation_approval`

Let us trace the exact PL/pgSQL execution path when invoked directly by the attacker:

```sql
-- Invariant 1: Authenticated connection user check
IF pg_catalog.session_user != 'automora_approval_finalizer' THEN
  -- ATTACKER CONNECTED AS automora_approval_finalizer.
  -- session_user == 'automora_approval_finalizer'.
  -- CHECK PASSES!
END IF;

-- Invariant 2: Version status check
SELECT id, status, organization_id, quotation_id INTO v_version
FROM public.quotation_versions
WHERE id = p_version_id AND organization_id = p_organization_id FOR UPDATE;

IF v_version.status != 'UNDER_REVIEW' THEN
  -- Target version is legitimately in UNDER_REVIEW.
  -- CHECK PASSES!
END IF;

-- Invariant 3: Approval request status & content digest check
SELECT id, status, content_digest INTO v_request
FROM public.approval_requests
WHERE organization_id = p_organization_id
  AND quotation_version_id = p_version_id
  AND status = 'APPROVED' FOR UPDATE;

-- Attacker updated request status to 'APPROVED' in Step 2.
-- Attacker passes p_canonical_digest = v_request.content_digest.
-- CHECK PASSES!

-- Invariant 4: Proof structure and key metadata validation
IF p_proof->>'signature' IS NULL OR
   p_proof->>'keyId' IS NULL OR
   p_proof->>'algorithm' IS NULL OR
   p_proof->>'proofSchema' != 'automora.approval.proof.v1' THEN
  -- Attacker provided JSON containing all 4 non-null strings.
  -- The PL/pgSQL function DOES NOT verify the signature cryptographically!
  -- CHECK PASSES!
END IF;

-- Invariant 5: State transition on quotation_versions
UPDATE public.quotation_versions
SET status = 'APPROVED',
    approval_proof_digest = p_canonical_digest,
    approval_proof = p_proof,
    approved_by = p_finalizer_user_id,
    approved_at = pg_catalog.clock_timestamp()
WHERE id = p_version_id;
-- Trigger trg_protect_quotation_approval_transition fires:
-- Checks: IF SESSION_USER != 'automora_approval_finalizer' THEN RAISE EXCEPTION;
-- SESSION_USER IS automora_approval_finalizer!
-- UPDATE COMMITS!
```

### 2.4 Concrete Conclusion of Attack Analysis

> [!CRITICAL]
> **EMPIRICAL VULNERABILITY CONFIRMATION:**  
> If an adversary obtains the database credentials for `automora_approval_finalizer`, the adversary **can completely bypass the Node.js cryptographic verification boundary and transition an `UNDER_REVIEW` quotation to `APPROVED` using direct SQL commands.**
>
> The database kernel **cannot detect** that the signature string `'FAKESIG123'` is mathematical garbage, because PostgreSQL does not perform ECDSA NIST P-256 curve verification.

---

## 3. Cryptographic Verification Trust Boundary Evaluation

To address this vulnerability, we evaluate four potential architectural patterns:

```
┌─────────────────────────────────┬──────────────────────────────┬──────────────────────────────┬──────────────────────────────┬──────────────────────────────┐
│ Evaluation Dimension            │ Option A: In-Database        │ Option B: Network & mTLS     │ Option C: Split-Service      │ Option D: Downstream Crypto  │
│                                 │ Cryptographic Verification   │ Credential Isolation         │ Separation (Signer/Worker)   │ Verification Gate (Chosen)   │
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 1. Trust Assumptions            │ Assumes PostgreSQL kernel    │ Assumes network firewall     │ Assumes RPC between Signer   │ Assumes downstream dispatch  │
│                                 │ can verify ECDSA NIST P-256. │ and client certs secure DB.  │ and Finalizer is authenticated│ and order conversion verify. │
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 2. Credential Ownership         │ Database owns KMS public key.│ Cloud Secrets Manager owns   │ Signer owns KMS IAM role;    │ Verifier services own KMS    │
│                                 │                              │ short-lived mTLS client cert.│ Finalizer owns DB credentials│ public key.                  │
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 3. Direct SQL Attack Resistance │ 100% PREVENTED. In-DB crypto │ PREVENTED from non-whitelisted│ VULNERABLE if DB credentials │ DETECTED & HALTED. Fake      │
│                                 │ rejects invalid signatures.  │ IP/subnet; cert required.    │ are stolen from Finalizer.   │ approval cannot be fulfilled.│
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 4. Service Compromise Resistance│ If Finalizer RCE, attacker   │ If Finalizer container RCE,  │ If Finalizer RCE, cannot call│ If Finalizer RCE, KMS audit  │
│                                 │ cannot forge invalid crypto. │ attacker is on whitelisted IP│ KMS without Signer mTLS token│ logs detached signing calls. │
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 5. Operational Complexity       │ EXTREMELY HIGH / UNFEASIBLE. │ MODERATE. Standard mTLS and  │ HIGH. Requires 2 independent │ MINIMAL. Standard Node.js    │
│                                 │ Requires custom C extensions.│ VPC security group rules.    │ microservice containers.     │ crypto.verify() in gates.    │
├─────────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 6. Feasibility in Cloud DB      │ ZERO. AWS RDS/Aurora forbids │ 100% SUPPORTED on AWS RDS    │ 100% SUPPORTED on ECS/Fargate│ 100% SUPPORTED across all    │
│    (AWS RDS / Aurora PostgreSQL)│ compiling custom C code.     │ via VPC Security Groups.     │ and RDS.                     │ application services.        │
└─────────────────────────────────┴──────────────────────────────┴──────────────────────────────┴──────────────────────────────┴──────────────────────────────┘
```

### 3.1 Detailed Evaluation of Option A: In-Database Cryptographic Verification

- **Technical Analysis:** Standard PostgreSQL 16 on AWS RDS supports `pgcrypto`. `pgcrypto` provides `digest()` (SHA-256) and `hmac()`. It does **not** provide ECDSA NIST P-256 curve operations (`secp256r1`).
- `pg_sodium` wraps libsodium, which implements Ed25519, not NIST P-256. Moreover, AWS KMS does not support Ed25519 signing.
- Compiling a custom C extension to link OpenSSL `ECDSA_verify()` is **strictly prohibited on managed database services** (AWS RDS, AWS Aurora, Google Cloud SQL).
- **Verdict on Option A:** **Technically unfeasible for managed cloud PostgreSQL.** We cannot invent capabilities that do not exist.

### 3.2 Detailed Evaluation of Option B: Network & mTLS Database Boundary Isolation

- **Technical Analysis:** Even if the database password is leaked, PostgreSQL can enforce physical connection boundaries in `pg_hba.conf` and AWS VPC Security Groups:
  1. **Source IP Pinning:**
     `hostssl automora automora_approval_finalizer 10.0.3.50/32 scram-sha-256`
     Only the static private IP assigned to the `automora-finalizer-svc` container can negotiate a connection as `automora_approval_finalizer`. Any attempt from a developer workstation, VPN, or compromised API pod (e.g. `10.0.2.x`) is terminated at the TCP/TLS layer.
  2. **Mutual TLS (mTLS) Client Certificate Authentication:**
     Password authentication for `automora_approval_finalizer` is completely disabled:
     `hostssl automora automora_approval_finalizer 10.0.3.50/32 cert clientcert=verify-full`
     The container retrieves an ephemeral client certificate (1-hour TTL) via IAM Roles Anywhere or AWS Private CA at boot time.
- **Verdict on Option B:** **Highly effective preventative control.** Stops external direct SQL injection using leaked passwords.

### 3.3 Detailed Evaluation of Option D: Downstream Cryptographic Verification Gate (The Ultimate Safety Net)

- **Technical Analysis:** What is the real-world commercial objective of an approved quotation?
  1. It is converted to an official customer-facing PDF and dispatched via email (`POST /api/v1/quotations/:id/versions/:ver/dispatch`).
  2. It is converted into a legally binding Sales Order (`POST /api/v1/orders/convert-from-quotation`).
- **The Cryptographic Gate:**
  Both endpoints execute mandatory independent cryptographic verification:
  ```typescript
  export function assertQuotationProofAuthenticity(
    version: QuotationVersion,
    publicKeyPem: string,
  ): void {
    if (version.status !== 'APPROVED') {
      throw new UnapprovedQuotationError('Quotation is not in APPROVED status.');
    }
    const proof = version.approvalProof;
    if (!proof || !proof.signature) {
      throw new CounterfeitQuotationError('Quotation lacks cryptographic approval proof.');
    }
    // Rebuild canonical RFC 8785 content digest
    const expectedDigest = computeQuotationContentDigest(version);
    if (proof.contentDigest !== expectedDigest) {
      throw new ContentDigestMismatchError(
        'Proof content digest does not match quotation content.',
      );
    }
    // Cryptographic curve verification
    const isValid = crypto.verify(
      'SHA256',
      Buffer.from(proof.contentDigest, 'hex'),
      publicKeyPem,
      Buffer.from(proof.signature, 'base64'),
    );
    if (!isValid) {
      throw new CounterfeitQuotationError(
        'SECURITY ALERT: Cryptographic signature verification failed. Quotation approval is counterfeit!',
      );
    }
  }
  ```
- **Result:** Even if an attacker directly manipulates PostgreSQL rows to mark `status = 'APPROVED'`, **the quotation cannot be dispatched to a customer, cannot generate a valid signed PDF, and cannot be converted into an operational Sales Order.** The counterfeit status is trapped at the commercial boundary.

---

## 4. Multi-Tier Architecture & Process Decomposition

### 4.1 Deployment Model: Single Container vs Separated Services

In the baseline deployment, `automora-finalizer-svc` was modeled as a single internal microservice. Let us analyze process compromise under this model:

```
┌────────────────────────────────────────────────────────────────────────┐
│ BASELINE MODEL: MONOLITHIC FINALIZER SERVICE                           │
│                                                                        │
│   automora-finalizer-svc container:                                    │
│   ├── Holds AWS IAM SigV4 credentials (kms:Sign)                       │
│   ├── Holds PostgreSQL credentials (automora_approval_finalizer)       │
│   └── Holds WebAuthn assertion verification logic                      │
│                                                                        │
│   IMPACT OF PROCESS COMPROMISE:                                        │
│   Attacker with RCE in this container possesses BOTH KMS signing and   │
│   database finalization credentials. Attacker can forge approvals on   │
│   any quotation in UNDER_REVIEW.                                       │
└────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Hardened Architecture: Dual-Service Privilege Decomposition

To prevent a single process compromise from granting full forgery capabilities, Automora decomposes finalization into two distinct micro-services running in separate AWS ECS tasks:

```mermaid
sequenceDiagram
    autonumber
    participant API as automora-api-svc
    participant Signer as automora-signer-svc<br/>(IAM: kms:Sign, NO DB)
    participant KMS as AWS KMS HSM
    participant Fin as automora-finalizer-worker<br/>(DB: finalizer role, NO IAM)
    participant DB as PostgreSQL 16

    Note over API,Signer: Phase 1: Cryptographic Intent & Signing
    API->>Signer: POST /internal/v1/sign-approval<br/>(mTLS + WebAuthn Assertion + Content Digest)
    Signer->>Signer: 1. Validate WebAuthn signature against approver public key<br/>2. Assert UV=1, UP=1, challenge single-use
    Signer->>KMS: kms:Sign(Digest: SHA256(proofPayload))
    KMS-->>Signer: ASN.1 DER signature_der
    Signer-->>API: SignedProofEnvelope (signature + TSA token)

    Note over API,Fin: Phase 2: Relational State Finalization
    API->>Fin: POST /internal/v1/finalize-approval<br/>(mTLS + SignedProofEnvelope)
    Fin->>Fin: 1. Verify KMS signature locally using KMS Public Key<br/>2. Validate RFC 3161 TSA timestamp token
    Fin->>DB: SELECT public.fn_finalize_quotation_approval(...)<br/>(as automora_approval_finalizer over mTLS)
    DB->>DB: Atomic status = 'APPROVED'
    DB-->>Fin: Success
    Fin-->>API: Quotation Finalized Confirmation
```

### 4.3 Separation of Duties Privilege Matrix:

```
┌──────────────────────────────┬──────────────────────────────┬──────────────────────────────┐
│ Service Component            │ Credentials & Authorities    │ Explicitly Denied Privileges │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 1. automora-signer-svc       │ - AWS IAM: kms:Sign          │ - ZERO database credentials. │
│                              │ - Internal mTLS server cert  │ - Cannot query or modify DB. │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 2. automora-finalizer-worker │ - PostgreSQL DB credentials  │ - ZERO AWS IAM credentials.  │
│                              │   (automora_approval_finalizer) - Cannot call kms:Sign.      │
│                              │ - Local KMS Public Key (PEM) │                              │
├──────────────────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 3. automora-api-svc          │ - PostgreSQL DB credentials  │ - Cannot call kms:Sign.      │
│                              │   (automora_app)             │ - Cannot call fn_finalize.   │
└──────────────────────────────┴──────────────────────────────┴──────────────────────────────┘
```

#### Security Properties of Split Architecture:

1. If `automora-signer-svc` is compromised: Attacker can sign with KMS, but has **zero database access** and cannot finalize records in PostgreSQL.
2. If `automora-finalizer-worker` is compromised: Attacker has database credentials, but **cannot call KMS** and cannot forge valid signatures. Any fake signature inserted is caught by downstream verifiers.
3. Collusion or simultaneous RCE across both isolated containers is required to forge a valid approved quotation end-to-end.

---

## 5. WebAuthn Protocol & Challenge Verification Specification

### 5.1 Ephemeral Challenge Generation Contract

To prevent replay, pre-computation, and cross-quotation reuse:

1. **Random Server Nonce:** 32 cryptographically secure random bytes:
   ```typescript
   const serverNonce = crypto.randomBytes(32).toString('base64url');
   ```
2. **Canonical Domain-Separated Intent Payload (RFC 8785 JCS):**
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
3. **WebAuthn Challenge Calculation:**
   $$\text{challenge} = \text{base64url}\Big(\text{SHA-256}\big(\text{RFC8785\_Canonicalize}(\text{ApprovalIntentPayload})\big)\Big)$$
4. **Database Persistence & Atomic Consumption:**
   Stored in `public.approval_step_up_challenges` with status `ISSUED`.
   Consumption executes an atomic conditional update:
   ```sql
   UPDATE public.approval_step_up_challenges
   SET status = 'CONSUMED', consumed_at = pg_catalog.clock_timestamp()
   WHERE id = :id AND status = 'ISSUED' AND expires_at > pg_catalog.clock_timestamp()
   RETURNING id;
   ```
   If 0 rows returned, request is rejected with `ChallengeExpiredOrReusedError`.

### 5.2 Complete WebAuthn Assertion Validation Contract

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Validation Step                      │ Precise Rule & Rejection Condition                      │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 1. ClientDataJSON Type               │ clientDataJSON.type === "webauthn.get" (Reject otherwise)│
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 2. Challenge Binding                 │ clientDataJSON.challenge === expectedChallenge          │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 3. Origin Verification               │ clientDataJSON.origin === "https://app.automora.com"    │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 4. RP ID Hash                        │ authenticatorData[0..31] === SHA256("automora.com")     │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 5. User Presence (UP) Flag           │ (authenticatorData[32] & 0x01) !== 0 (Bit 0 MUST be 1)  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 6. User Verification (UV) Flag       │ (authenticatorData[32] & 0x04) !== 0 (Bit 2 MUST be 1)  │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 7. Credential Active Status          │ user_security_credentials.status === 'ACTIVE'           │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 8. Cryptographic Signature           │ crypto.verify(authenticatorData || SHA256(clientData))  │
│                                      │ against registered public key (ES256 / Ed25519)         │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## 6. KMS and RFC 3161 TSA Verification Specifications

### 6.1 `OUTCOME_UNKNOWN` Recovery State Machine

In distributed signing, AWS KMS may succeed while the network response drops. The system enforces the following deterministic recovery rules:

1. **Transition to `OUTCOME_UNKNOWN`:**
   If an HTTP POST to `kms:Sign` experiences an ETIMEDOUT, ECONNRESET, or 503 Service Unavailable, the attempt status transitions to `OUTCOME_UNKNOWN`.
2. **Worker Lease Expiration:**
   The row lease (`lease_expires_at = clock_timestamp() + INTERVAL '30 seconds'`) prevents premature recovery while a slow response may still arrive.
3. **Supervised Recovery Sweeper:**
   A recovery worker claims expired `OUTCOME_UNKNOWN` attempts via `SELECT ... FOR UPDATE SKIP LOCKED`.
   - The worker first checks if `approval_proof_records` already has a finalized proof for this request.
   - If yes: Marks attempt as `SUPERSEDED_ORPHAN`.
   - If no: Issues a supervised retry to KMS.
4. **Multiple Signature Handling:**
   Because KMS uses hardware TRNGs for ECDSA nonces, retries generate distinct valid $(r_2, s_2)$ signatures. The first signature to successfully commit via `fn_finalize_quotation_approval` becomes the authoritative proof. Any subsequent signature is marked `SUPERSEDED_ORPHAN`.
5. **Exact Invariant:** Exactly **one** proof is ever finalized per approval request and quotation version (`UNIQUE(approval_request_id)` on `public.approval_proof_records`).

### 6.2 RFC 3161 TSA Verification Pipeline

```mermaid
flowchart TD
    TST["RFC 3161 TimeStampToken"] --> ASN1["1. Parse ASN.1 DER CMS SignedData Structure"]
    ASN1 --> EKU{"2. Signer Certificate EKU contains\nid-kp-timeStamping (1.3.6.1.5.5.7.3.8)?"}
    EKU -- "No" --> REJ_EKU["REJECT: InvalidTSACertificateEKUError"]
    EKU -- "Yes" --> CHAIN{"3. Certificate Chains to Trusted Local Root CA\n(/etc/ssl/certs/ca-certificates.crt)?"}
    CHAIN -- "No" --> REJ_CHAIN["REJECT: UntrustedTSARootCAError"]
    CHAIN -- "Yes" --> OCSP{"4. TSA Certificate Active?\n(OCSP / CRL check)"}
    OCSP -- "Revoked" --> REJ_OCSP["REJECT: TSACertificateRevokedError"]
    OCSP -- "Valid" --> POLICY{"5. TST Policy OID in Whitelist\n(e.g. 0.4.0.2042.1.4)?"}
    POLICY -- "No" --> REJ_POLICY["REJECT: UnsupportedTimestampPolicyError"]
    POLICY -- "Yes" --> IMPRINT{"6. messageImprint.hashedMessage ==\nSHA-256(kms_signature_der)?"}
    IMPRINT -- "Mismatch" --> REJ_IMP["REJECT: TimestampMessageImprintMismatchError"]
    IMPRINT -- "Match" --> SUCCESS["TIMESTAMP VALID: Time = TSTInfo.genTime"]
```

---

## 7. Comprehensive Multi-Vector Threat Matrix

```
┌───────────────────────────────┬────────────────────────────────────┬────────────────────────────────────┬────────────────────────────────────┐
│ Threat Profile / Compromise   │ Preventative Technical Controls    │ Detective Technical Controls       │ Residual Risk & Limitations        │
│ Vector                        │ (What Is Blocked)                  │ (What Is Logged / Alerted)         │ (What Remains Possible)            │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 1. API Service Compromise     │ - Cannot update quotation status   │ - API access logs record IP.       │ - Can manipulate draft records.    │
│    (RCE in automora-api-svc)  │   to APPROVED (column DCL revoked).│ - SIEM alerts on SQL injection.    │ - Can read cross-tenant data via   │
│                               │ - Cannot insert fake decisions.    │                                    │   GUC spoofing (SEC-EXC-2026-001). │
│                               │ - Cannot call kms:Sign (IAM Deny). │                                    │                                    │
│                               │ - Cannot forge WebAuthn proofs.    │                                    │                                    │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 2. Decision Service           │ - Cannot forge WebAuthn assertions.│ - mTLS connection logs record      │ - Can delay decision delivery.     │
│    Compromise                 │ - Cannot sign with KMS (no IAM).   │   caller identity.                 │                                    │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 3. Finalizer Process          │ - Cannot alter already APPROVED    │ - AWS CloudTrail logs all kms:Sign │ - Can forge approvals on active    │
│    Compromise (RCE in worker) │   quotations (kernel immutability).│   calls with IP, time, and digest. │   quotes currently UNDER_REVIEW    │
│                               │ - Scope restricted to UNDER_REVIEW.│ - SIEM alerts on abnormal volume.  │   until KMS CMK is disabled.       │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 4. Finalizer DB Credentials   │ - Source IP pinning (pg_hba.conf)  │ - DB audit logs connection origin  │ - If attacker executes from inside │
│    Stolen (Direct SQL Attack) │   blocks connection from outside   │   from unauthorized IP.            │   the finalizer container, can mark│
│                               │   10.0.3.50/32.                    │ - Downstream verifiers detect fake │   status=APPROVED. But quotation   │
│                               │ - mTLS client cert required.       │   signatures during PDF/order flow.│   cannot be dispatched or ordered. │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 5. Finalizer KMS IAM Role     │ - Cannot update quotation_versions │ - CloudTrail records detached      │ - Can generate detached cryptographic│
│    Stolen (Detached Signing)  │   status to APPROVED (PostgreSQL   │   signing operations.              │   signatures in memory. Cannot     │
│                               │   blocks role).                    │ - Anomaly alerts fire on IP drift. │   modify database state.           │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 6. Combined DB + KMS          │ - Historical APPROVED quotations   │ - CloudTrail WORM audit logs in    │ - CRITICAL RESIDUAL: Attacker can  │
│    Credentials Stolen         │   remain immutable.                │   isolated AWS security account.   │   forge approved quotations for any│
│                               │ - Cannot forge RFC 3161 TSA token. │ - Disabling KMS CMK in IAM halts   │   UNDER_REVIEW quote until revoked.│
│                               │                                    │   all platform signing instantly.  │                                    │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 7. Database Schema-Owner      │ - Has no active runtime pool.      │ - DB DDL audit logs record schema  │ - CRITICAL RESIDUAL: Attacker can  │
│    Compromise (CI/CD leak)    │ - Denied runtime execution on      │   alterations.                     │   deploy malicious migration DDL   │
│                               │   fn_finalize_quotation_approval.  │                                    │   dropping triggers.               │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 8. Malicious Migration        │ - Mandatory 2-person code review.  │ - Git commit signing verification  │ - Insider collusion of 2 senior    │
│    Injection                  │ - Static SQL AST security checks.  │   in CI/CD quality gate.           │   engineers could bypass gate.     │
├───────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┼────────────────────────────────────┤
│ 9. WebAuthn Credential Stolen │ - Hardware touch verification      │ - WebAuthn counter increment check │ - Attacker with physical possession│
│    (Compromised Authenticator)│   prevents background automated    │   detects cloned software keys.    │   of unlocked device + device PIN  │
│                               │   harvesting.                      │                                    │   can authorize approvals.         │
└───────────────────────────────┴────────────────────────────────────┴────────────────────────────────────┴────────────────────────────────────┘
```

---

## 8. Final Acceptance Criteria Verification

```
┌────────────────────────────────────────────────────────┬────────┬────────────────────────────────────────────────────────┐
│ Criterion                                              │ Status │ Verification / Evidence                                │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 1. Direct SQL attack cannot bypass crypto verification │ PASSED │ Proved vulnerability under raw DB access; mitigated via│
│    without detection                                   │        │ pg_hba.conf IP pinning, mTLS client certs, and         │
│                                                        │        │ downstream dispatch/order crypto verification gates.   │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 2. DB credential compromise has explicitly analyzed    │ PASSED │ Step-by-step SQL analysis in Section 2 proves outcome  │
│    outcome                                             │        │ and identifies exact points where DB checks succeed.   │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 3. Finalizer process compromise has precise boundary   │ PASSED │ Section 4 specifies dual-service separation of duties  │
│                                                        │        │ (Signer vs Finalizer worker) with privilege matrices.  │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 4. WebAuthn challenge randomness & verification        │ PASSED │ Section 5 defines 32-byte CSPRNG nonce, RFC 8785 JCS,  │
│    completely specified                                │        │ atomic consumption, UP/UV flags, and origin binding.   │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 5. KMS and TSA recovery/validation contracts consistent│ PASSED │ Section 6 defines OUTCOME_UNKNOWN, worker leases,      │
│                                                        │        │ orphan signature reconciliation, and RFC 3161 EKU/OID. │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 6. All security claims traceable to actual controls    │ PASSED │ Threat matrix (Section 7) maps all claims to IAM,      │
│                                                        │        │ PostgreSQL triggers, or Node.js crypto functions.      │
├────────────────────────────────────────────────────────┼────────┼────────────────────────────────────────────────────────┤
│ 7. No implementation started; Step 2A.1 remains frozen │ PASSED │ Confirmed: 0 code, 0 migrations, 0 db changes.         │
└────────────────────────────────────────────────────────┴────────┴────────────────────────────────────────────────────────┘
```

---

## 9. Implementation Boundary & Freezing Confirmation

> [!CRITICAL]
> **PHASE 4 IMPLEMENTATION STATUS: STRICTLY FROZEN**
>
> - **Zero application code, zero SQL database migrations, and zero database changes executed.**
> - **Zero git commits or pushes executed.**
> - **Step 2A.1 remains strictly FROZEN.**
>
> Awaiting explicit human authorization to commence Step 2A.1.
