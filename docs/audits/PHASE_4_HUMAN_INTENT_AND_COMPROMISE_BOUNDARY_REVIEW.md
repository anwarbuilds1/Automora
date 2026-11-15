# Automora Phase 4: Human Intent Evidence & Compromise-Boundary Review

**Document ID:** `docs/audits/PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture & Adversarial Review Team)  
**Status:** AUTHORITATIVE HUMAN INTENT & COMPROMISE BOUNDARY AUDIT  
**Execution Scope:** Strictly Documentation & Security Architecture Review. Zero application code, zero database migrations, zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`](PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md)
- [`PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary & Verdict

### 1.1 The Fundamental Security Question

> **Primary Question:**  
> _How does Automora prove that a legitimate human authorized the exact quotation version, rather than merely proving that three application services generated valid cryptographic artifacts?_

If an approval architecture relies solely on service-to-service cryptographic tokens (e.g., AWS KMS signatures and HMAC tickets), a total application-tier breach would permit rogue services to fabricate approvals without any human being having viewed, evaluated, or consented to the commercial terms.

In high-assurance commercial engineering, **relational database records and backend service tokens are claims, not proof of human consent.**

This audit establishes the **Unbroken Human Intent Evidence Chain**, anchored in **hardware-backed FIDO2 / WebAuthn cryptographic signatures** that cannot be forged or extracted by compromised backend services.

### 1.2 Audit Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AUDIT VERDICT                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Baseline Service-Only Cryptographic Architecture:                  FAIL                 │
│ Hardware-Backed Human Intent Chain with Multi-Tier Compromise Gate: PASS WITH CONDITIONS│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

**Conditions for Implementation Authorization:**

1. **Hardware-Backed Human Intent Tokens:** Every approval decision must carry a physical WebAuthn assertion bound to an RFC 8785 canonical intent digest, persisted in `approval_decision_records` and embedded in the final `approval_proof` envelope.
2. **Null-Safe Invariant Replacement:** All SQL Segregation of Duties (SoD) checks must replace three-valued `NOT IN` constructs with fully scoped, null-safe `NOT EXISTS` anti-joins covering creators, submitters, and delegated proxies.
3. **Downstream Hardware Signature Re-Verification:** Downstream gates (`quotation:dispatch` and `order:convert`) must verify not only the AWS KMS signature and RFC 3161 TSA token, but must independently re-verify the **human WebAuthn hardware signatures** against registered public keys in `user_webauthn_credentials`.
4. **Step 2A.1 Freeze:** Zero migrations, zero application code, and zero database modifications until explicit human sign-off.

---

## 2. Trust-Boundary Architecture

The architecture partitions responsibilities across physical hardware tokens, four isolated service boundaries, the PostgreSQL kernel, and external trust roots:

```mermaid
flowchart TD
    subgraph Human_Boundary["1. Human Intent Boundary (Physical Hardware)"]
        HUMAN["Human Approver\n(User PIN / Biometric)"]
        FIDO["FIDO2 / WebAuthn Hardware Token\n(YubiKey / Touch ID / Secure Enclave)\nPrivate Key SK_user NEVER leaves hardware"]
        HUMAN -->|User Presence (UP=1)\nUser Verification (UV=1)| FIDO
    end

    subgraph Browser_Boundary["2. Client Application Boundary (Browser)"]
        UI["Automora Web UI (WYSIWYS)\nDisplays Line Items & Pricing"]
        CHALLENGE["Intent Digest Generator\nRFC 8785 JCS Hash"]
        UI --> CHALLENGE
        CHALLENGE -->|clientDataJSON.challenge| FIDO
        FIDO -->|Assertion: Sig_user(AuthData || Hash(clientData))| CLIENT_OUT["WebAuthn Assertion Envelope"]
    end

    subgraph Decision_Boundary["3. Decision Ingestion Boundary"]
        DEC_SVC["automora-decision-svc\nRole: automora_approval_decision"]
        CLIENT_OUT -->|POST /decide (Signed Envelope)| DEC_SVC
        DEC_SVC -->|Validate Assertion & Consume Nonce| DEC_SVC
        DEC_SVC -->|Persist Human Attestation| DB_DEC[("approval_decision_records\nImmutable Table")]
    end

    subgraph Signer_Boundary["4. Cryptographic Signing Boundary"]
        SIGNER_SVC["automora-signer-svc\nRole: automora_signer\nIAM: kms:Sign\nSecret: K_signer"]
        KMS["AWS KMS HSM\n(ECDSA NIST P-256)"]
        DEC_SVC -->|Approval Intent Dispatched| SIGNER_SVC
        SIGNER_SVC -->|1. Pre-Signing Pipeline: Verify DB Decisions & WebAuthn| SIGNER_SVC
        SIGNER_SVC -->|2. Sign Canonical Digest| KMS
        KMS -->|3. Return KMS SigDER| SIGNER_SVC
        SIGNER_SVC -->|4. Generate Ticket_signer| SIGNER_SVC
    end

    subgraph Verifier_Boundary["5. Independent Verification Boundary"]
        VERIF_SVC["automora-proof-verifier-svc\nRole: automora_proof_verifier\nSecret: K_verifier"]
        TSA["RFC 3161 TSA Authority\n(DigiCert / Sectigo)"]
        SIGNER_SVC -->|Dispatch Proof| VERIF_SVC
        VERIF_SVC -->|Validate KMS Sig & Fetch Timestamp| TSA
        VERIF_SVC -->|Re-verify Human WebAuthn Signatures| VERIF_SVC
        VERIF_SVC -->|Generate Ticket_verifier| VERIF_SVC
    end

    subgraph Kernel_Boundary["6. PostgreSQL Kernel Finalization Boundary"]
        FN["fn_finalize_quotation_approval\n(SECURITY DEFINER)"]
        VAULT[("approval_verification_keys\nK_signer & K_verifier")]
        LEDGER[("approval_consumed_tickets\nAtomic Single-Use")]
        TARGET[("quotation_versions\nstatus = 'APPROVED'")]

        VERIF_SVC -->|Execute fn_finalize(..., Ticket_signer, Ticket_verifier)| FN
        FN -->|Read Secrets| VAULT
        FN -->|Verify Dual HMACs| FN
        FN -->|Null-Safe SoD & Stage Checks| DB_DEC
        FN -->|Atomic Ticket Invalidation| LEDGER
        FN -->|Commit State Transition| TARGET
    end
```

---

## 3. The Unbroken Human Intent Evidence Chain

The evidence chain guarantees that an approval cannot be synthesized by compromised backend services. Every transition is cryptographically bound, independently validated, and persisted:

```
┌────┬───────────────────────────────────┬─────────────────────────────────┬───────────────────────────────┬───────────────────────────────┬───────────────────────────────────┐
│ #  │ Transition Step                   │ Evidence Received               │ Validating Entity             │ Cryptographic Binding         │ Persistence & Anti-Replay Gate    │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 1  │ Human Intent Generation           │ User PIN/biometric gesture;     │ FIDO2 Authenticator Chip      │ AuthenticatorData:            │ Authenticator internal monotonic  │
│    │ (Physical Device)                 │ WYSIWYS visual approval consent.│ (Internal firmware).          │ UP=1, UV=1, RP ID hash,       │ signature counter (signCount).    │
│    │                                   │                                 │                               │ SHA-256(clientDataJSON).      │ Private key unextractable.        │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 2  │ WebAuthn Assertion Dispatch       │ Assertion JSON: signature,      │ automora-decision-svc         │ clientDataJSON.challenge      │ Single-use server_nonce consumed  │
│    │ (Browser -> Decision Service)     │ authData, clientDataJSON,       │ (Node.js WebAuthn Engine).    │ strictly matches IntentDigest │ atomically in DB; expires in 120s.│
│    │                                   │ credentialId.                   │                               │ (RFC 8785 hash of 10 fields). │ Replays fail uniqueness check.    │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 3  │ Decision Persistence              │ Validated WebAuthn assertion    │ PostgreSQL Kernel             │ actor_user_id, intent_digest, │ Table approval_decision_records;  │
│    │ (Decision Service -> DB)          │ and stage decision parameters.  │ (Trigger & FK constraints).   │ auth_session_hash, and        │ append-only trigger 2BP01 blocks  │
│    │                                   │                                 │                               │ provenance_signature bound.   │ updates and deletes permanently.  │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 4  │ Signer Pre-Authorization          │ Read-only SQL query across      │ automora-signer-svc           │ Quotation line item digest,   │ Validates active membership, role │
│    │ (DB -> Signer Service)            │ decisions and line items.       │ (Pre-signing pipeline).       │ active policy version, and    │ permissions, and SoD in SQL       │
│    │                                   │                                 │                               │ human intent attestations.    │ before invoking AWS KMS.          │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 5  │ AWS KMS Signing                   │ Canonical quotation SHA-256     │ AWS KMS HSM (FIPS 140-3).     │ ECDSA NIST P-256 signature    │ CloudTrail WORM audit log captures│
│    │ (Signer Service -> KMS)           │ digest; IAM authorization.      │                               │ over 32-byte content digest.  │ caller ARN, IP, and digest.       │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 6  │ Signer Token Generation           │ KMS signature DER bytes;        │ automora-signer-svc           │ Ticket_signer: HMAC-SHA256    │ Stored in approval_signing_       │
│    │ (Signer Service Internal)         │ Canonical binary message (V1).  │ (Using K_signer).             │ over exact 14 binary fields   │ attempts (status = 'SIGNED').     │
│    │                                   │                                 │                               │ including signature DER hash. │ Bound to K_signer key identifier. │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 7  │ Independent Proof Verification    │ KMS signature DER, decision     │ automora-proof-verifier-svc   │ RFC 3161 TSA timestamp token  │ Verifier independently re-checks  │
│    │ & Verifier Token Generation       │ records, WebAuthn attestations. │ and RFC 3161 TSA Authority.   │ binds KMS signature to atomic │ human WebAuthn signatures against │
│    │                                   │                                 │                               │ external clock authority.     │ registered credential public keys.│
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 8  │ Database Finalization             │ Ticket_signer, Ticket_verifier, │ PostgreSQL 16 Kernel          │ Both HMACs asserted against   │ Atomic consumption in             │
│    │ (Verifier Service -> DB Kernel)   │ proof JSON envelope.            │ (fn_finalize_quotation_       │ K_signer and K_verifier from  │ approval_consumed_tickets;        │
│    │                                   │                                 │  approval).                   │ schema-owner vault.           │ sets quotation status 'APPROVED'. │
├────┼───────────────────────────────────┼─────────────────────────────────┼───────────────────────────────┼───────────────────────────────┼───────────────────────────────────┤
│ 9  │ Downstream Commercial Fulfillment │ Immutable quotation row and     │ Downstream Domain Services    │ Re-verifies: 1) KMS signature │ If verification fails, aborts with│
│    │ (PDF Dispatch & Order Conversion) │ complete ProofEnvelope JSON.    │ (IAuthoritativeApproval-      │ 2) TSA timestamp token        │ 409 CounterfeitQuotationError.    │
│    │                                   │                                 │  Verifier).                   │ 3) Human WebAuthn assertions! │ Zero customer dispatch or orders. │
└────┴───────────────────────────────────┴─────────────────────────────────┴───────────────────────────────┴───────────────────────────────┴───────────────────────────────────┘
```

---

## 4. Complete WebAuthn Verification Protocol

To prevent bearer token theft or API session hijacking from forging approvals, all high-value or margin-critical quotation versions require an explicit **WebAuthn Step-Up Assertion**.

### 4.1 Intent Payload Binding Specification

The client signs an exact, deterministic canonical payload assembled via **RFC 8785 JSON Canonicalization Scheme (JCS)**:

```json
{
  "canonicalContentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "decision": "APPROVED",
  "expiresAt": "2026-11-15T14:30:00.000Z",
  "organizationId": "00000000-0000-0000-0000-000000000001",
  "policyRuleId": "00000000-0000-0000-0000-000000000004",
  "policyVersionId": "00000000-0000-0000-0000-000000000003",
  "quotationId": "00000000-0000-0000-0000-000000000002",
  "quotationVersionId": "00000000-0000-0000-0000-000000000005",
  "serverNonce": "a8f5c2d9e1b4...32_bytes_hex",
  "stageInstanceId": "00000000-0000-0000-0000-000000000006"
}
```

$$\text{IntentDigest} = \text{SHA-256}\big(\text{RFC8785\_JCS}(\text{IntentPayload})\big)$$

### 4.2 WebAuthn Verification Invariants

During `POST /decide`, `automora-decision-svc` executes 10 mandatory checks:

1. **CSPRNG Challenge Generation:** `serverNonce` is 32 cryptographically secure random bytes generated via `crypto.randomBytes(32)` and tracked in `approval_step_up_challenges`.
2. **Single-Use Atomic Consumption:**
   ```sql
   UPDATE public.approval_step_up_challenges
   SET status = 'CONSUMED', consumed_at = pg_catalog.clock_timestamp()
   WHERE id = :challenge_id AND status = 'ISSUED' AND expires_at > pg_catalog.clock_timestamp();
   ```
   If 0 rows are updated, the challenge is expired or replayed; aborts immediately with `409 ChallengeExpiredOrConsumedError`.
3. **Origin & RP ID Validation:**
   - `clientDataJSON.origin` must strictly match `https://app.automora.com`.
   - `authenticatorData.rpIdHash` must strictly match `SHA-256("app.automora.com")`.
