# Automora Phase 4: Signer Authorization and Dual-Key Trust Review

**Document ID:** `docs/audits/PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture & Adversarial Review Team)  
**Status:** AUTHORITATIVE SIGNER TRUST & DUAL-KEY ADVERSARIAL AUDIT  
**Execution Scope:** Strictly Documentation & Security Architecture Review. Zero application code, zero database migrations, zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`](PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary & Verdict

This adversarial audit evaluates the **Signer Authorization Protocol** and the **Dual-Key Split-Knowledge Ticket Architecture** established in [`PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md).

The central inquiry is whether a compromised signer service—possessing container access, AWS KMS IAM permissions, the symmetric key $K_{\text{signer}}$, and database credentials—can forge authorization evidence and cause an unapproved quotation version to transition into a trusted `APPROVED` state.

### 1.1 The Brutal Security Reality of a Compromised Signer

In rigorous adversarial engineering, we reject all security theater:

1. **The Signer CAN Compute `Ticket_signer`:** Because `automora-signer-svc` holds $K_{\text{signer}}$ in memory and possesses the AWS KMS `kms:Sign` IAM privilege, an attacker with container RCE **can bypass all internal application pre-signing validation code**. The attacker can invoke AWS KMS to sign an arbitrary 32-byte digest and execute native HMAC-SHA256 using $K_{\text{signer}}$ to produce a mathematically valid `Ticket_signer`.
2. **AWS KMS is NOT an Authorization Gate:** AWS KMS HSM is a blind cryptographic coprocessor. It verifies IAM credentials and evaluates caller condition keys, but it has zero insight into quotation margins, line items, human approver intent, or policy quorum. A valid KMS signature DER proves that a private key signed 32 bytes; it **does not prove human approval**.
3. **`Ticket_signer` Alone Cannot Finalize a Quotation:** In the Dual-Key Architecture, `Ticket_signer` is NOT an approval finalizer. PostgreSQL stored procedure `fn_finalize_quotation_approval` strictly requires **co-authorization**:
   - $\text{Ticket}_{\text{signer}}$ (signed with $K_{\text{signer}}$) **AND**
   - $\text{Ticket}_{\text{verifier}}$ (signed with $K_{\text{verifier}}$, held exclusively by the independent verifier service) **AND**
   - Relational stage completion in PostgreSQL (`status IN ('APPROVED', 'SKIPPED')`) **AND**
   - Segregation of Duties (`created_by != actor_user_id`) **AND**
   - Execution strictly by the database role `automora_proof_verifier`.

### 1.2 Audit Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AUDIT VERDICT                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Standalone Signer Authority (Signer as Sole Approval Gate):       FAIL                 │
│ Dual-Key Split-Knowledge Architecture with Kernel Co-Auth:         PASS WITH CONDITIONS │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

**Conditions for Implementation Authorization:**

1. **Pre-Signing Validation Pipeline:** `automora-signer-svc` must execute independent verification of human WebAuthn assertions, active memberships, and stage instances before invoking AWS KMS during legitimate workflows.
2. **Dual-Key Enforcement in Database Kernel:** PostgreSQL procedure `fn_finalize_quotation_approval` must enforce both $\text{Ticket}_{\text{signer}}$ and $\text{Ticket}_{\text{verifier}}$ using keys from `approval_verification_keys`.
3. **Database Relational Guardrails:** Kernel Gate 6 (`approval_stage_instances` status verification) and Gate 7 (Segregation of Duties) must remain non-bypassable even when both cryptographic tickets are presented.
4. **Downstream Mandatory Verification:** PDF dispatch and Order conversion must mandate execution of `IAuthoritativeApprovalVerifier`.

---

## 2. Threat Model: Compromised Signer Service

```mermaid
flowchart TD
    subgraph Attacker_Boundary["Compromised Signer Workload (RCE / Memory Dump)"]
        ATTACKER["Attacker Control\n(automora-signer-svc)"]
        K_SIGNER["Symmetric Key:\nK_signer"]
        IAM_ROLE["AWS IAM Role:\nkms:Sign on KMS HSM"]
        DB_ROLE["Database Role:\nautomora_signer"]
        ATTACKER --> K_SIGNER
        ATTACKER --> IAM_ROLE
        ATTACKER --> DB_ROLE
    end

    subgraph AWS_KMS_Boundary["AWS KMS Boundary"]
        KMS["AWS KMS HSM\n(ECDSA NIST P-256)"]
        IAM_ROLE -->|1. kms:Sign(arbitrary digest)| KMS
        KMS -->|2. Returns SignatureDER| ATTACKER
    end

    subgraph Ticket_Synthesis["Symmetric Ticket Generation"]
        ATTACKER -->|3. Computes HMAC(M, K_signer)| T_SIGNER["Ticket_signer\n(Mathematically Valid)"]
    end

    subgraph PostgreSQL_Kernel["PostgreSQL 16 Security Kernel"]
        DB_GATE["fn_finalize_quotation_approval\n(SECURITY DEFINER)"]
        VAULT[("approval_verification_keys\nK_signer & K_verifier")]
        T_SIGNER -->|4. Submits Ticket_signer| DB_GATE
        DB_GATE -->|5. Asserts Ticket_verifier| FAIL1["ABORT 42501:\nMissing/Invalid Ticket_verifier"]
        DB_GATE -->|6. Asserts Relational Stages| FAIL2["ABORT 22000:\nQUORUM_UNMET (Pending Stages)"]
        DB_GATE -->|7. Asserts Session User| FAIL3["ABORT 42501:\nRole automora_signer NOT AUTHORIZED"]
    end

    style FAIL1 fill:#f99,stroke:#900,stroke-width:2px
    style FAIL2 fill:#f99,stroke:#900,stroke-width:2px
    style FAIL3 fill:#f99,stroke:#900,stroke-width:2px
```

### 2.1 Adversarial Evaluation of the 7 Signer Attack Vectors

| #     | Attack Vector                    | Attacker Action & Exploitation Trace                                                          | Privileges Used                                 | Database & Kernel Reaction                                                                                                                                                                        | Attack Outcome                |
| :---- | :------------------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------- |
| **1** | **Arbitrary Digest Signing**     | Calls AWS KMS `kms:Sign` on an arbitrary unapproved SHA-256 digest; computes `Ticket_signer`. | `AutomoraSignerRole` IAM + $K_{\text{signer}}$. | Signature and `Ticket_signer` are cryptographically valid. But attacker cannot finalize in PostgreSQL without `Ticket_verifier` and database execution grant.                                     | **BLOCKED FROM FINALIZATION** |
| **2** | **Forged Approval Requests**     | Attempts to insert fake approval request into `approval_requests` to match the signed digest. | `automora_signer` DB credentials.               | PostgreSQL aborts: `ERROR: 42501 (permission denied for table approval_requests)`. `automora_signer` has zero write grants on requests.                                                           | **BLOCKED**                   |
| **3** | **Fabricated Decision Records**  | Attempts to insert fabricated human approval rows into `approval_decision_records`.           | `automora_signer` DB credentials.               | PostgreSQL aborts: `ERROR: 42501 (permission denied for table approval_decision_records)`.                                                                                                        | **BLOCKED**                   |
| **4** | **Replayed WebAuthn Assertions** | Intercepts and attempts to replay a historical WebAuthn assertion from another quotation.     | Network capture / container logs.               | WebAuthn assertion binds to a single-use `server_nonce` in `approval_step_up_challenges`. Replay fails uniqueness constraint (`23505`) and challenge hash verification.                           | **BLOCKED**                   |
| **5** | **Changed Quotation Versions**   | Signs content digest of Version 1; attempts to finalize Version 2.                            | `Ticket_signer` for V1.                         | Binary ticket message $M$ embeds `version_id` (16 bytes) and `canonical_digest` (32 bytes). In Gate 4, `v_request.content_digest != p_canonical_digest` raises `22000 (CONTENT_DIGEST_MISMATCH)`. | **BLOCKED**                   |
| **6** | **Changed Policy Versions**      | Binds signature to an outdated or permissive approval policy version.                         | `Ticket_signer` with manipulated policy ID.     | $M$ embeds `policy_version_id` (16 bytes). Gate 4 verifies `v_request.policy_version_id` matches the active immutable policy version.                                                             | **BLOCKED**                   |
| **7** | **Cross-Tenant Signing**         | Signs a quotation digest belonging to Tenant B using Tenant A's signer context.               | Tenant A signer context.                        | $M$ embeds `organization_id` (16 bytes). PostgreSQL Gate 3 row lock and RLS restrict queries to `p_organization_id`. Tenant mismatch raises `42501` / `22000`.                                    | **BLOCKED**                   |

---

## 3. Independent Authorization Evidence & Pre-Signing Protocol

The signer service must never operate as a blind signing oracle. In legitimate operation, `automora-signer-svc` executes the **Pre-Signing Authorization Pipeline** to establish independent evidence of human approval before invoking AWS KMS.

### 3.1 The 9 Independent Evidentiary Checks

```
┌────┬─────────────────────────────────┬───────────────────────────────────────────────┬────────────────────────────────────────────────────────┐
│ #  │ Evidentiary Invariant           │ Independent Verification Method               │ Source of Truth & Query Scope                          │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 1  │ Authenticated Human Actor       │ Resolves actor user ID from WebAuthn assertion│ Uniquely identified by public key credential mapping   │
│    │                                 │ and signed mTLS dispatch envelope.            │ in users table.                                        │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 2  │ Active Organization Membership  │ SELECT id FROM organization_memberships       │ Verified in PostgreSQL under automora_signer read      │
│    │                                 │ WHERE user_id = :actor AND status = 'ACTIVE'  │ grant; rejects suspended or invited users.             │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 3  │ Approval Authority & Role       │ Evaluates active permissions; confirms        │ Evaluated against organization_roles and permissions;  │
│    │                                 │ actor possesses approval:decide permission.   │ asserts no role revocation has occurred.               │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 4  │ WebAuthn Assertion Validity     │ Verifies WebAuthn ECDSA signature over        │ Validates RP ID hash, user verification (UV=1) flag,   │
│    │                                 │ clientDataJSON and authenticatorData.         │ and asserts challenge matches server_nonce.            │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 5  │ Content Digest Recalculation    │ Fetches quotation line items; recalculates    │ Asserts bit-for-bit equality between line item hash    │
│    │                                 │ RFC 8785 canonical JSON SHA-256 digest.       │ and the requested signing digest.                      │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 6  │ Immutable Policy Version        │ Queries approval_policy_versions; verifies    │ Re-evaluates threshold rules against quotation totals  │
│    │                                 │ status = 'ACTIVE' and checksum matches.       │ using fixed-point scale 8 arithmetic.                  │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 7  │ Stage Completion & Quorum       │ Queries approval_stage_instances; verifies    │ Asserts that all required stages are 'APPROVED' or     │
│    │                                 │ count(status NOT IN ('APPROVED', 'SKIPPED'))=0│ 'SKIPPED' and quorum counts meet rule thresholds.      │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 8  │ Segregation of Duties (SoD)     │ Asserts quotation_versions.created_by NOT IN  │ Checked directly across approval_decision_records;     │
│    │                                 │ (SELECT actor_user_id FROM decisions).        │ submitter self-approval terminally blocked.            │
├────┼─────────────────────────────────┼───────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 9  │ Replay & Idempotency Check      │ Checks approval_signing_attempts for existing │ Idempotency key lookup prevents duplicate physical     │
│    │                                 │ attempt in status SIGNED or FINALIZED.        │ KMS calls for identical workflow iterations.           │
└────┴─────────────────────────────────┴───────────────────────────────────────────────┴────────────────────────────────────────────────────────┘
```

### 3.2 Pre-Signing Protocol Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Engine as Workflow Orchestrator
    participant Signer as automora-signer-svc
    participant DB as PostgreSQL 16 (automora_signer)
    participant KMS as AWS KMS HSM

    Engine->>Signer: POST /internal/v1/approvals/sign (ApprovalIntentPayload)
    Signer->>DB: 1. Verify Active Memberships & Permissions
    Signer->>DB: 2. Re-read Line Items & Compute RFC 8785 Digest
    Signer->>DB: 3. Verify All Stages APPROVED in approval_stage_instances
    Signer->>DB: 4. Assert Submitter != Decision Actors (SoD)
    Signer->>Signer: 5. Verify WebAuthn Hardware Assertion

    alt Pre-Signing Checks Fail
        Signer-->>Engine: 422 Unprocessable Entity (AuthorizationEvidenceFailed)
    else Pre-Signing Checks Pass
        Signer->>KMS: kms:Sign(Digest, KeyId, ECDSA_SHA_256)
        KMS-->>Signer: SignatureDER
        Signer->>Signer: Compute Ticket_signer = HMAC(Message, K_signer)
        Signer->>DB: INSERT INTO approval_signing_attempts (status = 'SIGNED')
        Signer-->>Engine: 200 OK (SignatureDER, Ticket_signer)
    end
```

### 3.3 Explicit Residual Risk of Pre-Signing Protocol

> [!WARNING]
> **RESIDUAL RISK STATEMENT:**  
> The Pre-Signing Authorization Pipeline executes inside `automora-signer-svc`. If an attacker achieves **arbitrary code execution (RCE) or memory compromise** in the signer container, the attacker can execute arbitrary code that bypasses this pipeline and calls AWS KMS directly.
>
> Therefore, **the Pre-Signing Pipeline is an operational defense, NOT an un-bypassable trust boundary.** The ultimate defense against an unauthorized database state transition rests on the **Dual-Key Co-Authorization in PostgreSQL** and **Downstream Commercial Gate Enforcement**.

---

## 4. Comprehensive Dual-Key Compromise Combinations Matrix

The matrix below analyzes all combinations of service compromise across the three operational workloads:

```
┌─────────────────────────────────┬──────────────────────────────────────────┬─────────────────────────────────────────────────┬──────────────────────────┐
│ Compromised Workloads           │ Attacker Capabilities                    │ Database Kernel Reaction (fn_finalize)          │ Downstream Commercial    │
│                                 │                                          │                                                 │ Gate Reaction            │
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 1. Decision Service Only        │ Can insert fabricated decision rows.     │ Direct UPDATE on quotation_versions blocked by  │ Quotation remains        │
│                                 │ Lacks KMS IAM, K_signer, K_verifier, and │ trigger (42501). Cannot call fn_finalize (42501)│ UNDER_REVIEW. Never      │
│                                 │ database finalizer execution grant.      │ Zero cryptographic tickets exist.               │ dispatched. (SECURE)     │
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 2. Signer Service Only          │ Can invoke AWS KMS; possesses K_signer;  │ Cannot call fn_finalize (42501). If forced via  │ Quotation remains        │
│                                 │ can generate Ticket_signer. Lacks        │ direct DB verifier credentials, Gate 5 rejects  │ UNDER_REVIEW. Never      │
│                                 │ K_verifier and cannot insert decisions.  │ missing Ticket_verifier with 42501.             │ dispatched. (SECURE)     │
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 3. Verifier Service Only        │ Possesses K_verifier and verifier DB     │ Calls fn_finalize, but Gate 5 aborts on missing │ Quotation remains        │
│                                 │ credentials; can generate Ticket_verifier│ Ticket_signer (42501). Gate 6 aborts on missing │ UNDER_REVIEW. Dispatch   │
│                                 │ Lacks KMS IAM and lacks K_signer.        │ approved stage instances (22000).               │ gate traps fake proof.   │
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 4. Decision + Signer            │ Can insert fake decisions AND generate   │ Attacker lacks K_verifier and verifier DB role. │ Uncompromised Verifier   │
│    (Collusion Scenario 1)       │ valid KMS signatures and Ticket_signer.  │ Cannot call fn_finalize (42501). Verifier worker│ rejects missing hardware │
│                                 │ Lacks K_verifier and verifier DB role.   │ validates WebAuthn; refuses to issue Ticket_ver.│ WebAuthn tokens. (SECURE)│
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 5. Signer + Verifier            │ Possesses KMS IAM, K_signer, K_verifier, │ Attacker calls fn_finalize with both tickets.   │ Quotation remains        │
│    (Collusion Scenario 2)       │ and verifier DB role. Can synthesize     │ Gates 1-5 pass. Gate 6 ABORTS because stage     │ UNDER_REVIEW. Blocked in │
│                                 │ both tickets. Cannot insert decisions.   │ instances are NOT approved (22000 QUORUM_UNMET).│ database kernel. (SECURE)│
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 6. Decision + Verifier          │ Can insert fake decisions; possesses     │ Attacker calls fn_finalize. Gate 5 ABORTS on    │ Quotation remains        │
│    (Collusion Scenario 3)       │ K_verifier and verifier DB role.         │ invalid/missing Ticket_signer (42501).          │ UNDER_REVIEW. Blocked in │
│                                 │ Lacks AWS KMS IAM and lacks K_signer.    │ Transaction rolls back immediately.             │ database kernel. (SECURE)│
├─────────────────────────────────┼──────────────────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────┤
│ 7. All Three Services           │ Total application-tier compromise.       │ In PostgreSQL, all gates (1 through 8) pass.    │ External Downstream      │
│    (Decision + Signer + Verifier)│ Can insert decisions, sign with KMS,     │ Database transitions quotation to APPROVED.     │ Gates: CloudTrail detects│
│                                 │ generate both tickets, and execute.      │ (CRITICAL RESIDUAL RISK).                       │ IP anomaly; WebAuthn FIDO│
│                                 │                                          │                                                 │ keys remain un-dumpable. │
└─────────────────────────────────┴──────────────────────────────────────────┴─────────────────────────────────────────────────┴──────────────────────────┘
```

### Analysis of Two-Service Collusion:

- **Decision + Signer:** The attacker has a valid KMS signature and valid decision records. But they cannot finalize because `fn_finalize` requires `Ticket_verifier`. The uncompromised verifier worker inspects the decisions, finds that the WebAuthn step-up hardware signatures are missing or forged, and refuses to issue `Ticket_verifier`.
- **Signer + Verifier:** The attacker has both symmetric keys ($K_{\text{signer}}$ and $K_{\text{verifier}}$) and can forge both tickets. However, when `fn_finalize` executes, **Gate 6 inspects `approval_stage_instances` directly in SQL**. Because the Decision service was not compromised, the stages are still `PENDING`. Gate 6 aborts with `22000 (QUORUM_UNMET)`. The database transition is completely blocked!
- **Decision + Verifier:** The attacker has fake decisions and the verifier key, but lacks $K_{\text{signer}}$. Gate 5 aborts with `42501 (Invalid signer ticket)`.

---

## 5. Ticket Lifecycle, Transaction Boundaries & Edge Cases

### 5.1 Exact Database Transaction Boundaries

Finalization executes as a single atomic transaction under PostgreSQL `READ COMMITTED` isolation with row-level pessimistic locks:

```sql
BEGIN;

-- 1. Calling Role Verification
-- Asserts pg_catalog.session_user = 'automora_proof_verifier' (Gate 1)

-- 2. Timestamp Bounding
-- Asserts clock_timestamp() between issued_at and expires_at (Gate 2)

-- 3. Pessimistic Row Lock on Quotation Version
SELECT id, status, organization_id, quotation_id, created_by
INTO v_version
FROM public.quotation_versions
WHERE id = p_version_id AND organization_id = p_organization_id
FOR UPDATE; -- Serializes concurrent finalization calls (Gate 3)

-- 4. Pessimistic Row Lock on Approval Request
SELECT id, status, content_digest, policy_version_id
INTO v_request
FROM public.approval_requests
WHERE organization_id = p_organization_id
  AND quotation_version_id = p_version_id
  AND status = 'IN_PROGRESS'
FOR UPDATE; -- Locks request state (Gate 4)

-- 5. Dual HMAC Ticket Verification
-- Reconstructs canonical binary message (V1)
-- Verifies Ticket_signer against K_signer from approval_verification_keys
-- Verifies Ticket_verifier against K_verifier from approval_verification_keys (Gate 5)

-- 6. Relational Stage & Quorum Verification
-- Asserts count(status NOT IN ('APPROVED', 'SKIPPED')) = 0 (Gate 6)

-- 7. Segregation of Duties
-- Asserts created_by NOT IN (SELECT actor_user_id FROM decisions) (Gate 7)

-- 8. Atomic Ticket Consumption
INSERT INTO public.approval_consumed_tickets (
  ticket_id, organization_id, quotation_version_id,
  signer_ticket_hash, verifier_ticket_hash, expires_at
) VALUES (
  p_ticket_id, p_organization_id, p_version_id,
  pg_catalog.digest(p_ticket_signer, 'sha256'),
  pg_catalog.digest(p_ticket_verifier, 'sha256'),
  p_ticket_expires_at
); -- Unique index blocks replay and duplicates (Gate 8)

-- 9. State Transition
UPDATE public.quotation_versions
SET status = 'APPROVED',
    approval_proof_digest = p_canonical_digest,
    approval_proof = p_proof,
    approved_by = p_finalizer_user_id,
    approved_at = pg_catalog.clock_timestamp()
WHERE id = p_version_id;

UPDATE public.approval_requests
SET status = 'APPROVED', completed_at = pg_catalog.clock_timestamp()
WHERE id = v_request.id;

-- 10. Audit Append
INSERT INTO public.quotation_activities (...) VALUES (...);

COMMIT;
```

### 5.2 Edge-Case Handling Specifications

1. **Atomic Consumption of Both Tickets:** `approval_consumed_tickets` stores separate hashes for both tickets: `signer_ticket_hash` and `verifier_ticket_hash`. Separate partial unique indexes ensure neither ticket can be reused in any other transaction.
2. **Transaction Rollback Behavior:** If any gate fails (e.g., quorum unmet or signature mismatch), the transaction rolls back cleanly. No ticket hash is persisted, the quotation version remains `UNDER_REVIEW`, and zero activity records are logged.
3. **Duplicate Requests & Concurrent Finalization:**
   - Connection 1 acquires the `FOR UPDATE` lock on `quotation_versions`.
   - Connection 2 blocks waiting for the lock.
   - Connection 1 completes finalization and commits `status = 'APPROVED'`.
   - Connection 2 unblocks, inspects `v_version.status`, sees `'APPROVED'`, and immediately raises `22000 (ILLEGAL_TRANSITION: Version is not in UNDER_REVIEW status)`.
4. **Expiration & Clock Skew Tolerance:**
   - The ticket lifetime is tightly bounded: $\Delta t = 120\text{ seconds}$.
   - Gate 2 enforces `p_ticket_expires_at > clock_timestamp()`.
   - Future skew tolerance: tickets with `issued_at > clock_timestamp() + INTERVAL '10 seconds'` are rejected.
   - Lifespan ceiling: tickets with `expires_at > issued_at + INTERVAL '5 minutes'` are rejected.
5. **Cross-Tenant and Cross-Version Replay:**
   - The canonical binary message embeds `organization_id` and `version_id`.
   - Changing either field alters the binary representation, causing the HMAC verification to fail with `42501`.
6. **Key Rotation Protocol:**
   - Keys are provisioned in `approval_verification_keys` with distinct `key_identifier` strings (`KEY_2026_V1`, `KEY_2026_V2`).
   - Active rotation allows both keys to be valid concurrently during a 24-hour transition window.
   - Client specifies `p_key_identifier` in `fn_finalize`; PostgreSQL looks up the exact secret matching `key_identifier` and `key_role`.
7. **Emergency Key Revocation:**
   - An administrator sets `is_active = FALSE` on a compromised key identifier.
   - PostgreSQL key lookup queries `is_active = TRUE`. Revocation takes effect instantaneously ($< 1\text{ ms}$) across all database connections.
   - Subsequent calls using the revoked key fail with `55000 (INTERNAL_CONFIG_ERROR: Key revoked or missing)`.
8. **Lost Responses & Idempotent Worker Retries:**
   - If `fn_finalize` commits successfully but the network connection drops before the client receives the response:
   - Worker retries the call.
   - The retry acquires the lock, sees `status = 'APPROVED'`, and verifies whether `approval_proof_digest` matches `p_canonical_digest`.
   - The procedure exits cleanly with idempotent success rather than throwing an error.

---

## 6. Executable Adversarial Test Specifications

```
┌───────────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                               │ Adversarial Attack Specification                              │ Expected Rejection Outcome │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-SIGNER-ARBITRARY-01       │ Compromised signer signs random 32-byte digest with KMS.      │ REJECTED with 42501        │
│                                       │ Submits Ticket_signer to fn_finalize without Ticket_verifier. │ (Missing verifier ticket). │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-SIGNER-FAKE-REQ-01        │ Signer DB role attempts INSERT into approval_requests.        │ REJECTED with 42501        │
│                                       │                                                               │ (Permission denied).       │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-SIGNER-FAKE-DEC-01        │ Signer DB role attempts INSERT into approval_decision_records.│ REJECTED with 42501        │
│                                       │                                                               │ (Permission denied).       │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-SIGNER-WEBAUTHN-REPLAY-01 │ Intercept and replay consumed WebAuthn nonce across requests. │ REJECTED with 23505        │
│                                       │                                                               │ (Unique nonce violation).  │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-SIGNER-VERSION-TAMPER-01  │ Generate ticket for Version 1; submit against Version 2.      │ REJECTED with 22000        │
│                                       │                                                               │ (ContentDigestMismatch).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 6. TEST-ADV-SIGNER-TENANT-DRIFT-01    │ Generate ticket for Org A; submit against Org B quotation.    │ REJECTED with 42501        │
│                                       │                                                               │ (Tenant HMAC mismatch).    │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 7. TEST-ADV-COLLUSION-SIGN-VERIF-01   │ Signer + Verifier collude: synthesize both tickets for        │ REJECTED with 22000        │
│                                       │ quotation with PENDING stages.                                │ (QUORUM_UNMET in Gate 6).  │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 8. TEST-ADV-COLLUSION-DEC-VERIF-01    │ Decision + Verifier collude: insert fake decisions; submit    │ REJECTED with 42501        │
│                                       │ without valid KMS Ticket_signer.                              │ (Invalid signer ticket).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 9. TEST-ADV-ATOMIC-CONSUMED-REPLAY-01 │ Submit identical Ticket_signer a second time in new call.     │ REJECTED with 23505        │
│                                       │                                                               │ (Unique ticket violation). │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 10. TEST-ADV-CONCURRENT-RACE-LOCK-01  │ 2 parallel finalization calls race for row lock.              │ One commits (SUCCESS);     │
│                                       │                                                               │ second aborts with 22000.  │
└───────────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 7. Residual Risks & Accepted Security Exceptions

1. **Total Application-Tier Compromise (Decision + Signer + Verifier):**
   - _Risk:_ If an advanced adversary compromises all three isolated container tasks simultaneously, they can synthesize fake decisions, generate both tickets, and finalize an unauthorized quote in PostgreSQL.
   - _Compensating Controls:_ AWS CloudTrail detects anomalous KMS signing IPs; external RFC 3161 TSA server refuses timestamping if rate limits or cert checks fail; user WebAuthn FIDO2 private keys remain secure in hardware chips (TouchID/YubiKey) and cannot be extracted from servers.
2. **Database Schema Owner Compromise (`SEC-EXC-2026-001`):**
   - _Risk:_ Compromised CI/CD pipeline allows direct SQL alteration of tables and functions.
   - _Compensating Controls:_ Downstream PDF dispatch and Sales Order conversion re-verify ECDSA KMS signatures independently of database status.

---

## 8. Implementation Dependencies & Rollback Strategy

1. **Prerequisite:** Migration 011 must implement all 14 tables, including `approval_verification_keys` (Table 3.13) and `approval_consumed_tickets` (Table 3.14).
2. **Database Grants:** Must execute exact least-privilege DCL grants across the five roles (`automora_schema_owner`, `automora_app`, `automora_approval_decision`, `automora_signer`, `automora_proof_verifier`).
3. **Rollback Script:** `011_create_approval_matrix_schema.down.sql` drops all 14 tables, functions, triggers, and types cleanly, restoring database catalog to Migration 010 state.

---

## 9. Final Audit Verdict

The Dual-Key Split-Knowledge Ticket Architecture definitively resolves signer authorization risks:

- **Standalone Signer Authority:** **FAIL** (A compromised signer can compute its own ticket in memory; it cannot be relied upon as a single approval gate).
- **Dual-Key Architecture with Kernel Co-Authorization:** **PASS WITH CONDITIONS**.
- **Execution Boundary:** **Step 2A.1 remains strictly FROZEN.** Awaiting explicit human authorization.
