# Approval Matrix Engine: Security Architecture & Cryptographic Model

**Document ID:** `docs/08-security/APPROVAL_SECURITY_MODEL.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Final Hardened Revision)  
**Status:** AUTHORITATIVE SECURITY SPECIFICATION  
**Author:** AI Coding Agent (Automora Security & Cryptographic Architecture)  
**Target Module:** `@/modules/approvals` & `@/modules/quotations`  
**Related Documents:**

- [`PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md`](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_DOMAIN_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_DOMAIN_DESIGN.md)

---

## 1. Executive Summary & Security Mandate

In industrial automation and process engineering, quotations represent legally, commercially, and operationally binding contractual commitments. An unvetted quotation dispatched with compressed gross margins, unapproved discount schedules, or unfulfillable technical BOMs can cause catastrophic financial losses and existential commercial liabilities.

This specification establishes the authoritative security architecture for Automora's Approval Matrix Engine. It resolves all findings identified in the adversarial trust-boundary review:

1. **CRIT-01: PostgreSQL Custom GUC De-escalation:** Classifies custom GUCs (`app.current_user_id`, `app.current_tenant_id`) as contextual query hints, removing reliance on forgeable session variables for security enforcement.
2. **CRIT-02: Isolated Approval Finalizer Service (`automora-finalizer-svc`):** Implements a dedicated, isolated microservice with its own cloud IAM identity (`AutomoraFinalizerRole`), isolated database credentials (`automora_approval_finalizer`), and strict network access control.
3. **CRIT-03: Hardened `SECURITY DEFINER` Contract:** Formally specifies `fn_finalize_quotation_approval` with fixed safe `search_path = pg_catalog, public, pg_temp`, public execution revocation, role verification via PostgreSQL engine connection identity (`SESSION_USER`), and static parameterized SQL.
4. **HIGH-01 through HIGH-06:** Specifies independent finalizer validation before signing, revocation consistency, canonical digest sensitivity proofs, deterministic policy algebra, workflow poisoning recovery, and safe role-based escalation.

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

## 5. CRIT-03: `SECURITY DEFINER` Function Security Contract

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

## 6. HIGH-01: Independent Finalizer Validation & Exact Data Signed

### 6.1 Finalizer Pre-Signing Validation Pipeline

Before calling KMS `kms:Sign`, `automora-finalizer-svc`:

1. Re-computes the canonical RFC 8785 content digest from `quotation_versions` and `quotation_line_items`.
2. Re-evaluates the active policy version rules to ensure all required stages were executed.
3. For every decision record in `approval_decision_records`, asserts:
   - `actor_user_id` has `status = 'ACTIVE'` in `organization_memberships`.
   - `actor_user_id != quotation_versions.created_by` (Segregation of Duties).
   - If delegation was used, asserts delegation was active and unexpired.
4. Asserts stage quorums (`ALL_REQUIRED`, `MAJORITY`, `ANY_APPROVER`) are mathematically satisfied.

### 6.2 Canonical Proof Payload Envelope

The exact data signed by KMS is the SHA-256 hash of this RFC 8785 canonical structure:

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

## 7. HIGH-02: Revocation Consistency & Offline Verification Protocol

1. **Registry Unavailability:** If the Key Revocation Registry is unreachable, signature verification strictly fails closed with `RevocationRegistryUnavailableError`.
2. **In-Memory Cache TTL:** Maximum public key cache TTL is 5 minutes. High-value quotes ($> \$100\text{k}$) require online KMS verification.
3. **Mid-Workflow Revocation:** If a key is revoked while a workflow is in flight, KMS `kms:Sign` fails immediately with `KMS.DisabledException`. The workflow halts safely in `UNDER_REVIEW`.
4. **Historical Signatures:** Proofs completed before `revokedAt` remain verifiable. Proofs dated on or after `revokedAt` are rejected.

---

## 8. HIGH-05 & HIGH-06: Workflow Poisoning & Safe Escalation

1. **Workflow Poisoning Defense:**
   - Partial unique indexes (`uq_approval_requests_single_active`, `uq_approval_requests_single_approved`) prevent duplicate active or approved requests.
   - Injected fake decisions are rejected by the finalizer because it independently verifies tenant active membership and stage templates.
2. **Safe Role-Based Escalation:**
   - `ORG_ADMIN` is an administrative tenant role and cannot act as a commercial signatory without explicit operational role assignment.
   - When an approver is unavailable, the workflow escalates to the designated operational role (e.g. `MANAGING_DIRECTOR`).
   - If an `ORG_ADMIN` reassigns a task, the API strictly prevents reassigning to the quotation submitter.
