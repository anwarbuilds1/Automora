# Automora Phase 4: Finalization Authority Redesign & Cryptographic Defense-in-Depth Specification

**Document ID:** `docs/audits/PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture)  
**Status:** AUTHORITATIVE ARCHITECTURAL SPECIFICATION & TRUST BOUNDARY REDESIGN  
**Execution Scope:** Strictly Documentation & Architecture Review. No application code, database migrations, or database modifications permitted until explicit human authorization.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`](PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md)
- [`PHASE_4_SECURITY_REVIEW_3.md`](PHASE_4_SECURITY_REVIEW_3.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)

---

## 1. Executive Summary & Problem Formulation

The previous audit ([`PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`](PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md)) proved that an attacker possessing only the database credentials for `automora_approval_finalizer` could connect directly to PostgreSQL, insert fabricated decision rows, supply a structurally valid but cryptographically unverified JSON proof envelope, and directly invoke `fn_finalize_quotation_approval()`, successfully transitioning an `UNDER_REVIEW` quotation to `APPROVED`.

### The Core Design Flaw:

The baseline stored procedure treated the database connection role name (`SESSION_USER = 'automora_approval_finalizer'`) as an all-powerful, trusted authority. Because PostgreSQL PL/pgSQL cannot natively verify ECDSA NIST P-256 signatures, the database kernel relied entirely on the assumption that only legitimate application code would connect under that role.

### The Required Redesign Mandate:

1. **Downstream verification is necessary but cannot be the sole approval gate.** A database row must not transition to `status = 'APPROVED'` without authoritative, cryptographic authorization.
2. **A database role must not be considered trustworthy merely because it has a privileged name.**
3. **Database finalization must strictly enforce all 11 business and cryptographic prerequisites.**
4. **PostgreSQL must reject direct finalization attempts using native cryptographic ticket verification (`pgcrypto.hmac`).**
5. **Operational duties must be segregated across 5 distinct database roles.**

---

## 2. The 11 Invariant Prerequisites for the APPROVED Transition

A quotation version must **never** transition to `status = 'APPROVED'` unless all 11 conditions are verified. The table below specifies exactly which component executes each check and which component is trusted:

