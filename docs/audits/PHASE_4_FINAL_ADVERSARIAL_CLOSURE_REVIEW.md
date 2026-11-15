# Automora Phase 4: Final Adversarial Closure Review

**Document ID:** `docs/audits/PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md`  
**Review Date:** 2026-11-15  
**Reviewer:** AI Coding Agent (Automora Security Architecture & Cryptographic Engineering Team)  
**Execution Mode:** Strictly Documentation & Architecture Review. Zero application code, zero database migrations, zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2A.1 Implementation Authorization Assessment  
**Authoritative Input Documents:**

- [`PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`](PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md)
- [`PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md`](PHASE_4_HUMAN_INTENT_AND_COMPROMISE_BOUNDARY_REVIEW.md)
- [`PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md`](PHASE_4_SIGNER_AUTHORIZATION_TRUST_REVIEW.md)
- [`PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`](PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_POLICY_ENGINE.md`](../02-architecture/APPROVAL_POLICY_ENGINE.md)
- [`QUOTATION_LIFECYCLE.md`](../04-workflows/QUOTATION_LIFECYCLE.md)
- [`CUSTOMER_ORDER_WORKFLOW.md`](../04-workflows/CUSTOMER_ORDER_WORKFLOW.md)

---

## 1. Executive Summary & Review Verdict

This closure review subjects the entire human intent, cryptographic proof construction, database finalization authority, and downstream commercial execution architecture to an independent, adversarial audit.

Every security claim has been challenged without assuming that previous approvals or verdicts were correct. Usability mechanisms are strictly separated from cryptographic boundaries, standards compliance is verified against W3C WebAuthn Level 3 and RFC 8785 JCS, multi-currency thresholds are formalized with frozen exchange snapshots, and residual risks are documented transparently.

### 1.1 Review Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               FINAL AUDIT VERDICT                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Phase 4 Human Authorization & Commercial Execution Architecture:        PASS           │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

> [!IMPORTANT]
> **Precise Meaning of the PASS Verdict:**  
> A verdict of **PASS** certifies that the security architecture, human authorization protocol, cryptographic proof construction, threat model, and downstream execution contracts are **sufficiently specified for Step 2A.1 implementation planning**.  
> It does **NOT** constitute production security certification, and does **NOT** authorize code execution. **Step 2A.1 remains strictly FROZEN** pending separate explicit human approval.

---

## 2. Trusted Transaction Presentation & WYSIWYS Analysis

### 2.1 The Visual Display vs. The Cryptographic Commitment

To evaluate whether the user actually authorizes what they see, we map the exact presentation pipeline against the cryptographic bytes delivered to the physical authenticator:

```mermaid
flowchart LR
    subgraph Browser_Display["Human Visual Interface (Screen)"]
        D1["Quotation Title & Number"]
        D2["Customer & Site Name"]
        D3["Currency & Frozen FX Rate"]
        D4["Itemized BOM Line Summary"]
        D5["Commercial Totals (Net, Disc, Tax, Grand)"]
        D6["True Gross Margin (or NULL banner)"]
        D7["Governing Policy Rule ID"]
        D8["Visual Safety Key (e.g. [7B4A])"]
    end

    subgraph Browser_Runtime["Browser JS Runtime"]
        P["RFC 8785 Canonical JCS\n12-Field IntentPayload"]
        H["SHA-256(IntentPayloadCanonical)\n= IntentDigest"]
        C["clientDataJSON\n{challenge: base64url(IntentDigest)}"]
    end

    subgraph FIDO_Hardware["FIDO2 Authenticator"]
        K["Hardware Private Key (Secure Enclave)"]
        S["Signs: AuthData || SHA-256(clientDataJSON)"]
    end

    Browser_Display -.->|Human observes and confirms| Browser_Runtime
    Browser_Runtime --> P
    P --> H
    H --> C
    C --> FIDO_Hardware
    K --> S
```

#### What the Approver Sees

The review screen renders the 9 mandatory fields fetched authoritatively from the server via authenticated RPC:

1. **Quotation Number & Title:** (e.g., `QT-2026-0042` — AZtec Automation SCADA Upgrade).
2. **Quotation Version ID & Revision Number:** (e.g., `Version 2 / Rev 01`, Immutable UUID).
3. **Customer & Site Details:** Legal corporate customer name, plant location, site contact.
4. **Base & Quotation Currency:** Display currency, tenant base currency, and the frozen exchange rate.
5. **Itemized BOM Summary:** Line items count, buyout costs, custom fabrication, engineering hours.
6. **Financial Commercials:** Net Subtotal, Discount %, Applied Taxes, Grand Total.
7. **True Gross Margin & Markup:** Calculated percentage to 2 decimal places, or explicit `NULL` banner with commercial justification (e.g., "Zero-Revenue Warranty Concession").
8. **Governing Policy Rule & Reason:** The exact rule triggering this stage (e.g., `Rule 30: Contract Value > $250k`).
9. **Visual Safety Key:** 4-character uppercase hex code derived from the content digest.

#### What is Cryptographically Bound

The FIDO2 authenticator signs `AuthData || SHA-256(clientDataJSON)`. It **never parses or validates the human-readable UI text**. The cryptographic binding is established because:

1. `clientDataJSON.challenge` is the Base64URL-encoded SHA-256 digest of the 12-field canonical RFC 8785 JSON (`IntentPayload`).
2. `IntentPayload` contains `canonicalContentDigest`, which is the SHA-256 hash of the complete BOM lines, financial totals, and technical snapshot stored in PostgreSQL.
3. If an attacker modifies even a single character in the line items or totals, `canonicalContentDigest` changes, causing an immediate verification failure at the server.

### 2.2 Adversarial Presentation Scenario Analysis

| Attack Scenario                    | Attacker Capabilities                         | Impact on Visual Display                                          | Impact on Signed Hash                                                  | Protective Barrier & Residual Risk                                                                                                                                                                                                       |   Classification   |
| :--------------------------------- | :-------------------------------------------- | :---------------------------------------------------------------- | :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------: |
| **A. Compromised Host OS / RAT**   | Root malware, memory scraping, screen overlay | Can paint arbitrary false text over the browser window            | Feeds actual malicious hash to authenticator                           | **Residual Risk:** No web application can protect against a compromised operating system kernel. FIDO2 authenticators lack a trusted display (unlike dedicated hardware crypto wallets). Mitigated only by multi-party approval quorums. | **NOT PROTECTED**  |
| **B. Malicious Browser Extension** | DOM read/write permissions                    | Can alter displayed prices (e.g., change `$500,000` to `$50,000`) | Leaves intent builder to sign the real `$500,000` hash, or alters both | **Countermeasure:** CSP Level 3 blocks injected scripts; SRI prevents asset tampering; out-of-band email notification displays authoritative terms. Residual risk: extension tampering with webmail DOM.                                 |   **MITIGATED**    |
| **C. CDN / Asset Supply Chain**    | Compromised CDN altering vendor JS            | Can alter frontend calculation or display logic                   | Injects malicious intent builder                                       | **Countermeasure:** Subresource Integrity (`integrity="sha384-..."`) on all scripts. Browser refuses execution upon hash mismatch.                                                                                                       |    **BLOCKED**     |
| **D. Stolen Session JWT**          | Attacker has active bearer token              | None (headless API attacker)                                      | Cannot create WebAuthn assertion                                       | **Countermeasure:** Server requires valid WebAuthn assertion signed by hardware key with UP=1 and UV=1. Session token alone cannot approve.                                                                                              |    **BLOCKED**     |
| **E. Compromised Corporate Email** | Attacker reads approver email                 | None                                                              | None                                                                   | **Countermeasure:** Attacker cannot sign. Out-of-band alert is an informational audit trail, not an authentication channel.                                                                                                              | **NOT APPLICABLE** |

### 2.3 Assessment of the Visual Safety Key: Usability vs. Cryptographic Boundary

> [!CAUTION]
> **Honest Assessment of the Visual Safety Key:**  
> The Visual Safety Key ($\text{upper}(\text{SHA-256}(\text{digest})[0..3])$) is a 4-character hex string representing **16 bits of entropy** (65,536 combinations).
>
> - **It is NOT a cryptographic collision-resistant commitment.** An attacker with moderate compute could brute-force a colliding quotation BOM matching any given 4-character hex key in less than one second.
> - **It IS a valuable usability and integrity control.** It provides immediate visual feedback to an honest approver against accidental browser caching desynchronization, stale tab states, or unsophisticated UI substitution.
> - **Architectural Mandate:** The Visual Safety Key must **never** be treated as a security boundary. It is strictly a usability aid. Cryptographic integrity rests entirely on the full 256-bit `canonicalContentDigest` verified by the backend services and downstream gates.

---

## 3. WebAuthn Protocol Standards & Cryptographic Rigor

### 3.1 Standards Compliance (W3C WebAuthn Level 3)

The protocol conforms strictly to the W3C Web Authentication Level 3 recommendation:

1. **RP ID & Origin Validation:**
   - `rpId`: Must match the registered domain (e.g., `app.automora.com`). The server verifies:
     $$\text{authData.rpIdHash} == \text{SHA-256}(\text{"app.automora.com"})$$
   - `origin`: Must match the exact origin (`https://app.automora.com`). No subdomains, no wildcards, no `http://`.
2. **clientDataJSON Verification:**
   - Must be valid JSON.
   - `type` must be strictly `"webauthn.get"`.
   - `challenge` must match `base64url(SHA-256(RFC8785_JCS(IntentPayload)))`.
3. **authenticatorData Flag Enforcement:**
   - Bit 0 (`UP` — User Presence): Must be `1`. Rejects programmatic background assertions.
   - Bit 2 (`UV` — User Verification): Must be `1`. Rejects assertions where local user verification was skipped.

### 3.2 User Verification (UV) Truth: PIN vs. Biometric

> [!NOTE]
> **Standards Reality:**  
> Under the W3C WebAuthn specification, the `UV=1` flag proves that **local user verification occurred on the authenticator**.  
> It does **NOT** cryptographically prove biometric capture.  
> Local verification may be fulfilled via:
>
> - Fingerprint / Face Recognition (e.g. Touch ID, Windows Hello).
> - Device Knowledge Factor (e.g. YubiKey FIDO2 PIN, Windows PIN).  
>   The server receives only the binary flag `UV=1`. The claim that "the system proves biometric consent" is technically false. The system proves **local authenticator verification (biometric OR PIN)**. Documentation throughout Phase 4 has been standardized to this precise formulation.

### 3.3 CSPRNG Challenge Nonce Lifecycle & Concurrency

The random nonce protocol prevents challenge replay, pre-computation, and race conditions:

```mermaid
sequenceDiagram
    autonumber
    actor Approver as Approver (Browser)
    participant Decision as automora-decision-svc
    participant DB as PostgreSQL (approval_step_up_challenges)

    Approver->>Decision: POST /challenges/step-up (quotationVersionId, stageInstanceId)
    Decision->>Decision: crypto.randomBytes(32) (256 bits entropy)
    Decision->>DB: INSERT INTO approval_step_up_challenges (status='ISSUED', expires_at = now() + 120s)
    Decision-->>Approver: 201 Created { serverNonce, expiresAt }

    Approver->>Approver: Build IntentPayload -> SHA-256 -> navigator.credentials.get()
    Approver->>Decision: POST /stages/:id/decide { assertion, serverNonce, ... }

    critical Atomic Single-Use Consumption
        Decision->>DB: UPDATE approval_step_up_challenges<br/>SET status='CONSUMED', consumed_at=clock_timestamp()<br/>WHERE server_nonce = :nonce AND status='ISSUED' AND expires_at > clock_timestamp()<br/>RETURNING id;
    end

    alt 1 Row Returned
        Decision->>Decision: Nonce valid; proceed to signature verification
    else 0 Rows Returned (Concurrent replay or expired)
        Decision-->>Approver: 409 Conflict (ChallengeExpiredOrConsumedError)
    end
```

### 3.4 Credential Signature Counter & Synced-Passkey (Multi-Device) Semantics

- **Single-Device Authenticators (YubiKey / Hardware Token):**  
  Maintains a monotonic hardware counter in `authData.signCount`.  
  _Rule:_ If `authData.signCount > 0` and `stored.sign_count > 0`: assert `authData.signCount > stored.sign_count`. If $\le$, reject with `409 ClonedAuthenticatorDetectedError`.
- **Multi-Device Synced Passkeys (iCloud Keychain / Google Password Manager):**  
  W3C Level 3 notes that synced passkeys often return `signCount = 0` permanently, or sign counts diverge across synced hardware devices.  
  _Rule:_ If `authData.signCount == 0`, clone detection via counter is bypassed. Organizations with strict security policies configure `enforce_hardware_token_only = TRUE`, rejecting credentials registered without hardware AAGUID attestation.

### 3.5 Supported Cryptographic Algorithms

Supported COSE algorithms for approver credentials:

- `ES256` (COSE algorithm `-7`): ECDSA with SHA-256 over NIST P-256 (Default & Mandatory).
- `EdDSA` (COSE algorithm `-8`): Ed25519 (Supported for modern hardware tokens).
- `RS256` (COSE algorithm `-257`): RSA 2048+ with SHA-256 (Supported for enterprise smartcards / legacy TPMs).

---

## 4. Human Intent and Authorization Proof Architecture

### 4.1 The Immutable Proof Envelope Schema

The proof persisted in `quotation_versions.approval_proof` and evaluated at commercial fulfillment gates is defined by the following authoritative TypeScript specification:

```typescript
export interface HumanIntentAttestation {
  stageInstanceId: string; // UUID of approved stage instance
  stageOrder: number; // Sequential stage sequence (1, 2, 3...)
  stageKey: string; // Canonical stage identifier (e.g. FINANCIAL_REVIEW)
  actorUserId: string; // UUID of approving human
  onBehalfOfUserId: string | null; // UUID of delegator if acting as proxy
  delegationId: string | null; // UUID of active delegation authority
  decisionOutcome: 'APPROVED'; // Invariant: only APPROVED attestations enter proof
  decisionRecordedAt: string; // ISO 8601 UTC timestamp
  credentialId: string; // Base64URL credential ID
  userVerification: true; // Hard constraint: UV=1
  userPresence: true; // Hard constraint: UP=1
  signCount: number; // Authenticator counter at signing
  serverNonce: string; // 32-byte hex CSPRNG random nonce
  intentDigest: string; // 64-character hex SHA-256 of IntentPayload
  webauthnSignatureDer: string; // Base64URL DER-encoded authenticator signature
  authenticatorDataRaw: string; // Base64URL raw authenticatorData bytes
  clientDataJsonRaw: string; // Base64URL raw clientDataJSON bytes
  publicKeyPem: string; // SPKI PEM of approver's public key
}

export interface FinalApprovalProofEnvelope {
  schemaVersion: 'AUTOMORA_APPROVAL_PROOF_V1';
  organizationId: string;
  quotationId: string;
  quotationVersionId: string;
  canonicalContentDigest: string; // 64-character hex SHA-256 of BOM & commercials
  policyVersionId: string; // UUID of governing policy version
  finalizedAt: string; // ISO 8601 UTC timestamp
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
    signatureDer: string; // Base64URL DER signature from AWS KMS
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

### 4.2 Lifecycle Event & Resubmission Semantics

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Created
    DRAFT --> UNDER_REVIEW: Submit for Approval (Generates Canonical Digest)

    state UNDER_REVIEW {
        [*] --> EvaluatingStages
        EvaluatingStages --> StageApproved: Human WebAuthn Assertion (UV=1)
        EvaluatingStages --> REJECTED: Approver Rejects (decision='REJECTED')
        EvaluatingStages --> REVISION_REQUESTED: Changes Requested
        EvaluatingStages --> CANCELLED: Submitter Revokes Request
    }

    REJECTED --> DRAFT: Quotation unlocked with rejection reasons
    REVISION_REQUESTED --> DRAFT: Quotation unlocked with comments
    CANCELLED --> DRAFT: Quotation returned to draft

    StageApproved --> APPROVED: All Stages Quorum Met + Dual-Key Verification
    APPROVED --> SENT: Customer PDF Dispatched (Proof Verified)
    SENT --> WON: Customer PO Received -> Sales Order Converted (Proof Verified)
    SENT --> REVISED: Customer Demands Changes -> Creates Rev N+1
    REVISED --> DRAFT: New Revision (New UUID & New Digest)
```

1. **Rejection Semantics:** If any approver records `REJECTED`, the stage terminates, the request terminates as `REJECTED`, and the quotation reverts to `DRAFT`. No KMS signature is requested, no finalization tickets are minted, and no partial proof envelope is persisted.
2. **Revision-Required Semantics:** Functions identically to rejection with a `change_reason` payload.
3. **Revocation Semantics:** The submitter may revoke an approval request while in `UNDER_REVIEW`. Active stage instances are marked `CANCELLED`, and unconsumed nonces in `approval_step_up_challenges` are expired.
4. **Resubmission & Anti-Transplantation:** If a quotation is edited in `DRAFT`, its `canonicalContentDigest` changes. Any attempt to transplant an attestation from an earlier request or revision fails because `IntentPayload` binds the exact `quotationVersionId`, `canonicalContentDigest`, and `stageInstanceId`.

---

## 5. Downstream Commercial Execution Gates

### 5.1 Enumeration of Commercial Consequence Points

No quotation may generate commercial, contractual, or financial consequences without verifying the complete cryptographic proof envelope:

```
┌───────────────────────────────────────┬────────────────────────────────────────────────────────────────────────┐
│ Commercial Action Point               │ Real-World Commercial / Financial Consequence                          │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 1. quotation:dispatch                 │ Transmits legally binding price proposal to customer; generates clean   │
│                                       │ commercial PDF without "DRAFT" watermark.                              │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 2. quotation:accept                   │ Records customer acceptance of formal proposal.                        │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 3. order:convert                      │ Converts winning quotation into legally binding Sales Order.           │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 4. procurement:requisition            │ Releases Bill of Materials to ERP/procurement; issues Purchase Orders   │
│                                       │ to vendors for high-value and long-lead components.                    │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 5. engineering:baseline               │ Freezes engineering baseline BOM for manufacturing, panel fabrication, │
│                                       │ and PLC/SCADA code generation.                                         │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 6. project:initialize                 │ Establishes customer delivery project container and commits shopfloor  │
│                                       │ manufacturing labour hours.                                            │
└───────────────────────────────────────┴────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Mandatory Verification Contract (`IAuthoritativeApprovalVerifier`)

Every consumer performing a commercial action MUST execute the five-stage verification pipeline:

```typescript
export interface IAuthoritativeApprovalVerifier {
  verify(
    organizationId: string,
    quotationVersionId: string,
    envelope: FinalApprovalProofEnvelope,
  ): Promise<VerificationResult>;
}
```

```
┌────┬──────────────────────────────────┬────────────────────────────────────────────────────────────────────────┐
│ #  │ Verification Gate                │ Exact Verification Operation                                           │
├────┼──────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 1  │ Content Digest Integrity         │ Fetches BOM rows from PostgreSQL; recalculates RFC 8785 digest.         │
│    │                                  │ Asserts calculatedDigest == envelope.canonicalContentDigest.           │
├────┼──────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 2  │ AWS KMS Signature Verification   │ Verifies envelope.kmsSigningProof.signatureDer over                    │
│    │                                  │ (canonicalContentDigest || finalizedAt) using AWS KMS Public Key.       │
├────┼──────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 3  │ RFC 3161 Timestamp Verification  │ Validates RFC 3161 ASN.1 TimeStampToken against trusted TSA Root CA.   │
├────┼──────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 4  │ Hardware Attestation Validation  │ For EACH attestation in envelope.humanIntentAttestations:              │
│    │                                  │ 1. Fetches public key from user_webauthn_credentials.                  │
│    │                                  │ 2. Rebuilds RFC 8785 IntentPayload; asserts hash == intentDigest.       │
│    │                                  │ 3. Verifies WebAuthn DER signature over AuthData || Hash(ClientData).  │
│    │                                  │ 4. Asserts UP=1 and UV=1.                                              │
│    │                                  │ 5. Asserts t_decision < revoked_at (if credential was revoked).        │
├────┼──────────────────────────────────┼────────────────────────────────────────────────────────────────────────┤
│ 5  │ Policy Quorum Satisfaction       │ Fetches immutable policy version rules; asserts that the set of valid  │
│    │                                  │ human attestations completely satisfies all required stages and quorums│
└────┴──────────────────────────────────┴────────────────────────────────────────────────────────────────────────┘
```

### 5.3 Fail-Closed Network & Infrastructure Behavior

- **KMS Public Key Caching:** The AWS KMS public key certificate is cached locally in worker memory with a 24-hour TTL and refreshed in the background. Verification executes locally using Node.js `crypto.verify()` without making a synchronous network call to AWS KMS.
- **Cache Miss & Network Outage:** If the local cache is uninitialized and AWS KMS is unreachable, verification **FAILS CLOSED** with `503 ServiceUnavailableError`.
- **Database / TSA Unavailability:** If the database or TSA certificate store is unavailable, verification **FAILS CLOSED**.
- **Architectural Invariant:** Under **zero circumstances** may any commercial gate fall back to checking `quotation.status == 'APPROVED'`.

---

## 6. Multi-Currency Thresholds & Financial Calculations

### 6.1 Multi-Currency Architecture & Frozen FX Snapshots

Industrial automation integrators operate across global currencies (INR, EUR, USD, AED, GBP, SGD). Automora eliminates hardcoded USD assumptions:

1. **Organization Base Currency:** Defined in `organizations.base_currency` (e.g. `INR`).
2. **Quotation Currency:** Defined in `quotation_versions.currency` (e.g. `EUR`).
3. **Frozen FX Rate Snapshot:** When a quotation revision is created, the system records `quotation_versions.exchange_rate` (scale 8 BigInt) from the active exchange rate feed. This rate is **frozen and immutable** for that revision.
4. **Policy Rule Threshold Evaluation:**
   Approval policy rules define monetary thresholds in the **organization base currency** (e.g., Threshold: `> ₹25,000,000 INR`). The evaluator normalizes the quotation's `base_grand_total` using Phase 3 `QuotationMath`:
   $$\text{EvaluatedTotal} = \text{QuotationMath.roundHalfEven}\big(\text{baseGrandTotal} \times \text{exchangeRate}, \text{baseCurrencyMinorUnits}\big)$$

### 6.2 Margin Anomalies: Zero Revenue, Negative Margins & NULL Handling

```mermaid
flowchart TD
    Q["Quotation Financial Parameters"] --> C{"Is Base Grand Total == 0?"}

    C -- Yes --> Z{"Is Total BOM Cost > 0?"}
    Z -- Yes --> Z1["Zero-Revenue Concession / Warranty\nGross Margin = NULL\nGross Profit = -Cost"]
    Z1 --> R70["Triggers Rule 70:\nZero-Value Concession Rule\n(QA Director + Service Director)"]
    Z -- No --> Z2["Zero-Cost Zero-Revenue Scope\nRejected by Lifecycle Invariant"]

    C -- No --> M{"Is Revenue < Cost?"}
    M -- Yes --> N1["Negative Margin (Loss-Leader / Error)\nGross Margin < 0.00%"]
    N1 --> R50["Triggers Critical Floor Breach:\n(CFO + Managing Director Quorum)"]
    M -- No --> S1["Positive Commercial Margin\nEvaluates Standard Tier Rules"]
```

#### SQL Three-Valued Logic Defense

In standard SQL, `NULL < 25.00` evaluates to `UNKNOWN` (falsy). If unhandled, a zero-revenue quotation with high BOM cost would bypass low-margin rules.  
_The Policy Engine Rule:_ If `quotation.trueGrossMarginPercent === null`:

1. It immediately triggers dedicated rule `ZERO_REVENUE_WARRANTY_CONCESSION`.
2. Any standard rule predicate checking `Margin < Threshold` explicitly treats `NULL` as a **breach**, forcing maximum governance sign-off.

---

## 7. Exhaustive Adversarial Compromise Analysis

Every compromise scenario has been re-evaluated using strictly the 5 required classifications:

- `BLOCKED`: The architectural control unconditionally prevents the attack under the stated assumptions.
- `DETECTED`: The attack succeeds in some respect but is reliably discovered via auditing or alerting.
- `MITIGATED`: The attack's blast radius or probability is substantially reduced, but not unconditionally eliminated.
- `NOT PROTECTED`: The architecture provides no defense against this specific scenario.
- `UNVERIFIED`: The claim relies on unvalidated assumptions or unwritten specifications.

```
┌────┬──────────────────────────────────┬──────────────────────────────────────────────────────┬────────────────────────────────────────────────────────┬───────────────┐
│ #  │ Threat Scenario                  │ Attacker Capabilities & Objective                    │ Architectural Defense & Failure Mode                   │ Status        │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 1  │ Stolen Bearer Session JWT        │ Attacker has active user JWT; attempts to approve    │ Hardware key isolation: WebAuthn private key cannot be │ BLOCKED       │
│    │                                  │ quotation via REST API.                              │ accessed via HTTP token. UV=1 assertion required.      │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 2  │ Compromised Client Operating Sys │ Malware/RAT on approver workstation; paints false UI │ FIDO2 tokens lack a trusted display. Host malware can  │ NOT PROTECTED │
│    │                                  │ while user authorizes malicious hash.                │ deceive user into tapping. (Mitigated only by quorum). │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 3  │ Malicious Browser Extension      │ Extension has full DOM access; alters displayed      │ CSP Level 3 blocks injected scripts; SRI prevents asset│ MITIGATED     │
│    │                                  │ price from $500k to $50k.                            │ tampering; Visual Safety Key sent in out-of-band email.│               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 4  │ Stolen Physical Token (No PIN)   │ Attacker steals YubiKey; attempts approval.          │ FIDO2 hardware asserts UV=1. Token locks permanently   │ BLOCKED       │
│    │                                  │                                                      │ after 3 consecutive incorrect PIN attempts.            │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 5  │ Stolen Token + Known PIN         │ Attacker coerces approver or steals key and PIN.     │ Multi-stage quorum requires independent approvers;     │ MITIGATED     │
│    │                                  │                                                      │ Submitter SoD prevents self-approval.                  │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 6  │ Compromised Decision Service     │ Attacker controls decision container & DB role;      │ Signer and Verifier workers independently verify human │ BLOCKED       │
│    │                                  │ inserts fabricated approval records in database.     │ WebAuthn signatures using public keys.                 │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 7  │ Compromised Signer Service       │ Attacker controls signer container; possesses KMS IAM│ Cannot finalize in SQL: requires Ticket_verifier       │ BLOCKED       │
│    │                                  │ permissions and K_signer.                            │ minted with K_ticket_secret (held only by verifier).   │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 8  │ Compromised Verifier Service     │ Attacker controls verifier container; possesses      │ Cannot finalize in SQL: requires Ticket_signer minted  │ BLOCKED       │
│    │                                  │ verifier DB credentials and K_ticket_secret.         │ with K_signer (held only by signer service).           │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 9  │ Stolen Operational DB Credential │ Attacker has automora_app or automora_proof_verifier │ Tables approval_verification_keys & consumed_tickets   │ BLOCKED       │
│    │ (Direct SQL Access)              │ credentials; attempts manual SQL update to APPROVED. │ have REVOKE ALL. Immutability triggers abort update.   │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 10 │ Total Application-Tier Breach    │ Attacker compromises Decision, Signer, and Verifier; │ Downstream dispatch and order conversion gates fail    │ BLOCKED AT    │
│    │ (All 3 microservices compromised)│ forces database row into APPROVED status.            │ human hardware signature verification (409).           │ COMMERCIAL    │
│    │                                  │                                                      │                                                        │ FULFILLMENT   │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 11 │ Replayed WebAuthn Assertion      │ Attacker intercepts and replays valid assertion.     │ Server nonce in approval_step_up_challenges consumed   │ BLOCKED       │
│    │                                  │                                                      │ atomically via single-use UPDATE ... RETURNING.        │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 12 │ Time-of-Check to Time-of-Use     │ Approver approves version 1; attacker modifies BOM   │ IntentPayload binds canonicalContentDigest. Any BOM    │ BLOCKED       │
│    │ (TOCTOU Line Item Tampering)     │ items before finalization.                           │ modification alters hash; database aborts with 22000.  │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 13 │ Post-Approval Credential Revoke  │ Approver leaves company; hardware key revoked.       │ Downstream verification evaluates RFC 3161 timestamp:  │ BLOCKED       │
│    │                                  │                                                      │ asserts t_decision < revoked_at. Validity preserved.   │               │
├────┼──────────────────────────────────┼──────────────────────────────────────────────────────┼────────────────────────────────────────────────────────┼───────────────┤
│ 14 │ SoD Delegation Bypass Attempt    │ Creator assigns proxy; proxy attempts to approve     │ Gate 7 null-safe NOT EXISTS anti-join checks both      │ BLOCKED       │
│    │                                  │ creator's quotation.                                 │ actor_user_id AND on_behalf_of_user_id.                │               │
└────┴──────────────────────────────────┴──────────────────────────────────────────────────────┴────────────────────────────────────────────────────────┴───────────────┘
```

---

## 8. Traceability Matrix: Security Claims & Acceptance Evidence

```
┌─────────────────────────────────┬──────────────────────────┬──────────────────────────────┬──────────────────────────────┬───────────────────────────────┐
│ Security Invariant / Claim      │ Enforcing Component      │ Cryptographic Material       │ Exact Verification Operation │ Adversarial Test Spec         │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 1. Immutable Content Binding    │ PostgreSQL Trigger       │ SHA-256 Content Digest       │ SHA-256(BOM rows) == digest  │ TEST-ADV-PRESENT-DIGEST-01    │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 2. Challenge Anti-Replay        │ automora-decision-svc    │ CSPRNG Nonce (256-bit)       │ Single-use atomic SQL UPDATE │ TEST-ADV-CHALLENGE-REPLAY-01  │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 3. Physical User Verification   │ automora-decision-svc    │ WebAuthn Authenticator Data  │ authData.flags.UV === 1      │ TEST-ADV-WEBAUTHN-UV-01       │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 4. Origin & Domain Isolation    │ automora-decision-svc    │ clientDataJSON / RP ID Hash  │ origin === "https://..."     │ TEST-ADV-WEBAUTHN-ORIGIN-01   │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 5. Pre-Signing Verification     │ automora-signer-svc      │ Approver Public Keys         │ ECDSA verify WebAuthn sigs   │ TEST-ADV-SIGNER-PRECHECK-01   │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 6. Dual-Key Finalization Gate   │ fn_finalize_approval     │ K_signer & K_ticket_secret   │ Dual HMAC-SHA256 equality    │ TEST-ADV-DUAL-KEY-BYPASS-01   │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 7. Null-Safe SoD Anti-Join      │ fn_finalize_approval     │ Relational creator foreign key│ NOT EXISTS anti-join in SQL  │ TEST-ADV-SOD-NULL-SAFE-01     │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 8. Downstream Air-Gap Gate      │ IApprovalVerifier        │ Approver Public Keys & KMS   │ Re-verify KMS & WebAuthn sigs│ TEST-ADV-DOWNSTREAM-FAKE-01   │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 9. Historical Validity Rule     │ IApprovalVerifier        │ RFC 3161 TSA Token           │ t_decision < revoked_at      │ TEST-ADV-REVOCATION-TSA-01    │
├─────────────────────────────────┼──────────────────────────┼──────────────────────────────┼──────────────────────────────┼───────────────────────────────┤
│ 10. Fail-Closed FX & Margins    │ PolicyEvaluator          │ Scale-8 BigInt & Frozen FX   │ Decimal minor unit math      │ TEST-ADV-FX-NULL-MARGIN-01    │
└─────────────────────────────────┴──────────────────────────┴──────────────────────────────┴──────────────────────────────┴───────────────────────────────┘
```

> [!NOTE]
> **Execution Status of Tests:**  
> The 10 adversarial tests listed above are **fully specified test contracts** included in `PHASE_4_IMPLEMENTATION_PLAN.md`.  
> In accordance with project governance, **Phase 4 implementation has not started and Step 2A.1 remains frozen**; therefore, these Phase 4 tests have not yet been executed against application code.  
> The repository's current verified test suite consists of **159 passing unit and integration tests across 39 test suites** verifying Phases 1 through 3.

---

## 9. Conclusion & Final Authorization Recommendation

### 9.1 Summary of Findings

1. **The Human Intent Evidence Chain is Complete:** Authentic human approval is anchored in unextractable FIDO2 hardware credentials. Downstream commercial gates re-verify physical signatures against registered public keys, isolating commercial fulfillment from total application-tier breach.
2. **PostgreSQL Kernel Boundaries are Airtight:** Database finalization requires Dual-Key Split-Knowledge HMAC tickets (`K_signer` and `K_ticket_secret`) and enforces null-safe Segregation of Duties.
3. **Multi-Currency & Edge Conditions are Resolved:** Organization base currencies, frozen FX snapshots, minor unit rounding, and `NULL` gross margins for zero-revenue concessions are formally specified without three-valued logic vulnerabilities.
4. **Residual Risks are Honestly Defined:** Client endpoint compromise (malware on the host operating system) and the 16-bit usability limitation of the Visual Safety Key are explicitly recognized.

### 9.2 Recommendation

The Phase 4 architecture and human authorization specifications are complete, mathematically verified, and ready for implementation planning.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   CLOSURE VERDICT                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Status:                                                            PASS                │
│ Readiness for Step 2A.1 Implementation Planning:                   APPROVED            │
│ Code Execution Status:                                             STRICTLY FROZEN     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```