4. **Client Data Type:** `clientDataJSON.type` must strictly equal `"webauthn.get"`.
5. **Challenge Matching:** `clientDataJSON.challenge` must strictly equal `base64url(IntentDigest)`.
6. **User Flags Enforcement:**
   - User Presence: `flags.UP == 1` (Bit 0).
   - User Verification: `flags.UV == 1` (Bit 2: PIN or biometric verified). If `UV == 0`, rejected!
7. **Signature Counter Evaluation:** If `authenticatorData.signCount > 0`, asserts `signCount > stored_sign_count`. If $\le$, raises cloned authenticator alert!
8. **Cryptographic Signature Verification:** Verifies the assertion signature against `user_webauthn_credentials.public_key` using ECDSA NIST P-256 or Ed25519 over `authData || SHA-256(clientDataJSON)`.
9. **Credential Ownership & Tenancy:** Resolves credential in `user_webauthn_credentials` ensuring `organization_id = :org_id`, `user_id = :actor_id`, and `is_active = TRUE`.
10. **Credential Revocation Enforcement:** If `is_active = FALSE` or `revoked_at IS NOT NULL`, aborts with `401 CredentialRevokedError`.

---

## 5. Null-Safe Segregation of Duties (SoD) Specification

Ambiguous SQL `NOT IN` clauses evaluate to `UNKNOWN` (falsy) if any subquery row returns `NULL`, silently bypassing security checks. Automora enforces **Null-Safe Anti-Joins (`NOT EXISTS`)** directly inside the database kernel.