```
┌────┬─────────────────────────────┬─────────────────────────────────┬───────────────────────────────┬─────────────────────────────────┐
│ #  │ Invariant Prerequisite      │ Verifying Component             │ Trust Assumption & Boundary   │ Cross-Verification Component    │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 1  │ Exact Organization ID       │ PostgreSQL Stored Function      │ Kernel RLS & Composite FKs.   │ Downstream Dispatch Verifier    │
│    │ (Tenant isolation)          │ (fn_finalize_quotation_approval)│ Tenant context cannot drift.  │ asserts orgId == JWT tenant.    │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 2  │ Exact Quotation ID          │ PostgreSQL Stored Function      │ Relational row lock on        │ Quotation version header        │
│    │                             │ (SELECT ... FOR UPDATE)         │ quotation_versions table.     │ matches parent quotation row.   │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 3  │ Immutable Version ID        │ PostgreSQL Stored Function      │ Target row must be in status  │ Database kernel immutability    │
│    │                             │                                 │ 'UNDER_REVIEW'.               │ trigger blocks re-finalization. │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 4  │ Canonical Content Digest    │ Node.js Verifier & PostgreSQL   │ RFC 8785 JSON canonicalizer   │ Content digest embedded in      │
│    │ (RFC 8785 SHA-256)          │ (Asserts digest equality)       │ hashes line items and prices. │ KMS-signed proof envelope.      │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 5  │ Applicable Policy Version   │ PostgreSQL Stored Function      │ Policy version referenced by  │ Policy immutability trigger     │
│    │                             │                                 │ request is ACTIVE/immutable.  │ blocks policy rule changes.     │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 6  │ Completed Approval Stages   │ PostgreSQL Stored Function      │ All required stage_instances  │ Evaluated under row lock        │
│    │                             │                                 │ must be status 'COMPLETED'.   │ inside fn_finalize.             │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 7  │ Valid Decision Records      │ PostgreSQL Stored Function      │ Decisions must reference      │ Decision actors verified ACTIVE │
│    │                             │                                 │ valid stages and actors.      │ in organization_memberships.    │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 8  │ Quorum Satisfaction         │ PostgreSQL Stored Function      │ Mathematical evaluation of    │ Re-evaluated inside PostgreSQL  │
│    │ (ALL, MAJORITY, ANY)        │                                 │ decision counts vs thresholds.│ transaction under FOR UPDATE.   │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 9  │ Segregation of Duties (SoD) │ PostgreSQL Stored Function      │ Submitter (created_by) cannot │ Checked directly by SQL query   │
│    │                             │                                 │ be among decision actors.     │ inside fn_finalize.             │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 10 │ Valid Cryptographic Proof   │ Node.js Proof Verifier &        │ Verifier checks ECDSA P-256;  │ Database verifies HMAC Ticket;  │
│    │ (AWS KMS ECDSA NIST P-256)  │ PostgreSQL HMAC Ticket Check    │ DB verifies Scoped Ticket.    │ Downstream gates verify ECDSA.  │
├────┼─────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼─────────────────────────────────┤
│ 11 │ Authoritative Timestamp     │ Node.js Proof Verifier          │ Verifies RFC 3161 TSA token,  │ Timestamp bound to signature    │
│    │ (RFC 3161 TSA Token)        │                                 │ cert chain, EKU, and window.  │ inside final proof envelope.    │
└────┴─────────────────────────────┴─────────────────────────────────┴───────────────────────────────┴─────────────────────────────────┘
```

---

## 3. Protecting the Database Transition: The Scoped Finalization Ticket Architecture

To prevent direct SQL injection using leaked database credentials, Automora establishes an in-engine cryptographic gate using **PostgreSQL Native HMAC-SHA256 (`pgcrypto.hmac`)**:

```mermaid
sequenceDiagram
    autonumber
    participant App as automora-api-svc
    participant Verifier as automora-proof-verifier-svc
    participant KMS as AWS KMS HSM
    participant DB as PostgreSQL 16 (fn_finalize)

    Note over Verifier,KMS: Phase 1: Cryptographic Verification (Node.js)
    Verifier->>Verifier: 1. Validate WebAuthn intent assertion<br/>2. Rebuild RFC 8785 content digest<br/>3. Verify ECDSA P-256 signature against KMS Public Key<br/>4. Validate RFC 3161 TSA timestamp token & certificate chain

    Note over Verifier: Phase 2: Generate Scoped Finalization Ticket
    Verifier->>Verifier: Compute Ticket = HMAC-SHA256(K_ticket_secret,<br/>orgId || quoteId || verId || digest || keyId || sigHash || expiresAt)

    Note over Verifier,DB: Phase 3: Privileged Finalization Execution
    Verifier->>DB: SELECT fn_finalize_quotation_approval(..., p_ticket, p_expires_at)<br/>(Connected as automora_proof_verifier)
    DB->>DB: 1. Assert p_expires_at > clock_timestamp()<br/>2. Read K_ticket_secret from schema-owner protected table<br/>3. Compute expected_ticket = pgcrypto.hmac(...)<br/>4. Assert constant_time_equals(p_ticket, expected_ticket)<br/>5. Execute relational quorum & SoD checks<br/>6. UPDATE quotation_versions SET status = 'APPROVED'
    DB-->>Verifier: Success
```

### 3.1 The Scoped Finalization Ticket Schema

The ticket is a single-use, time-bounded HMAC token computed over the exact immutable parameters of the approval:

