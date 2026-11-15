# Approval Matrix Engine: Security Architecture & Cryptographic Model

**Document ID:** `docs/08-security/APPROVAL_SECURITY_MODEL.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Final Hardened Revision)  
**Status:** AUTHORITATIVE SECURITY SPECIFICATION  
**Author:** AI Coding Agent (Automora Security & Cryptographic Architecture)  
**Target Module:** `@/modules/approvals` & `@/modules/quotations`  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md`](../audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](../audits/PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_DOMAIN_DESIGN.md`](../04-domain/APPROVAL_DOMAIN_DESIGN.md)

---

## 1. Executive Summary & Security Mandate

In industrial automation and process engineering, quotations represent legally, commercially, and operationally binding contractual commitments. An unvetted quotation dispatched with compressed gross margins, unapproved discount schedules, or unfulfillable technical BOMs can cause catastrophic financial losses and existential commercial liabilities.

This specification establishes the authoritative security architecture for Automora's Approval Matrix Engine. It resolves all findings identified in the adversarial security and trust-boundary reviews, aligning strictly with [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md):

1. **CRIT-01: PostgreSQL SECURITY DEFINER Privilege Boundary:** Resolves the distinction between `SESSION_USER` and `CURRENT_USER`. Eliminates schema-owner runtime finalization authority. Restricts runtime approval execution strictly to `automora_approval_finalizer`. Hardens `search_path = pg_catalog, public` (omitting `pg_temp`), enforces fully qualified object references, revokes PUBLIC execution, and deploys column-level `REVOKE UPDATE` on `quotation_versions` for `automora_app`.
2. **CRIT-02: Authentic Decision Provenance:** Formally distinguishes an eligible actor ID from cryptographic proof of an authenticated decision. Revokes direct `INSERT, UPDATE, DELETE` on `approval_decision_records` from `automora_app`, placing decision ingestion under the isolated Finalizer Service with authenticated decision command envelopes over mTLS.
3. **CRIT-03: Constrained KMS Signing Authority:** Defines the independent pre-signing validation pipeline where the Finalizer independently validates quotation state, BOM integrity, quorums, and memberships before calling KMS `kms:Sign`. Binds signatures cryptographically and analyzes residual risk under compromise.
4. **HIGH-01: RLS & Tenant Confidentiality Reality:** Formally documents the limits of GUC-based RLS under arbitrary SQL execution as `automora_app`, defining the application-tier confidentiality boundary versus the database/KMS approval integrity boundary.
5. **HIGH-02: `SECURITY DEFINER` Hardening:** Removes `pg_temp` from search path and mandates schema qualification on all objects.
6. **HIGH-03: Key Revocation Policy:** Distinguishes routine annual retirement from emergency compromise revocation.
7. **HIGH-04: Workflow Poisoning Recovery:** Specifies how partial unique indexes and administrative controls prevent rogue database rows from blocking legitimate business workflows.
8. **HIGH-05: KMS Interoperability & Determinism:** Documents ASN.1 DER signature encoding, digest modes, and provider-agnostic signature verification without assuming RFC 6979.

---

## 2. Threat Model & Multi-Tier Trust Boundary Analysis

Automora establishes four distinct threat tiers with explicit defense mechanisms and boundary guarantees:

| Threat Tier                                                                 | Adversary Profile & Capabilities                                                                                                                                                           | Defense Boundary & Mechanism                                                                                                                                                                                                                                                                                                                                                                      | Residual Risk & Boundary Limits                                                                                                                        |
| :-------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tier A: Untrusted API Client / Attacker**                                 | External attacker, unauthenticated user, or malicious tenant actor attempting to forge decisions, spoof caller IDs, or bypass review stages via HTTP endpoints.                            | **Presentation Layer & API Gateway:** Cryptographic RS256/Ed25519 JWT verification, RBAC permission resolution (`approval:decide`, `quotation:submit_approval`), strict Zod schema stripping of caller-supplied IDs, and domain segregation-of-duties validation.                                                                                                                                 | Cannot defend if the adversary bypasses the application layer and executes raw SQL directly against the database.                                      |
| **Tier B: SQL Injection as `automora_app`**                                 | Attacker exploits an arbitrary SQL injection vulnerability in any application query (e.g. in CRM, Catalog, or Suppliers) to execute arbitrary SQL commands with `automora_app` privileges. | **Database Kernel Privilege Segregation & Finalizer Boundary:** `automora_app` is strictly forbidden from directly updating `quotation_versions.status` to `APPROVED` (enforced by trigger `protect_quotation_approval_transition` checking authenticated `SESSION_USER`). Finalization requires invoking `fn_finalize_quotation_approval`, which is restricted to `automora_approval_finalizer`. | Attacker can manipulate non-finalized operational rows or read data accessible to `automora_app`, but **cannot** transition a quotation to `APPROVED`. |
| **Tier C: Malicious Insider with `automora_app` Credentials**               | Rogue engineer, disgruntled developer, or compromised DBA connecting directly via `psql` using standard application database credentials.                                                  | **Out-of-Database KMS Cryptographic Boundary:** The private signing key resides strictly inside the KMS HSM and is **never stored in PostgreSQL**. Fake relational rows inserted by the insider fail signature verification and are rejected by downstream dispatch and sales-order conversion services.                                                                                          | Insider could corrupt unapproved draft records, but cannot generate a legitimate, verifiable approved quotation without KMS signing credentials.       |
| **Tier D: Full Application Process Compromise (RCE in `automora-api-svc`)** | Attacker achieves Remote Code Execution in the main API Node.js process, gaining access to process memory, environment variables, and active database connection pools.                    | **Isolated Finalizer Service & IAM Privilege Boundary:** The main API process has **zero KMS permissions** (`kms:Sign` is denied). Only the isolated `automora-finalizer-svc` possesses IAM signing rights. The finalizer independently re-evaluates all quorums and recalculates the content digest before signing.                                                                              | Attacker controls API process memory, but cannot forge cryptographic approval proofs or force the finalizer to approve an invalid workflow.            |

---

## 3. CRIT-01: PostgreSQL Custom GUC Identity Analysis & Redesign

### 3.1 The Vulnerability of Custom GUCs

In PostgreSQL, any database session can execute:

```sql
SET app.current_tenant_id = '550e8400-e29b-41d4-a716-446655440000';
SET app.current_user_id = 'c1f72a5b-9d48-40cf-a279-d39b81bca6f2';
SET app.internal_finalization_active = 'true';
```

Any attacker with SQL injection privileges under `automora_app` can execute these `SET` statements arbitrarily. **Custom GUCs must never be treated as independently authenticated identity or authorization credentials.**

### 3.2 GUC Classification: Contextual Hints vs Authenticated Identity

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

### 3.3 The Redesigned Database Security Boundary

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

## 4. CRIT-02: Isolated Approval Finalizer Service (`automora-finalizer-svc`)

### 4.1 Architectural Decision: Separately Isolated Service

Automora rejects co-locating the finalizer within the main Node.js API process. The finalizer is deployed as an **independent microservice**: `automora-finalizer-svc`.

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

### 4.2 Isolation & Credential Protection Contract

1. **Dedicated IAM Role:**
   `AutomoraFinalizerRole` is granted `kms:Sign` and `kms:GetPublicKey` on the Customer Managed Key. The ordinary API service role (`AutomoraApiAppRole`) has an explicit `Deny` on `kms:Sign`.
2. **Dedicated Database Role & Connection:**
   `automora-finalizer-svc` connects to PostgreSQL using the dedicated role `automora_approval_finalizer`. The main API process has zero access to finalizer credentials.
3. **Network Boundary:**
   `automora-finalizer-svc` has no public ingress routes and listens exclusively on a private internal VPC interface via mutual TLS (mTLS).
4. **Zero-Trust Finalization Pipeline:**
   When requested to finalize a workflow, the finalizer does **not** trust the API process. It independently re-evaluates policy conditions, verifies stage quorums, validates tenant memberships of each decision actor, checks submitter segregation of duties, and recalculates the canonical RFC 8785 content digest before invoking KMS.

---

## 5. CRIT-01: PostgreSQL SECURITY DEFINER Privilege Boundary & Hardened Function Contract

### 5.1 Separation of Migration Ownership from Runtime Approval Authority

Automora strictly separates DDL schema management from runtime operational execution:

- `automora_schema_owner` owns tables, triggers, and functions for migrations, but **has zero runtime finalization authority**.
- `automora_app` handles standard CRUD operations, but is blocked from directly transitioning quotation versions to `APPROVED` and blocked from inserting decision records.
- `automora_approval_finalizer` is the **sole runtime role** authorized to finalize approvals.

### 5.2 Hardened `fn_finalize_quotation_approval` Contract

To eliminate privilege escalation, search path hijacking, and dynamic injection risks, `fn_finalize_quotation_approval` adheres to the following contract:

```sql
CREATE OR REPLACE FUNCTION public.fn_finalize_quotation_approval(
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
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_version RECORD;
  v_request RECORD;
BEGIN
  -- Contract Invariant 1: Role Authentication via PostgreSQL Engine (Strictly finalizer role)
  IF pg_catalog.session_user != 'automora_approval_finalizer' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize quotation approvals.', pg_catalog.session_user
      USING ERRCODE = '42501';
  END IF;

  -- Contract Invariant 2: Lock and verify target quotation version using schema-qualified reference
  SELECT id, status, organization_id, quotation_id
  INTO v_version
  FROM public.quotation_versions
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
  FROM public.approval_requests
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
  UPDATE public.quotation_versions
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = pg_catalog.clock_timestamp()
  WHERE id = p_version_id;

  -- Contract Invariant 6: Activity audit append
  INSERT INTO public.quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via cryptographic finalization service.',
    pg_catalog.jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;

-- Contract Invariant 7: Ownership, Safe search_path, and Strict Execution Lockdown
ALTER FUNCTION public.fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION public.fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_finalize_quotation_approval TO automora_approval_finalizer;

-- Contract Invariant 8: Column-Level Privilege Revocations on quotation_versions
REVOKE UPDATE (status, approval_proof_digest, approval_proof, approved_by, approved_at)
  ON public.quotation_versions FROM automora_app;
```

---

## 6. CRIT-02: Authentic Decision Provenance (Beyond Eligible Actor IDs)

### 6.1 Distinguishing Eligibility from Authenticated Decision Proof

Recording an approver's UUID in `actor_user_id` merely establishes **eligibility** (the user holds an authorized role). If `automora_app` possesses write access to `approval_decision_records`, an attacker exploiting SQL injection can insert forged decisions attributed to valid approver UUIDs without those users ever commanding an approval.

### 6.2 Decision Persistence Lockdown

1. **Table Privilege Revocation:**
   ```sql
   REVOKE INSERT, UPDATE, DELETE ON public.approval_decision_records FROM automora_app;
   GRANT SELECT ON public.approval_decision_records TO automora_app;
   GRANT SELECT, INSERT ON public.approval_decision_records TO automora_approval_finalizer;
   ```
2. **Authenticated Decision Command Ingestion:**
   - Approver authenticates at API Gateway via verified RS256 JWT bearer token.
   - API Gateway forwards an **Authenticated Decision Command Envelope** to `automora-finalizer-svc` over mTLS.
   - The Finalizer Service verifies the command envelope, validates stage quorum and eligibility under lock, and writes the decision record directly to `approval_decision_records` using its privileged `automora_approval_finalizer` database role.
   - **Result:** An attacker with SQL injection in `automora-api-svc` connecting as `automora_app` **cannot insert fake decisions into PostgreSQL under any circumstances.**
3. **Decision Record Provenance Columns:**
   - `auth_token_jti`: Unique JWT ID proving authenticated session origin.
   - `auth_session_hash`: Hash of the cryptographic bearer token.
   - `idempotency_key`: Prevents duplicate decision recording on network retries.
   - `provenance_signature`: HMAC-SHA256 sealing the decision record fields upon insertion.

---

## 7. CRIT-03: Constrained KMS Signing Authority

### 7.1 Independent Pre-Signing Validation Pipeline

`automora-finalizer-svc` cannot be used as an open signing proxy. Before calling KMS `kms:Sign`, the Finalizer independently validates:

1. **Quotation Content Digest:** Independently rebuilds RFC 8785 JSON canonical string from `quotation_versions` and `quotation_line_items` and hashes with SHA-256; asserts match with `approval_requests.content_digest`.
2. **Policy Re-Evaluation:** Loads the immutable active policy version and re-evaluates all rule predicates against quotation attributes.
3. **Actor Memberships:** Queries `organization_memberships` asserting every decision actor is `status = 'ACTIVE'`.
4. **Segregation of Duties:** Verifies that no decision actor is equal to `quotation_versions.created_by`.
5. **Stage Quorums:** Mathematically verifies that every required stage quorum (`ALL_REQUIRED`, `MAJORITY`, `ANY_APPROVER`) is met.

### 7.2 Exact Proof Payload Envelope Signed by KMS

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

### 7.3 Crash-Safe Durable Signing State Machine (`approval_signing_attempts`)

AWS KMS `kms:Sign` is a stateless data-plane operation that does not accept an idempotency token and cannot query previous signatures by `RequestId`. Because KMS uses hardware TRNGs for ECDSA nonces, successive calls produce distinct valid signatures for the same digest.

To guarantee crash-safety, idempotency, and reconciliation without deadlocks, `public.approval_signing_attempts` enforces a strict 7-state lifecycle:

1. **`PREPARED`:** Attempt initialized by the Finalizer worker with canonical digest and proof payload. No network call dispatched.
2. **`SIGNING_DISPATCHED`:** Worker claims row under lease (`leased_by_worker_id`, `lease_expires_at = pg_catalog.clock_timestamp() + INTERVAL '30 seconds'`) and dispatches HTTP POST to AWS KMS.
3. **`OUTCOME_UNKNOWN`:** Network timeout occurred, TCP socket closed prematurely, or HTTP 500/503 returned before response body was read.
4. **`SIGNED`:** Signature received over TLS, parsed as ASN.1 DER, and verified locally via `crypto.verify()`.
5. **`FINALIZED`:** `public.fn_finalize_quotation_approval(...)` committed in PostgreSQL; proof recorded in `approval_proof_records` and quotation version status set to `APPROVED`.
6. **`SUPERSEDED_ORPHAN`:** Valid signature received late or generated on a retried attempt after quotation was already finalized. Preserved for cryptographic audit reconciliation.
7. **`FAILED_TERMINAL`:** Non-retryable error (e.g. KMS key disabled, access denied).

#### Cardinality Invariants:

- Multiple physical KMS calls ($N_{\text{kms\_ops}} \ge 1$) and multiple persisted signatures ($N_{\text{persisted\_signatures}} \ge 1$) may exist across retried attempts.
- **Strict Finalized Invariant:** Database constraint `UNIQUE (approval_request_id)` on `public.approval_proof_records` guarantees that **exactly one proof is ever finalized** ($N_{\text{finalized\_proofs}} = 1$).

### 7.4 Comprehensive Finalizer Threat Model & Boundary Verification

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

## 8. HIGH-01: RLS & Tenant Confidentiality Reality

### 8.1 GUC-Based RLS Limitations under Raw SQL Execution

In benign runtime, `SET LOCAL app.current_tenant_id` guarantees that developer query bugs cannot leak records across tenants. However, under arbitrary SQL execution as `automora_app`, an attacker can issue `SET app.current_tenant_id = '<victim_tenant_id>'` and read cross-tenant records.

This limitation is formally documented in `SEC-EXC-2026-001` (`DRAFT_PENDING_EXECUTIVE_APPROVAL`), requiring explicit acceptance by the Chief Information Security Officer (CISO) and Chief Technology Officer (CTO), expiring May 15, 2027, and restricting production deployments (no shared multi-tenancy for FedRAMP/HIPAA customers; mandatory AST query linting).

### 8.2 Distinct Confidentiality vs Integrity Boundaries

- **Tenant Data Confidentiality:** Enforced at the **Application Tier** via strict SQL parameterization, Zod input validation, zero dynamic SQL concatenation, and authenticated JWT tenant claims.
- **Quotation Approval Integrity:** Enforced at the **Database Kernel & KMS Boundary** via role privilege revocation, kernel triggers asserting `SESSION_USER`, and HSM-backed digital signatures.

---

## 9. HIGH-03: Key Revocation Policy & RFC 3161 Timestamp Semantics

An RFC 3161 Time-Stamp Token (TST) proves that a signature existed no later than the timestamp time ($t_{\text{sig}} \le t_{\text{TST}}$); it does not prove creation before the start of a compromise window.

```
┌──────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│ Event / Category                     │ Operational & Verification Behavior                     │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Routine Key Retirement               │ - Key status transitions to RETIRED_VERIFY_ONLY.        │
│ (Annual Rotation)                    │ - Signing disabled; verification allowed indefinitely.  │
│                                      │ - All historical quotations remain 100% valid.          │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Emergency Key Revocation             │ - Key status transitions to REVOKED in Cloud KMS.       │
│ (Compromised IAM / Key Suspected)    │ - Published in KeyRevocationRegistry with window.       │
│                                      │ - Signatures BEFORE compromise_start: VALID.            │
│                                      │ - Signatures IN compromise window: SUSPECT (quarantine).│
│                                      │ - Signatures AFTER revocation: REJECTED.                │
│                                      │ - Signatures WITHOUT independent timestamp: REJECTED.   │
├──────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Registry Unavailable Failure Mode    │ - Fail-closed: Downstream services throw                │
│                                      │   RevocationRegistryUnavailableError and halt.          │
└──────────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## 10. HIGH-05: KMS Interoperability & Signature Verification Compatibility

1. **Algorithm Specification:** `ECDSA_SHA_256` on curve NIST P-256 (secp256r1).
2. **Digest Transmission:** Sends `MessageType: 'DIGEST'` with 32-byte SHA-256 buffer to KMS `kms:Sign`.
3. **Signature Format Standardization (ASN.1 DER):**
   - Standardizes on **ASN.1 DER sequence format** (`SEQUENCE { r INTEGER, s INTEGER }`, base64 encoded).
   - Node.js native `crypto.verify('sha256', digest, publicKey, signature)` expects ASN.1 DER.
   - When integrating with GCP KMS (which returns raw $R \parallel S$), the finalizer converts raw format to ASN.1 DER prior to database persistence.
4. **Non-Assumption of Deterministic k (RFC 6979):**
   Automora does **not** assume RFC 6979 deterministic signatures. KMS HSMs utilize hardware TRNGs for nonce $k$. Verification relies on mathematical curve validation via `crypto.verify()`, **never string comparison**.

---

## 11. Workflow Poisoning & Safe Escalation Guardrails

1. **Workflow Poisoning Defense:**
   - Partial unique indexes (`uq_approval_requests_single_active`, `uq_approval_requests_single_approved`) prevent duplicate active or approved requests.
   - Injected fake decisions are rejected by the finalizer because it independently verifies tenant active membership and stage templates.
2. **Safe Role-Based Escalation:**
   - `ORG_ADMIN` is an administrative tenant role and cannot act as a commercial signatory without explicit operational role assignment.
   - When an approver is unavailable, the workflow escalates to the designated operational role (e.g. `MANAGING_DIRECTOR`).
   - If an `ORG_ADMIN` reassigns a task, the API strictly prevents reassigning to the quotation submitter.
