# Automora Phase 4: Final Human Authorization Protocol & Intent Specification

**Document ID:** `docs/audits/PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture & Cryptographic Engineering Team)  
**Status:** AUTHORITATIVE HUMAN AUTHORIZATION PROTOCOL & SPECIFICATION  
**Execution Scope:** Strictly Documentation & Security Architecture Specification. Zero application code, zero database migrations, zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md`](PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md)
- [`PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`](PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md)
- [`PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)

---

## 1. Executive Summary & Verdict

This document formalizes the authoritative protocol governing **Human Intent Verification** and **Cryptographic Proof Construction** for Automora Phase 4.

### 1.1 The Crucial Distinction: Cryptographic Validity vs. Human Understanding

In adversarial systems, **cryptographic validity must never be conflated with human understanding and consent**:

- A FIDO2 authenticator (YubiKey / Touch ID / Secure Enclave) does not possess a trusted display rendering line items, BOM parts, or financial margins.
- The authenticator signs binary bytes supplied to it by the browser environment (`authData || SHA-256(clientDataJSON)`).
- WebAuthn proves that an authorized human was physically present ($\text{UP}=1$) and verified via PIN/biometric ($\text{UV}=1$) to authorize the exact canonical payload constructed by the browser.
- Therefore, human authorization requires a **cohesive defense-in-depth protocol** spanning:
  1. **Trusted Transaction Presentation (WYSIWYS):** Strict CSP, SRI asset hashing, server-side data computation, and visual confirmation checksums.
  2. **Deterministic Cryptographic Binding:** An RFC 8785 canonical intent payload binding quotation, version, digest, policy, stage, actor, and a CSPRNG random nonce.
  3. **Hardware-Backed Proof Envelope:** Every stage decision carries the unforgeable FIDO2 hardware attestation, embedded into the final `approval_proof` envelope and re-verified at commercial fulfillment gates.

### 1.2 Audit Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AUDIT VERDICT                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Final Human Authorization Protocol Specification:                  PASS                │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

> **Definition of Verdict:**  
> **PASS** certifies that the human authorization protocol, WebAuthn challenge construction, proof envelope schema, Segregation of Duties invariants, and threat boundaries are **sufficiently specified for implementation planning**.  
> It does **NOT** authorize code execution. **Step 2A.1 remains strictly FROZEN** pending explicit human instruction.

---

## 2. Trusted Transaction Presentation (WYSIWYS Architecture)

To ensure that the quotation details shown to the human approver match the bytes signed by the authenticator, the presentation architecture enforces six mandatory constraints:

```mermaid
flowchart TD
    subgraph Server_Tier["Authoritative Server Tier"]
        DB[("PostgreSQL 16\n(quotation_versions & line_items)")]
        API["automora-api-svc\n(Server-Side Calculation Engine)"]
        DB -->|Authoritative Rows| API
        API -->|1. Computes Canonical Digest\n2. Generates CSPRNG Nonce\n3. Computes Visual Checksum| API
    end

    subgraph Transport_Tier["Hardened Transport Boundary"]
        CSP["Content Security Policy (CSP)\ndefault-src 'self'; script-src 'self' 'nonce-...'"]
        SRI["Subresource Integrity (SRI)\nSHA-384 asset hashes"]
    end

    subgraph Client_Tier["Client Presentation Boundary (Browser)"]
        UI["Automora Review Screen (WYSIWYS)"]
        MODAL["High-Value Confirmation Modal\nDisplays Visual Checksum: e.g. [7B4A]"]
        CHALLENGE["Intent Digest Builder\n(RFC 8785 Canonical JCS)"]
        API -->|Secure HTTPS + CSP + SRI| UI
        UI --> MODAL
        MODAL -->|User visually confirms checksum| CHALLENGE
    end

    subgraph FIDO_Tier["Physical Hardware Token"]
        TOKEN["FIDO2 Authenticator\n(Touch ID / YubiKey)"]
        CHALLENGE -->|clientDataJSON.challenge| TOKEN
        TOKEN -->|Sig_user(AuthData || Hash(clientData))| ASSERTION["WebAuthn Assertion"]
    end
```

### 2.1 The 9 Mandatory Presentation Fields

Before the WebAuthn prompt can be triggered, the browser must authoritatively fetch from the server and visually display:

1. **Quotation Number & Title:** (e.g., `QT-2026-0042` — AZtec Automation SCADA Upgrade).
2. **Quotation Version ID & Revision Number:** (e.g., `Version 2 / Rev 01`, Immutable UUID).
3. **Customer & Site Details:** Legal customer entity name, facility location, and contact.
4. **Base Currency & Exchange Rate Snapshot:** (e.g., `USD`, FX rate locked at quotation revision).
5. **Itemized BOM Summary:** Line items count, total hardware cost, total software/engineering cost.
6. **Financial Commercials:** Net Subtotal, Applied Discount %, Taxes, and Grand Total.
7. **True Gross Margin & Markup:** Profit margin expressed to 2 decimal places (e.g. `24.50%`).
8. **Governing Approval Policy & Trigger Reason:** (e.g., `Rule R-03: Margin < 25.00%`).
9. **Visual Checksum (Safety Key):** 4-character visual confirmation code derived from the content digest:
   $$\text{SafetyKey} = \text{upper}\big(\text{SHA-256}(\text{canonicalContentDigest})[0..3]\big) \quad \text{(e.g., \texttt{7B4A})}$$

### 2.2 Client-Side Integrity & Anti-Tampering Controls

1. **Server-Side Authoritative Retrieval:** The client application **never** submits line item prices or totals in the approval intent. The server calculates all totals and the RFC 8785 content digest directly from the database row locks.
2. **Content Security Policy (CSP Level 3):**
   ```http
   Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-rAnd0m123'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';
   ```
   Zero third-party scripts, zero `unsafe-inline`, and zero dynamic `eval()`.
3. **Subresource Integrity (SRI):** All compiled JavaScript and CSS bundles enforce cryptographic integrity attributes (`integrity="sha384-..."`). Any CDN tampering causes the browser to reject asset execution immediately.
4. **Protection Against XSS & Session Hijacking:**
   - Session cookies enforce `HttpOnly; Secure; SameSite=Strict`.
   - Even if an attacker executes DOM-based XSS, the user's private key $SK_{\text{user}}$ resides in hardware and cannot be exfiltrated.
   - If an attacker initiates an unauthorized approval prompt via XSS, the user must physically interact with their authenticator and confirm the visual checksum.
5. **Out-of-Band Notification:** Upon recording any decision, an asynchronous notification (Email/SMS) containing the exact financial terms and safety key is immediately dispatched to the approver.

---

## 3. Authoritative WebAuthn Challenge Protocol

To prevent challenge replay, pre-computation, or cross-stage confusion, every approval intent requires a **CSPRNG-generated random nonce bound to an immutable 12-field canonical payload**.

### 3.1 The 12-Field Canonical Intent Payload (RFC 8785 JCS)

```json
{
  "actorUserId": "00000000-0000-0000-0000-000000000007",
  "canonicalContentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "decision": "APPROVED",
  "delegationId": null,
  "expiresAt": "2026-11-15T14:30:00.000Z",
  "organizationId": "00000000-0000-0000-0000-000000000001",
  "policyRuleId": "00000000-0000-0000-0000-000000000004",
  "policyVersionId": "00000000-0000-0000-0000-000000000003",
  "quotationId": "00000000-0000-0000-0000-000000000002",
  "quotationVersionId": "00000000-0000-0000-0000-000000000005",
  "serverNonce": "4a7f9c2d1b8e6a5f3c0e9d8b7a6c5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d",
  "stageInstanceId": "00000000-0000-0000-0000-000000000006"
}
```

$$\text{IntentPayloadCanonical} = \text{RFC8785\_JCS}(\text{IntentPayload})$$

$$\text{IntentDigest} = \text{SHA-256}(\text{IntentPayloadCanonical})$$

$$\text{WebAuthnChallenge} = \text{base64url}(\text{IntentDigest})$$

> [!IMPORTANT]
> **Anti-Replay Invariant:** `serverNonce` is 32 cryptographically secure random bytes generated via `crypto.randomBytes(32)` on the backend. It is **never** replaced by a deterministic content hash. A new nonce is generated for every approval attempt.

### 3.2 WebAuthn Verification Algorithm (`automora-decision-svc`)

Upon receiving `POST /api/v1/approvals/requests/:reqId/stages/:stgId/decide`:

```
┌────┬─────────────────────────────────┬────────────────────────────────────────────────────────────────────────┐
│ #  │ Verification Phase              │ Exact Cryptographic Assertion & Failure Mode                           │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 1  │ Challenge Nonce Retrieval       │ SELECT id, status, expires_at FROM approval_step_up_challenges         │
│    │ & Single-Use Atomic Consumption │ WHERE server_nonce = :nonce FOR UPDATE;                                │
│    │                                 │ Asserts status = 'ISSUED' AND expires_at > clock_timestamp().          │
│    │                                 │ UPDATE SET status = 'CONSUMED', consumed_at = clock_timestamp().       │
│    │                                 │ If 0 rows updated -> 409 ChallengeExpiredOrConsumedError.             │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 2  │ Intent Digest Reconstruction    │ Reassembles 12-field IntentPayload; executes RFC 8785 canonicalization.│
│    │                                 │ Asserts SHA-256(IntentPayload) == IntentDigest.                        │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 3  │ clientDataJSON Verification     │ 1. Parse JSON: asserts type == "webauthn.get".                         │
│    │                                 │ 2. Asserts clientDataJSON.challenge == base64url(IntentDigest).        │
│    │                                 │ 3. Asserts clientDataJSON.origin == "https://app.automora.com".        │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 4  │ authenticatorData Verification  │ 1. Asserts SHA-256("app.automora.com") == authData.rpIdHash.           │
│    │                                 │ 2. Asserts flags.UP == 1 (User Present).                               │
│    │                                 │ 3. Asserts flags.UV == 1 (User Verified via PIN/Biometric).            │
│    │                                 │ If UV == 0 -> 401 UserVerificationRequiredError.                       │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 5  │ Credential Lookup & Ownership   │ Queries user_webauthn_credentials WHERE credential_id = :cred_id;      │
│    │                                 │ Asserts user_id == :actorUserId AND organization_id == :orgId.         │
│    │                                 │ Asserts is_active == TRUE AND revoked_at IS NULL.                      │
│    │                                 │ If revoked -> 401 CredentialRevokedError.                              │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 6  │ Signature Counter Check         │ If authData.signCount > 0:                                             │
│    │ (Clone Detection)               │ Asserts authData.signCount > credential.sign_count.                    │
│    │                                 │ If signCount <= stored -> 409 ClonedAuthenticatorDetectedError.        │
│    │                                 │ Updates credential.sign_count = authData.signCount.                    │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 7  │ Authenticator Signature Verify  │ Verifies signatureDer using credential.public_key over:                │
│    │                                 │ authDataRaw || SHA-256(clientDataJsonRaw).                             │
│    │                                 │ Uses Node.js crypto.verify(null, data, pubKey, sig).                   │
│    │                                 │ If signature fails -> 401 InvalidAuthenticatorSignatureError.          │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 8  │ Atomic Decision Persistence     │ Inserts into approval_decision_records with provenance_signature       │
│    │                                 │ and auth_session_hash in the same transaction.                         │
└────┴─────────────────────────────────┴────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Final Approval Proof Contract & Schema

The final `approval_proof` envelope persisted in `quotation_versions` and verified at commercial gates is a self-contained, auditable JSON document:

### 4.1 Authoritative TypeScript Interface

```typescript
export interface HumanIntentAttestation {
  stageInstanceId: string;
  stageOrder: number;
  stageKey: string;
  actorUserId: string;
  onBehalfOfUserId: string | null;
  delegationId: string | null;
  decisionOutcome: 'APPROVED';
  decisionRecordedAt: string; // ISO 8601 UTC
  credentialId: string; // Base64URL credential ID
  userVerification: true; // Hard constraint: UV=1
  userPresence: true; // Hard constraint: UP=1
  signCount: number;
  serverNonce: string; // 32-byte hex CSPRNG nonce
  intentDigest: string; // SHA-256 of canonical IntentPayload
  webauthnSignatureDer: string; // Base64URL signature
  authenticatorDataRaw: string; // Base64URL bytes
  clientDataJsonRaw: string; // Base64URL bytes
  publicKeyPem: string; // Public key of approver at decision time
}

export interface FinalApprovalProofEnvelope {
  schemaVersion: 'AUTOMORA_APPROVAL_PROOF_V1';
  organizationId: string;
  quotationId: string;
  quotationVersionId: string;
  canonicalContentDigest: string;
  policyVersionId: string;
  finalizedAt: string; // ISO 8601 UTC
  finalizationSigningPayload: {
    proofSchemaVersion: 'AUTOMORA_FINALIZATION_PROOF_V1';
    organizationId: string;
    quotationId: string;
    quotationVersionId: string;
    quotationContentDigest: string;
    approvalRequestId: string;
    policyVersionId: string;
    completedStageInstances: Array<{
      stageInstanceId: string;
      stageKey: string;
      stageOrder: number;
      quorumSatisfiedAt: string;
    }>;
    allApprovalDecisions: Array<{
      decisionId: string;
      stageInstanceId: string;
      actorUserId: string;
      onBehalfOfUserId: string | null;
      decision: 'APPROVED';
      decidedAt: string;
      intentDigest: string;
    }>;
    humanAttestationDigests: Array<{
      stageInstanceId: string;
      actorUserId: string;
      credentialId: string;
      attestationDigest: string;
    }>;
    finalOutcome: 'APPROVED';
    finalizedAt: string;
    signingKeyId: string;
  };
  kmsSigningProof: {
    kmsKeyArn: string;
    signingAlgorithm: 'ECDSA_SHA_256';
    domainSeparator: 'AUTOMORA_KMS_FINALIZATION_SIG_V1\n';
    finalizationDigest: string; // SHA-256(domainSeparator || RFC8785_JCS(finalizationSigningPayload))
    signatureDer: string; // Base64URL KMS signature
    signedAt: string;
  };
  rfc3161TsaToken: {
    tsaAuthorityName: string;
    timestampUtc: string; // RFC 3161 atomic timestamp
    messageImprint: string; // SHA-256(finalizationDigest || signatureDer)
    tstTokenDer: string; // Base64URL TimeStampToken ASN.1 DER
  };
  finalizationTicketId: string; // UUID from approval_consumed_tickets
  humanIntentAttestations: HumanIntentAttestation[];
}
```

### 4.2 Historical Verification & Credential Revocation Semantics

> [!NOTE]
> **Historical Validity Rule:**  
> If an employee resigns in 2027 and their WebAuthn credential is revoked (`is_active = FALSE`, `revoked_at = '2027-01-15'`), a quotation version approved in 2026 remains **legally and cryptographically valid**.
>
> Downstream verifiers evaluate historical validity using the atomic RFC 3161 timestamp $t_{\text{TSA}}$:
> $$\text{Credential Valid at Decision Time} \iff t_{\text{decision}} \ge \text{registered\_at} \land \big(\text{revoked\_at IS NULL} \lor t_{\text{decision}} < \text{revoked\_at}\big)$$

---

## 5. Threat-Model Corrections & Vulnerability Analysis

```
┌────┬──────────────────────────────────┬──────────────────────────────────────────────────────┬────────────────────────────────────────────────────────┐
│ #  │ Threat Vector                    │ Attack Mechanism & Attacker Goal                     │ Countermeasure & Technical Barrier                     │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 1  │ Compromised Browser Session      │ Attacker steals session bearer JWT / cookies;        │ BLOCKED: Initiating an approval requires an explicit   │
│    │ (Stolen Bearer Token)            │ attempts to approve quotation via API.               │ WebAuthn assertion from the physical FIDO2 device.     │
│    │                                  │                                                      │ The stolen session token alone cannot sign.            │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 2  │ Malicious Frontend Deployment    │ Attacker alters client JS to show fake prices while  │ BLOCKED: Client displays Visual Checksum derived from  │
│    │ (CDN / Asset Tampering)          │ submitting unapproved terms.                         │ server digest; Subresource Integrity (SRI) rejects     │
│    │                                  │                                                      │ tampered JS bundles; out-of-band email verifies terms. │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 3  │ DOM-Based XSS Attack             │ Injected script invokes WebAuthn API to solicit user │ BLOCKED: Strict CSP Level 3 blocks inline/eval scripts;│
│    │                                  │ biometric gesture under false pretenses.             │ User prompted with visual confirmation code;           │
│    │                                  │                                                      │ authenticator prompt indicates origin and action.      │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 4  │ Stolen Physical Authenticator    │ Attacker finds lost YubiKey; attempts to approve.    │ BLOCKED: WebAuthn verification strictly asserts UV=1   │
│    │ (No PIN possessed)               │                                                      │ (User Verification via PIN or biometric). Authenticator│
│    │                                  │                                                      │ locks permanently after 3 consecutive wrong PIN tries. │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 5  │ Stolen Authenticator + PIN       │ Attacker possesses physical YubiKey AND user PIN.    │ MITIGATED: Multi-stage policy requires independent     │
│    │ (Coerced / Stolen Hardware)      │                                                      │ director quorums; Submitter SoD prevents self-approval;│
│    │                                  │                                                      │ device revoked in admin console in < 1 minute.         │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 6  │ Decision Service Compromise      │ Attacker controls decision worker; injects fake rows.│ BLOCKED: Signer and Verifier workers independently     │
│    │                                  │                                                      │ re-verify physical WebAuthn signatures in SQL rows.    │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 7  │ Signer / Verifier Compromise     │ Attacker controls signing or verification container. │ BLOCKED: PostgreSQL kernel Gate 6 and Gate 7 enforce   │
│    │                                  │                                                      │ relational stage completion and null-safe SoD in SQL.  │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 8  │ Total Application-Tier Breach    │ Attacker compromises Decision, Signer, and Verifier. │ BLOCKED AT COMMERCIAL FULFILLMENT: Proof envelope      │
│    │ (All 3 microservices compromised)│ Fake approval row forced into database.              │ carries fake WebAuthn attestations. Downstream dispatch│
│    │                                  │                                                      │ and order conversion gates fail signature checks (409).│
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 9  │ Post-Approval Credential Revoke  │ Approver resigns after quotation approval.           │ HISTORICALLY VALID: Verification asserts timestamp was │
│    │                                  │                                                      │ prior to revocation using RFC 3161 TSA token.          │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 10 │ Changed Quote Before Signing     │ Approver reviews version 1; attacker swaps version 2.│ BLOCKED: Intent payload binds exact content digest and │
│    │ (Time-of-Check to Time-of-Use)   │                                                      │ version ID. Digest mismatch triggers 22000 abort.      │
└────┴──────────────────────────────────┴──────────────────────────────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 6. Executable Adversarial Test Suite

```
┌───────────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                               │ Adversarial Attack Specification                              │ Expected Rejection Outcome │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-PRESENT-DIGEST-TAMPER-01  │ Modify line item price after challenge issued.                │ REJECTED with 22000        │
│                                       │ Submit original WebAuthn assertion.                           │ (ContentDigestMismatch).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-CHALLENGE-DETERMINISTIC-01│ Assert server_nonce has >= 256 bits of entropy.               │ ASSERTION PASSES:          │
│                                       │ Verify nonces across 10,000 iterations are strictly unique.   │ Zero nonce collisions.     │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-WEBAUTHN-UV-MISSING-01    │ Craft WebAuthn assertion with flags.UV = 0 (No PIN/Biometric).│ REJECTED at Decision Gate  │
│                                       │                                                               │ (401 UserNotVerifiedError).│
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-WEBAUTHN-ORIGIN-SPOOF-01  │ Submit assertion with clientDataJSON.origin = "http://evil.com"│ REJECTED at Decision Gate │
│                                       │                                                               │ (401 InvalidOriginError).  │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-CLONE-AUTHENTICATOR-01    │ Submit assertion with signCount <= stored credential counter. │ REJECTED at Decision Gate  │
│                                       │                                                               │ (409 ClonedTokenDetected). │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 6. TEST-ADV-REVOKED-CREDENTIAL-01     │ User credential marked is_active=FALSE; submit assertion.     │ REJECTED at Decision Gate  │
│                                       │                                                               │ (401 CredentialRevoked).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 7. TEST-ADV-SOD-NULL-SAFE-EXISTS-01   │ Set quotation created_by=NULL; creator attempts approval.     │ REJECTED with 42501        │
│                                       │ (Null-safe NOT EXISTS prevents three-valued logic bypass).    │ (SOD_VIOLATION).           │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 8. TEST-ADV-DOWNSTREAM-FAKE-PROOF-01  │ Synthetic proof JSON with fabricated WebAuthn signatures.     │ REJECTED at Dispatch Gate  │
│                                       │ Attempt PDF dispatch via POST /dispatch.                      │ (409 CounterfeitQuotation).│
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 9. TEST-ADV-DELEGATION-EXPIRED-01     │ Proxy attempts to approve after delegation expires_at window. │ REJECTED at Decision Gate  │
│                                       │                                                               │ (403 DelegationExpired).   │
├───────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 10. TEST-ADV-EMERGENCY-REVOKE-DB-01   │ Revoke verification key in SQL; verify zero-cache visibility. │ REJECTED with 55000        │
│                                       │ Next finalization transaction aborts instantaneously (< 1 ms).│ (Key revoked or missing).  │
└───────────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 7. Implementation Planning Dependencies & State

1. **Step 2A.1 (Database DDL):** Must implement all 14 schema tables, including Table 3.13 (`approval_verification_keys`) and Table 3.14 (`approval_consumed_tickets`), with `user_webauthn_credentials` tracking hardware keys.
2. **Step 2A.4 (Stored Procedure):** Must implement the 10-gate `fn_finalize_quotation_approval` with Dual-Key HMAC verification, canonical binary message layout, and null-safe `NOT EXISTS` Segregation of Duties.
3. **Step 2C (Cryptographic Services):** Must implement RFC 8785 JCS canonicalization, AWS KMS ECDSA P-256 signing, RFC 3161 TSA timestamping, and WebAuthn signature verification.
4. **Step 2G (Downstream Enforcement):** Must implement `IAuthoritativeApprovalVerifier` across quotation PDF dispatch and sales order conversion.

---

## 8. Final Audit Conclusion

The Human Authorization Protocol closes the gap between cryptographic tokens and authentic human consent.

By anchoring approvals in unextractable FIDO2 hardware keys, embedding human attestations in the final proof envelope, enforcing null-safe database invariants, and re-verifying hardware signatures at commercial fulfillment gates, the system guarantees that no quotation can be dispatched or converted to a sales order without authentic, verified human approval.

- **Protocol Audit Verdict:** **PASS** (Protocol is fully specified and approved for implementation planning).
- **Execution Boundary:** **Step 2A.1 remains strictly FROZEN.** Awaiting explicit human instruction and authorization before creating migrations or authoring code.