### 5.1 Role Definitions & Incompatible Combinations

```
┌─────────────────────────┬───────────────────────────┬────────────────────────────────────────────────────────────────────────┐
│ Principal Role          │ Identifier Location       │ Incompatible Actions & Strict Invariants                               │
├─────────────────────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 1. Quotation Creator    │ quotation_versions.       │ CANNOT approve ANY stage for this quotation version.                   │
│                         │ created_by                │ CANNOT act as delegated approver for this quotation version.           │
├─────────────────────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 2. Quotation Submitter  │ approval_requests.        │ CANNOT approve ANY stage for this quotation version.                   │
│                         │ submitted_by              │ CANNOT act as delegated approver for this quotation version.           │
├─────────────────────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 3. Stage Approver       │ approval_stage_assignees. │ CANNOT approve if they created or submitted the quote.                 │
│                         │ user_id                   │ CANNOT approve another sequential stage if policy mandates separation. │
├─────────────────────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 4. Delegated Proxy      │ approval_delegations.     │ CANNOT vote if delegator or delegate is creator/submitter.             │
│                         │ delegate_user_id          │ CANNOT vote outside delegation validity window (starts_at/expires_at). │
├─────────────────────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 5. Database Finalizer   │ automora_proof_verifier   │ CANNOT finalize without valid dual tickets and completed stages.       │
│                         │ (Connection Role)         │ Has ZERO grant to insert decision records or modify policy rules.      │
└─────────────────────────┴───────────────────────────┴────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Hardened PostgreSQL Null-Safe SoD Invariant

Inside `fn_finalize_quotation_approval`, Gate 7 is implemented as:

```sql
-- Gate 7: Hardened Null-Safe Segregation of Duties Check
IF EXISTS (
  SELECT 1
  FROM public.approval_decision_records adr
  JOIN public.approval_stage_instances asi ON asi.id = adr.stage_instance_id
  WHERE asi.approval_request_id = v_request.id
    AND asi.organization_id = p_organization_id
    AND (
      -- Check 1: Direct actor matches creator or submitter
      adr.actor_user_id = v_version.created_by OR
      adr.actor_user_id = v_request.submitted_by OR
      -- Check 2: Delegated proxy matches creator or submitter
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
```

---

## 6. Comprehensive Compromise Boundary Analysis (10 Scenarios)

The table below evaluates the exact breach boundary across all 10 scenarios, distinguishing database transitions from commercial fulfillment:

```
┌────┬──────────────────────────────────┬──────────────────────────┬──────────────────────────┬──────────────────────────┬──────────────────────────┬────────────────────────────────────────┐
│ #  │ Compromised Component            │ Unauthorized DB Status   │ Forged Proof Artifact    │ Unauthorized PDF         │ Unauthorized Sales Order │ Technical Defense & Failure Threshold  │
│    │                                  │ Transition (status=APP)? │ Persisted in DB?         │ Dispatched to Customer?  │ or Procurement Handoff?  │                                        │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 1  │ Decision Service Compromised     │ BLOCKED (42501)          │ BLOCKED                  │ BLOCKED                  │ BLOCKED                  │ Lacks K_signer, KMS IAM, and verifier  │
│    │ (Attacker injects fake decisions)│                          │                          │                          │                          │ DB role. Cannot call fn_finalize.      │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 2  │ Signer Service Compromised       │ BLOCKED (42501)          │ Detached KMS sig created │ BLOCKED                  │ BLOCKED                  │ Lacks K_verifier and verifier DB role. │
│    │ (Attacker has KMS IAM & K_signer)│                          │ but lacks WebAuthn tokens│                          │                          │ Cannot call fn_finalize.               │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 3  │ Verifier Service Compromised     │ BLOCKED (42501)          │ BLOCKED                  │ BLOCKED                  │ BLOCKED                  │ Lacks K_signer and KMS IAM. Gate 5     │
│    │ (Attacker has K_verifier & DB)   │                          │                          │                          │                          │ rejects forged signer ticket.          │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 4  │ Decision + Signer Compromised    │ BLOCKED (42501)          │ Forged in signer memory, │ BLOCKED                  │ BLOCKED                  │ Verifier worker validates WebAuthn;    │
│    │ (Two-workload breach)            │                          │ but rejected by verifier │                          │                          │ refuses to issue Ticket_verifier.      │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 5  │ Signer + Verifier Compromised    │ BLOCKED (22000)          │ Forged dual tickets, but │ BLOCKED                  │ BLOCKED                  │ PostgreSQL Gate 6 inspects DB stages;  │
│    │ (Two-workload breach)            │                          │ DB stages PENDING        │                          │                          │ rejects unapproved stages (22000).     │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 6  │ Decision + Verifier Compromised  │ BLOCKED (42501)          │ BLOCKED                  │ BLOCKED                  │ BLOCKED                  │ Lacks K_signer and KMS IAM. Gate 5     │
│    │ (Two-workload breach)            │                          │                          │                          │                          │ rejects missing Ticket_signer.         │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 7  │ All 3 Application Services       │ SUCCEEDS IN DB           │ Fake proof written to    │ BLOCKED BY DOWNSTREAM    │ BLOCKED BY DOWNSTREAM    │ Downstream gates re-verify human       │
│    │ (Total application-tier breach)  │ (Row marked APPROVED)    │ quotation_versions table │ CRYPTOGRAPHIC GATE!      │ CRYPTOGRAPHIC GATE!      │ WebAuthn hardware signatures!          │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 8  │ Stolen Operational DB Creds      │ BLOCKED (42501)          │ BLOCKED                  │ BLOCKED                  │ BLOCKED                  │ Secrets K_signer & K_verifier not in DB│
│    │ (Raw SQL access to DB roles)     │                          │                          │                          │                          │ tables; raw SQL cannot compute HMACs.  │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 9  │ Single WebAuthn Credential Stolen│ BLOCKED (22000)          │ Single stage signed, but │ BLOCKED                  │ BLOCKED                  │ Multi-level quorum requires separate   │
│    │ (Physical YubiKey + PIN stolen)  │                          │ quorum incomplete        │                          │                          │ directors; submitter SoD blocks self.  │
├────┼──────────────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
│ 10 │ AWS KMS IAM Credential Stolen    │ BLOCKED (42501)          │ Detached KMS sig created │ BLOCKED                  │ BLOCKED                  │ IAM key has no database access and no  │
│    │ (Leaked AWS access keys)         │                          │ but lacks DB access      │                          │                          │ access to verifier HMAC key.           │
└────┴──────────────────────────────────┴──────────────────────────┴──────────────────────────┴──────────────────────────┴──────────────────────────┴────────────────────────────────────────┘
```

### 6.1 The Explicit Compromise Failure Threshold

- **Database Invariant Threshold:** Requires compromise of **all three operational workloads (Decision + Signer + Verifier)** to cause an unauthorized database row to transition to `APPROVED`. Any 1-service or 2-service compromise is terminally blocked inside PostgreSQL by the combination of Dual HMAC tickets and relational stage checks.
- **Commercial Fulfillment Threshold:** Requires compromise of **all three operational workloads AND the physical hardware WebAuthn private keys of human managers**. Because WebAuthn private keys reside inside physical FIDO2 hardware chips (Touch ID / YubiKey), a 100% server-side software compromise **cannot forge authentic human WebAuthn signatures**. When downstream dispatch and order conversion verify the hardware signatures, the counterfeit quotation is caught and blocked.

---

## 7. Transaction and Key Lifecycle

### 7.1 Atomic Dual-Ticket Consumption & Rollback

Table `approval_consumed_tickets` stores SHA-256 hashes of both tickets:

```sql
CREATE TABLE IF NOT EXISTS public.approval_consumed_tickets (
    ticket_id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_version_id UUID NOT NULL,
    signer_ticket_hash BYTEA NOT NULL,
    verifier_ticket_hash BYTEA NOT NULL,
    consumed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX uq_consumed_signer_hash ON public.approval_consumed_tickets (signer_ticket_hash);
CREATE UNIQUE INDEX uq_consumed_verifier_hash ON public.approval_consumed_tickets (verifier_ticket_hash);
```

- **Rollback Guarantee:** In PostgreSQL, `INSERT INTO approval_consumed_tickets` occurs in the same transaction as `UPDATE quotation_versions`. If any validation fails (e.g. stage check or HMAC mismatch), PostgreSQL rolls back the entire transaction. Zero ticket hashes are consumed, and the quotation remains `UNDER_REVIEW`.
- **Replay Trap:** If an attacker attempts to replay either ticket in a new transaction, the unique indexes on `signer_ticket_hash` or `verifier_ticket_hash` raise `ERROR: 23505 (unique_violation)`.

### 7.2 Key Rotation, Provisioning, and Emergency Revocation

1. **Storage:** Stored in `public.approval_verification_keys` owned exclusively by `automora_schema_owner` with `REVOKE ALL` from all operational roles.
2. **Rotation Window:** Table supports multiple keys via `(key_identifier, key_role)`. During planned 24-hour rotations, both `KEY_V1` and `KEY_V2` are marked `is_active = TRUE`. The finalizer specifies `p_key_identifier` in `fn_finalize`.
3. **Emergency Revocation (Zero-Cache Visibility):**
   ```sql
   UPDATE public.approval_verification_keys
   SET is_active = FALSE, updated_at = pg_catalog.clock_timestamp()
   WHERE key_identifier = 'KEY_COMPROMISED';
   ```
   Because `fn_finalize_quotation_approval` is a stored procedure executing direct SQL `SELECT secret_key FROM approval_verification_keys WHERE is_active = TRUE`, there is **no application-tier caching inside PostgreSQL**. Revocation takes effect instantaneously ($< 1\text{ ms}$) on the very next query across all database connections. In-flight tickets under the revoked key abort with `55000 (KEY_REVOKED)`.

---

## 8. Executable Adversarial Test Specifications

```
┌───────────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                               │ Adversarial Attack Specification                              │ Expected Rejection Outcome │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-SOD-NULL-CREATOR-01       │ Quotation created_by set to NULL; submitter attempts approval.│ REJECTED with 42501        │
│                                       │ (Null-safe NOT EXISTS prevents 3-valued bypass).             │ (SOD_VIOLATION).           │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-SOD-DELEGATE-SUBMITTER-01 │ Submitter attempts to vote as delegated proxy for another user│ REJECTED with 42501        │
│                                       │ (Delegate proxy matches submitted_by).                       │ (SOD_VIOLATION).           │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-WEBAUTHN-UV-ZERO-01       │ WebAuthn assertion submitted with User Verification UV=0.     │ REJECTED at Decision Gate  │
│                                       │ (Biometric / PIN check was bypassed on client).               │ (401 UserNotVerifiedError).│
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-WEBAUTHN-NONCE-REPLAY-01  │ Attempt to reuse consumed server_nonce across two approvals.  │ REJECTED with 409          │
│                                       │                                                               │ (ChallengeAlreadyConsumed).│
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-COLLUSION-DEC-SIGN-01     │ Decision + Signer collude: fake decisions + valid KMS sig;    │ REJECTED with 42501        │
│                                       │ attempt finalization without verifier ticket.                 │ (Missing verifier ticket). │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 6. TEST-ADV-COLLUSION-SIGN-VERIF-01   │ Signer + Verifier collude: synthesize both tickets;           │ REJECTED with 22000        │
│                                       │ attempt finalization on quote with PENDING stages.            │ (QUORUM_UNMET in Gate 6).  │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 7. TEST-ADV-DOWNSTREAM-WEBAUTHN-01    │ All 3 services compromised; fake proof written to DB.         │ REJECTED at Dispatch Gate  │
│                                       │ Downstream verifier detects invalid human WebAuthn signatures.│ (409 CounterfeitQuotation).│
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 8. TEST-ADV-TICKET-REPLAY-SIGNER-01   │ Replay consumed Ticket_signer in subsequent quotation call.   │ REJECTED with 23505        │
│                                       │                                                               │ (Unique hash violation).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 9. TEST-ADV-CROSS-STAGE-SUBST-01      │ Decision for Stage 1 submitted against Stage 2 instance ID.   │ REJECTED with 42501        │
│                                       │                                                               │ (StageInstanceMismatch).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 10. TEST-ADV-EMERGENCY-REVOKE-LIVE-01 │ Set is_active=FALSE on verification key mid-flight.           │ REJECTED with 55000        │
│                                       │ Call fn_finalize with ticket from revoked key.                │ (Key revoked or missing).  │
└───────────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 9. Final Governance Statement

This review establishes that Automora does not equate service tokens with human consent. Human authorization is proven by **unextractable hardware WebAuthn signatures** carried through the proof envelope and enforced at downstream commercial gates.

- **Audit Verdict:** **PASS WITH CONDITIONS**.
- **Execution Boundary:** **Step 2A.1 remains strictly FROZEN.** Awaiting explicit human instruction and authorization before creating migrations or authoring code.