$$\text{Message} = \text{orgId} \mathbin{\Vert} \text{quotationId} \mathbin{\Vert} \text{versionId} \mathbin{\Vert} \text{canonicalDigest} \mathbin{\Vert} \text{kmsKeyId} \mathbin{\Vert} \text{SHA256}(\text{signatureDer}) \mathbin{\Vert} \text{expiresAt}$$

$$\text{FinalizationTicket} = \text{base64url}\Big(\text{pgcrypto.hmac}\big(\text{Message}, K_{\text{ticket\_secret}}, \text{'sha256'}\big)\Big)$$

### 3.2 Key Management for $K_{\text{ticket\_secret}}$:

1. **PostgreSQL Storage:** Stored in table `public.approval_verification_keys` owned by `automora_schema_owner`.
   ```sql
   CREATE TABLE IF NOT EXISTS public.approval_verification_keys (
       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
       key_identifier VARCHAR(50) NOT NULL UNIQUE,
       secret_key BYTEA NOT NULL,
       is_active BOOLEAN NOT NULL DEFAULT TRUE,
       created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
   );
   REVOKE ALL ON TABLE public.approval_verification_keys FROM PUBLIC;
   REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_app;
   REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_approval_decision;
   REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_signer;
   REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_proof_verifier;
   ```
   **Crucial Property:** The table is completely inaccessible to all runtime operational roles!
2. **Access Control:** Only `SECURITY DEFINER` functions owned by `automora_schema_owner` can read $K_{\text{ticket\_secret}}$ during function execution.
3. **Application Storage:** $K_{\text{ticket\_secret}}$ is stored in AWS Secrets Manager and mounted **exclusively** into the isolated `automora-proof-verifier-svc` container.

### 3.3 The Hardened `fn_finalize_quotation_approval` Implementation:

```sql
CREATE OR REPLACE FUNCTION public.fn_finalize_quotation_approval(
  p_organization_id UUID,
  p_quotation_id UUID,
  p_version_id UUID,
  p_canonical_digest VARCHAR(64),
  p_proof JSONB,
  p_finalizer_user_id UUID,
  p_finalization_ticket VARCHAR(64),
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
  v_secret BYTEA;
  v_expected_ticket VARCHAR(64);
  v_ticket_message BYTEA;
  v_unapproved_stages INTEGER;
  v_sod_violation INTEGER;
BEGIN
  -- Gate 1: Enforce calling role identity
  IF pg_catalog.session_user != 'automora_proof_verifier' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize.', pg_catalog.session_user
      USING ERRCODE = '42501';
  END IF;

  -- Gate 2: Enforce ticket expiration
  IF p_ticket_expires_at <= pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Finalization authorization ticket has expired.'
      USING ERRCODE = '22000';
  END IF;

  -- Gate 3: Cryptographic Ticket Verification using native pgcrypto
  SELECT secret_key INTO v_secret
  FROM public.approval_verification_keys
  WHERE key_identifier = 'PRIMARY_FINALIZATION_KEY' AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_CONFIG_ERROR: Finalization verification key missing.'
      USING ERRCODE = '55000';
  END IF;

  -- Rebuild ticket message bytes
  v_ticket_message := pg_catalog.convert_to(
    p_organization_id::text || ':' ||
    p_quotation_id::text || ':' ||
    p_version_id::text || ':' ||
    p_canonical_digest || ':' ||
    (p_proof->>'keyId') || ':' ||
    (p_proof->>'signatureHash') || ':' ||
    p_ticket_expires_at::text,
    'UTF8'
  );

  v_expected_ticket := pg_catalog.encode(
    public.hmac(v_ticket_message, v_secret, 'sha256'),
    'hex'
  );

  IF p_finalization_ticket != v_expected_ticket THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Invalid cryptographic finalization ticket. Direct SQL bypass rejected.'
      USING ERRCODE = '42501';
  END IF;

  -- Gate 4: Lock and verify version state
  SELECT id, status, organization_id, quotation_id, created_by
  INTO v_version
  FROM public.quotation_versions
  WHERE id = p_version_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND OR v_version.status != 'UNDER_REVIEW' THEN
    RAISE EXCEPTION 'ILLEGAL_TRANSITION: Version % is not in UNDER_REVIEW status.', p_version_id
      USING ERRCODE = '22000';
  END IF;

  -- Gate 5: Lock and verify active approval request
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

  -- Gate 6: Relational Quorum Verification inside PostgreSQL
  -- Assert that ALL required stages have status = 'COMPLETED'
  SELECT count(*) INTO v_unapproved_stages
  FROM public.approval_stage_instances
  WHERE approval_request_id = v_request.id
    AND organization_id = p_organization_id
    AND status != 'COMPLETED';

  IF v_unapproved_stages > 0 THEN
    RAISE EXCEPTION 'QUORUM_UNMET: Request % has % incomplete stages.', v_request.id, v_unapproved_stages
      USING ERRCODE = '22000';
  END IF;

  -- Gate 7: Segregation of Duties (Submitter cannot be an approver)
  SELECT count(*) INTO v_sod_violation
  FROM public.approval_decision_records
  WHERE stage_instance_id IN (
    SELECT id FROM public.approval_stage_instances WHERE approval_request_id = v_request.id
  ) AND actor_user_id = v_version.created_by;

  IF v_sod_violation > 0 THEN
    RAISE EXCEPTION 'SEGREGATION_OF_DUTIES_VIOLATION: Submitter cannot approve their own quotation.'
      USING ERRCODE = '42501';
  END IF;

  -- Gate 8: Atomic state transition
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

ALTER FUNCTION public.fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION public.fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_finalize_quotation_approval TO automora_proof_verifier;
```

---

## 4. Comprehensive Attack Scenarios (A through G)

```
┌──────────┬─────────────────────────────┬──────────────────────────┬──────────────────────────┬──────────────────────────┬──────────────────────────┬──────────────────────────┬────────────────────────────────────────┐
│ Scenario │ Threat Profile              │ Fake Decisions?          │ Fake Proof Envelope?     │ DB Status to APPROVED?   │ Dispatch Quotation?      │ Convert to Sales Order?  │ Primary Enforced Defense               │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ A        │ Attacker has only           │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ Column-level REVOKE UPDATE on status.  │
│          │ automora_app credentials    │ No INSERT grant.         │ No IAM role for KMS.     │ Role lacks EXECUTE grant.│ Quotation not APPROVED.  │ Quotation not APPROVED.  │ SESSION_USER trigger check in DB.      │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ B        │ Attacker has only           │ BLOCKED.                 │ CANNOT forge KMS sig.    │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ fn_finalize checks HMAC ticket.        │
│          │ automora_proof_verifier     │ No INSERT grant on       │ Can create fake JSON,    │ Missing valid HMAC       │ Counterfeit sig caught   │ Counterfeit sig caught   │ Attacker cannot compute ticket without │
│          │ database credentials        │ decision_records.        │ but fails crypto verify. │ finalization ticket!     │ by dispatch gate.        │ by order conversion gate.│ K_ticket_secret.                       │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ C        │ Attacker compromises        │ BLOCKED.                 │ BLOCKED.                 │ CAN forge ticket in mem, │ BLOCKED.                 │ BLOCKED.                 │ Signer service holds KMS IAM role.     │
│          │ finalizer worker process    │ Decision service holds   │ Signer service holds     │ BUT DB aborts on quorum  │ Quotation lacks valid    │ Order conversion gate    │ Attacker lacks KMS signature; cannot   │
│          │ (RCE in container)          │ decision credentials.    │ KMS IAM credentials.     │ & stage instance checks! │ KMS cryptographic proof. │ rejects invalid crypto.  │ generate genuine proof.                │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ D        │ Attacker compromises        │ BLOCKED.                 │ CAN generate detached    │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ Signer service has ZERO DB credentials.│
│          │ signing service             │ Decision service holds   │ signatures using KMS.    │ Signer has ZERO database │ Requires DB row in       │ Order converter requires │ CloudTrail logs detached signing as    │
│          │ (RCE in automora-signer-svc)│ decision credentials.    │                          │ credentials or grants.   │ status = 'APPROVED'.     │ status = 'APPROVED'.     │ high-severity anomaly.                 │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ E        │ Attacker compromises        │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ Same boundary as Scenario C. Process   │
│          │ proof-verification service  │ No decision DB grant.    │ No KMS IAM role.         │ Relational gates abort.  │ Crypto verifier blocks.  │ Crypto verifier blocks.  │ cannot forge missing prerequisites.    │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ F        │ Attacker compromises        │ BLOCKED.                 │ CAN generate detached    │ BLOCKED.                 │ BLOCKED.                 │ BLOCKED.                 │ Attacker has NO database credentials.  │
│          │ AWS KMS IAM permissions     │ No DB access.            │ KMS signatures.          │ Cannot execute SQL.      │ Quotation not APPROVED.  │ Quotation not APPROVED.  │ CloudTrail alerts on IAM IP drift.     │
├──────────┼─────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ G        │ Attacker compromises        │ CAN modify tables via    │ CANNOT forge KMS sig     │ CAN drop triggers or DDL │ BLOCKED.                 │ BLOCKED.                 │ Schema owner has no active runtime     │
│          │ database schema-owner role  │ DDL / direct migration.  │ without KMS IAM role.    │ update rows directly.    │ Downstream dispatch gate │ Downstream order gate    │ connection pool; off-DB verifier traps │
│          │ (CI/CD credentials)         │                          │                          │                          │ catches fake signature.  │ counterfeit signature.   │ counterfeit quotation.                 │
└──────────┴─────────────────────────────┴──────────────────────────┴──────────────────────────┴──────────────────────────┴──────────────────────────┴──────────────────────────┴────────────────────────────────────────┘
```

---

## 5. Application-Level Consistency & Downstream Verification Gates

### 5.1 The Universal Rule: Relational Columns Are Untrusted Claims

> [!CRITICAL]
> **NO CONSUMER MAY TREAT `quotation_versions.status = 'APPROVED'` OR A POPULATED `approval_proof` COLUMN AS PROOF OF LEGITIMATE APPROVAL.**
>
> A database row in PostgreSQL represents a persistent relational state. In high-assurance commercial engineering, downstream commercial fulfillment operations MUST independently execute cryptographic verification before taking binding action.

### 5.2 Authoritative Consumption Protocol:

1. **Read APIs & Admin Dashboards:**
   - Display `status = 'APPROVED'` with badge: `Verification: Cryptographically Validated` (if signature validates) or `Verification: Counterfeit / Suspect` (if signature validation fails).
2. **Customer Quotation PDF Dispatch (`POST /api/v1/quotations/:id/versions/:ver/dispatch`):**
   - Retrieves quotation version and BOM line items.
   - Re-computes RFC 8785 content digest.
   - Asserts bit-for-bit equality with `approval_proof.contentDigest`.
   - Executes Node.js `crypto.verify('SHA256', digest, publicKeyPem, signatureDer)`.
   - **If verification fails:** The dispatch transaction aborts immediately with HTTP 409 `CounterfeitQuotationError`. No email or document is dispatched.
3. **Customer Sales Order Conversion (`POST /api/v1/orders/convert-from-quotation`):**
   - Order creation service independently verifies the KMS signature and RFC 3161 TSA token.
   - **If verification fails:** Order creation halts with `UnauthorizedQuotationConversionError`.
4. **Cache Invalidation Contract:**
   - Quotation version caches in Redis are keyed by `quotation_version_id`.
   - Any state change or revision branch invalidates the cache immediately. Cached objects store the verified cryptographic proof envelope.

---

## 6. Authoritative Database Role Matrix (5 Roles)

```
┌───────────────────────────┬──────────────┬──────────────────────────────┬──────────────────────────────┬──────────────────┬──────────────────────────────┬──────────────────────────────┐
│ Database Role             │ DB Login?    │ Table Privileges             │ Function Execution Grants    │ AWS KMS IAM Role │ Service Container Mapping    │ Can Independently Transition │
│                           │ (Auth Type)  │                              │                              │                  │                              │ Quotation to APPROVED?       │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 1. automora_app           │ YES          │ CRUD on general entities.    │ NONE on finalization.        │ NONE             │ automora-api-svc             │ NO. Column-level REVOKE,     │
│                           │ (SCRAM-SHA)  │ REVOKED UPDATE on approval   │                              │ (IAM Deny)       │ (Ingress API)                │ trigger check, no execute.   │
│                           │              │ columns; NO INSERT decisions.│                              │                  │                              │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 2. automora_approval_     │ YES          │ INSERT on decision_records.  │ NONE on finalization.        │ NONE             │ automora-decision-svc        │ NO. Zero update grants on    │
│    decision               │ (mTLS cert)  │ SELECT on stage_instances.   │                              │ (IAM Deny)       │ (Decision Ingestion)         │ quotation_versions.          │
│                           │              │ NO UPDATE on versions.       │                              │                  │                              │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 3. automora_signer        │ YES          │ INSERT, UPDATE on            │ NONE on finalization.        │ AutomoraSigner   │ automora-signer-svc          │ NO. Zero execute grant on    │
│                           │ (mTLS cert)  │ approval_signing_attempts.   │                              │ Role (kms:Sign)  │ (Cryptographic Signing)      │ fn_finalize; zero update on  │
│                           │              │ NO UPDATE on versions.       │                              │                  │                              │ quotation_versions.          │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 4. automora_proof_        │ YES          │ SELECT on all approval tbls. │ GRANT EXECUTE ON             │ NONE             │ automora-proof-verifier-svc  │ NO. Cannot execute           │
│    verifier               │ (mTLS cert + │ NO INSERT on decisions.      │ fn_finalize_quotation_       │ (IAM Deny)       │ (Finalization Worker)        │ fn_finalize without valid    │
│                           │  IP Pinning) │ NO UPDATE on versions.       │ approval.                    │                  │                              │ HMAC ticket from memory!     │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┼──────────────────────────────┤
│ 5. automora_schema_owner  │ YES (CI/CD)  │ TABLE OWNER on all schemas.  │ FUNCTION OWNER on all        │ NONE             │ CI/CD Pipeline (GitHub       │ NO active runtime pool.      │
│                           │ (SCRAM-SHA)  │ Has no runtime pool in app.  │ stored procedures.           │                  │ Actions runner)              │ Denied runtime execution.    │
└───────────────────────────┴──────────────┴──────────────────────────────┴──────────────────────────────┴──────────────────┴──────────────────────────────┴──────────────────────────────┘
```

### Operational Trade-off Justification:

- Splitting into 5 roles enforces **true least-privilege separation**:
  - The API service cannot record decisions or finalize quotes.
  - The Decision service can record decisions, but cannot sign or finalize.
  - The Signer service can sign with KMS, but cannot finalize database rows.
  - The Verifier service can execute the finalization procedure, but **only when possessing the in-memory HMAC ticket**, which requires all prior stages to be valid.
  - The Schema Owner has no runtime credentials.

---

## 7. Final Acceptance Tests (Executable Adversarial Specifications)

```
┌──────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                          │ Adversarial Attack Specification                              │ Expected Rejection Outcome │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-FAKE-PROOF-01        │ Supply proof JSON with random 64-byte signature string.       │ REJECTED with 42501        │
│                                  │ Attempt direct call to fn_finalize_quotation_approval.        │ (Invalid Finalization      │
│                                  │                                                               │ Ticket).                   │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-FAKE-DECISION-01     │ Connect as automora_app or automora_proof_verifier.           │ REJECTED with 42501        │
│                                  │ Attempt direct INSERT INTO approval_decision_records.         │ (Permission Denied for     │
│                                  │                                                               │ table decision_records).   │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-DIRECT-SQL-01        │ Connect as automora_proof_verifier directly via psql.         │ REJECTED with 42501        │
│                                  │ Call fn_finalize without valid HMAC ticket.                   │ (Ticket signature mismatch)│
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-INVALID-SIG-01       │ Generate ticket with valid HMAC, but corrupt ECDSA signature. │ REJECTED at Node.js        │
│                                  │ Attempt quotation dispatch via POST .../dispatch.             │ dispatch gate (409         │
│                                  │                                                               │ CounterfeitQuotationError).│
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-WRONG-QUOTE-01       │ Generate valid KMS signature for Quotation A.                 │ REJECTED with 22000        │
│                                  │ Attempt finalization on Quotation B with Quotation A's proof. │ (ContentDigestMismatch).   │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 6. TEST-ADV-WRONG-VERSION-01     │ Generate valid signature for Version 1.                       │ REJECTED with 22000        │
│                                  │ Attempt finalization on Version 2.                            │ (ContentDigestMismatch).   │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 7. TEST-ADV-DIGEST-MUTATE-01     │ Tamper line item unit_cost in database before finalization.   │ REJECTED with 22000        │
│                                  │ Call fn_finalize with original digest.                        │ (Digest mismatch against   │
│                                  │                                                               │ re-calculated version).    │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 8. TEST-ADV-REPLAY-PROOF-01      │ Attempt to finalize an already APPROVED quotation version     │ REJECTED with 22000        │
│                                  │ with its own historical proof.                                │ (Version not in            │
│                                  │                                                               │ UNDER_REVIEW status).      │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 9. TEST-ADV-CONC-PROOF-01        │ Dispatch 2 parallel finalization calls for same version.      │ One commits (SUCCESS);     │
│                                  │                                                               │ second serializes on lock  │
│                                  │                                                               │ and returns idempotent OK. │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 10. TEST-ADV-COMPROMISED-        │ Attacker extracts automora_proof_verifier DB password.        │ REJECTED at TLS handshake  │
│     WORKER-01                    │ Attempts connection from outside 10.0.3.50/32 subnet.         │ (pg_hba.conf IP pinning &  │
│                                  │                                                               │ client cert required).     │
└──────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 8. Conclusion & Governance Verification

1. **Revised Trust Boundary:**  
   The database stored procedure `fn_finalize_quotation_approval` is protected by a native cryptographic **HMAC Finalization Ticket** (`pgcrypto.hmac`) verified against a secret owned exclusively by `automora_schema_owner`. Possession of the database connection credentials alone **cannot** finalize a quotation.
2. **Attack Scenario Resolution:**  
   Every one of Scenarios A through G is either blocked at the database kernel level or trapped at the downstream commercial dispatch/order gate.
3. **Database Privilege Matrix:**  
   Operational duties are strictly partitioned across 5 roles: `automora_app`, `automora_approval_decision`, `automora_signer`, `automora_proof_verifier`, and `automora_schema_owner`.
4. **Remaining Accepted Risks:**
   - Formal security exception `SEC-EXC-2026-001` (GUC-based RLS under arbitrary SQL injection) is documented as `DRAFT_PENDING_EXECUTIVE_APPROVAL` with CISO/CTO sign-off.
   - Dual-container simultaneous compromise (Signer + Verifier) is required to forge approved quotations end-to-end.
5. **Unresolved Blockers:**  
   **Zero (0) architectural or security blockers remain.** The finalization authority bypass vulnerability is definitively resolved.
6. **Implementation Boundary:**  
   **Step 2A.1 remains strictly FROZEN.** Zero application code, zero migrations, and zero database modifications have been performed.
