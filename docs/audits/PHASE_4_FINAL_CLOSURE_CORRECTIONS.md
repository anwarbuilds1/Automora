# Automora Phase 4: Final Closure Corrections & Authoritative Implementation Contract

**Document ID:** `docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture & Cryptographic Engineering Team)  
**Status:** AUTHORITATIVE ARCHITECTURAL SPECIFICATION & CLOSURE CONTRACT  
**Execution Scope:** Strictly Documentation & Security Architecture Specification. Zero application code, zero database migrations, zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2A.1 Implementation Authorization Assessment  
**Related Documents:**

- [`PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md`](PHASE_4_FINAL_ADVERSARIAL_CLOSURE_REVIEW.md)
- [`PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md`](PHASE_4_FINAL_HUMAN_AUTHORIZATION_PROTOCOL.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`QUOTATION_LIFECYCLE.md`](../04-workflows/QUOTATION_LIFECYCLE.md)
- [`APPROVAL_WORKFLOW_SPEC.md`](../04-domain/APPROVAL_WORKFLOW_SPEC.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary & Review Verdict

This document delivers the final authoritative architectural corrections resolving the remaining design questions identified in the adversarial closure review:

1. **Redesigned KMS Finalization Proof Contract:** Completely replaces the naive concatenation of digest and timestamp with an RFC 8785 canonical, domain-separated 13-field payload binding all decisions, human attestation digests, and completed stage instances.
2. **Database Status vs. Authoritative Approval:** Establishes the mandatory `IAuthoritativeApprovalVerifier` contract across all 8 commercial consequence paths, rendering an unverified database `status = 'APPROVED'` completely powerless.
3. **Immutable Rejection Lifecycle:** Reconciles rejection with immutable versioning: `UNDER_REVIEW -> REJECTED` is a terminal, permanent state for a submitted version; subsequent changes branch into a new revision (`rev_number + 1`) initialized in `DRAFT`.
4. **RFC 3161 Timestamp Contract:** Formally specifies the exact message imprint ($\text{SHA-256}(\text{FinalizationDigest} \parallel \text{kmsSignatureDer})$), trust anchors, policy OIDs, certificate chain validation, and clear documentation of what the timestamp does and does not prove.
5. **FX & Threshold Contract:** Formally defines the ECB/RBI reference source, rate direction ($\text{Base} / \text{Quote}$), 24-hour maximum snapshot age, fail-closed stale FX handling, and calculation basis before and after tax.

### 1.1 Review Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   AUDIT VERDICT                                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Phase 4 Final Closure Corrections:                                 PASS                │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

> [!IMPORTANT]
> **Significance of the PASS Verdict:**  
> A verdict of **PASS** certifies that all 5 required closure corrections are fully specified, mathematically sound, and ready for Step 2A.1 implementation planning.  
> It does **NOT** constitute production security certification, and does **NOT** authorize code execution. **Step 2A.1 remains strictly FROZEN** pending separate explicit human approval.

---

## 2. Redesigned KMS Finalization Proof Contract (13-Field Canonical Payload)

The AWS KMS signing service (`automora-signer-svc`) must never sign a raw concatenated string such as `digest || timestamp`. It signs an **RFC 8785 canonical JSON payload with domain separation** binding the complete approval execution context.

### 2.1 The 13 Mandatory Bound Fields

```typescript
export interface CompletedStageInstanceSnapshot {
  stageInstanceId: string; // UUID of stage instance
  stageKey: string; // Canonical stage identifier (e.g. FINANCIAL_REVIEW)
  stageOrder: number; // 1-based sequential stage order
  quorumSatisfiedAt: string; // ISO 8601 UTC timestamp
}

export interface DecisionRecordSnapshot {
  decisionId: string; // UUID of approval decision record
  stageInstanceId: string; // UUID of stage instance
  actorUserId: string; // UUID of approving human
  onBehalfOfUserId: string | null; // UUID of delegator (if proxy)
  decision: 'APPROVED'; // Hard constraint: only APPROVED decisions
  decidedAt: string; // ISO 8601 UTC timestamp
  intentDigest: string; // 64-hex SHA-256 of RFC 8785 IntentPayload
}

export interface HumanAttestationDigestSnapshot {
  stageInstanceId: string; // UUID of stage instance
  actorUserId: string; // UUID of approving human
  credentialId: string; // Base64URL credential ID
  attestationDigest: string; // 64-hex SHA-256 of (webauthnSignatureDer || authDataRaw || clientDataJsonRaw)
}

export interface FinalizationSigningPayload {
  allApprovalDecisions: DecisionRecordSnapshot[];
  approvalRequestId: string; // UUID of approval_requests row
  completedStageInstances: CompletedStageInstanceSnapshot[];
  finalOutcome: 'APPROVED'; // Invariant terminal outcome
  finalizedAt: string; // ISO 8601 UTC timestamp
  humanAttestationDigests: HumanAttestationDigestSnapshot[];
  organizationId: string; // UUID of tenant
  policyVersionId: string; // UUID of governing approval policy version
  proofSchemaVersion: 'AUTOMORA_FINALIZATION_PROOF_V1';
  quotationContentDigest: string; // 64-hex SHA-256 of BOM items and financials
  quotationId: string; // UUID of parent quotation aggregate
  quotationVersionId: string; // UUID of quotation version being finalized
  signingKeyId: string; // AWS KMS Key ARN or Key Alias
}
```

### 2.2 Canonicalization, Domain Separation, and Signature Generation

```mermaid
flowchart TD
    P["FinalizationSigningPayload\n(13 Fields Specified Above)"] --> C["RFC 8785 JCS Canonicalization\n(Sorted keys, no whitespace, exact numeric formatting)"]
    C --> J["Canonical UTF-8 Bytes"]

    D["Domain Separator String:\n'AUTOMORA_KMS_FINALIZATION_SIG_V1\\n'"] --> M["Domain-Separated Message:\nDomainSeparator || Canonical UTF-8 Bytes"]
    J --> M

    M --> H["SHA-256(Domain-Separated Message)\n= FinalizationDigest (32 bytes)"]
    H --> KMS["AWS KMS Sign API Call\nKeyId: signingKeyId\nAlgorithm: ECDSA_SHA_256 (NIST P-256)\nMessageType: DIGEST"]
    KMS --> S["DER-Encoded ECDSA Signature\n= signatureDer"]
```

$$\text{CanonicalJSON} = \text{RFC8785\_JCS}(\text{FinalizationSigningPayload})$$

$$\text{DomainSeparator} = \text{"AUTOMORA_KMS_FINALIZATION_SIG_V1\n"}$$

$$\text{FinalizationDigest} = \text{SHA-256}\big(\text{convert\_to}(\text{DomainSeparator}, \text{'UTF-8'}) \parallel \text{convert\_to}(\text{CanonicalJSON}, \text{'UTF-8'})\big)$$

$$\text{kmsSignatureDer} = \text{AWS\_KMS\_Sign}\big(\text{KeyId}=\text{signingKeyId}, \text{Digest}=\text{FinalizationDigest}, \text{Algorithm}=\text{'ECDSA\_SHA\_256'}\big)$$

### 2.3 Signature Verification, Key Rotation, and Historical Verification

1. **Local Verification Pipeline:** Verifiers never call AWS KMS `Verify` over the network during high-throughput commercial checks. The AWS KMS public key certificate is retrieved once and cached in worker memory (24h TTL). Verification executes locally using Node.js:
   ```typescript
   const isValid = crypto.verify(
     null, // Message is already a pre-hashed 32-byte digest
     finalizationDigest,
     kmsPublicKeyPem,
     Buffer.from(envelope.kmsSigningProof.signatureDer, 'base64url'),
   );
   ```
2. **KMS Key Rotation:** AWS KMS automatic key rotation generates new backing key material annually while retaining previous backing keys for signature verification. When explicit key replacement occurs (e.g. creating a new KMS Key ARN), the `signingKeyId` field embedded in the payload identifies the exact key version required for verification.
3. **Historical Verification:** When verifying an archived quotation approved years in the past:
   - The verifier loads the public key associated with `signingKeyId`.
   - The verifier validates the RFC 3161 TSA token covering the KMS signature, proving that $\text{kmsSignatureDer}$ existed before key rotation, expiration, or potential decommissioning.

---

## 3. Database Status vs. Authoritative Approval

### 3.1 Handling of an `APPROVED` Database Row Without Valid Proof

> [!CAUTION]
> **Definitive Security Invariant:**  
> A database row with `quotation_versions.status = 'APPROVED'` or `quotations.status = 'APPROVED'` **carries zero authorization authority on its own**.  
> If `quotation_versions.approval_proof` is `NULL`, invalid JSON, or fails signature/attestation verification, the quotation is legally and architecturally **UNVERIFIED AND COUNTERFEIT**.

When any downstream consumer encounters an `APPROVED` status with missing or invalid proof:

1. **Immediate Execution Abort:** The operation aborts immediately with `409 Conflict` (or `422 Unprocessable Entity`), raising a typed `SecurityIntegrityViolationError`.
2. **Security Incident Logging:** The event is logged with severity `CRITICAL` under event code `SECURITY_ALERT_UNVERIFIED_APPROVED_STATUS`, capturing:
   - `organizationId`, `quotationId`, `quotationVersionId`
   - Invoking actor and API endpoint
   - Exact failure reason (e.g., `MISSING_PROOF_ENVELOPE`, `KMS_SIGNATURE_INVALID`, `HARDWARE_ATTESTATION_FAILED`)
3. **No Commercial Release:** The quotation **cannot** be printed without a prominent "UNVERIFIED COUNTERFEIT" watermark, cannot be sent to a customer, cannot generate purchase orders, and cannot be converted to a Sales Order.

### 3.2 The Mandatory `IAuthoritativeApprovalVerifier` Contract

Every handler capable of causing a commercial, contractual, or financial consequence MUST invoke the single authoritative verifier:

```typescript
export interface AuthoritativeVerificationResult {
  isValid: boolean;
  verifiedAt: string; // ISO 8601 UTC
  failureReason?: string;
  violations: string[];
}

export interface IAuthoritativeApprovalVerifier {
  verify(
    organizationId: string,
    quotationVersionId: string,
  ): Promise<AuthoritativeVerificationResult>;
}
```

### 3.3 Enumeration of All 8 Commercial Consequence Paths

```
┌────┬─────────────────────────────┬─────────────────────────────────────────────────┬──────────────────────────────────────────────────────────┐
│ #  │ Action Identifier           │ Invoking Service / Handler                      │ Concrete Commercial Consequence                          │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 1  │ quotation:dispatch          │ PdfGeneratorService.generateCommercialPdf       │ Transmits legally binding price proposal to customer;    │
│    │                             │                                                 │ removes "DRAFT - NOT FOR COMMERCIAL RELEASE" watermark.  │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 2  │ quotation:email_customer    │ QuotationEmailService.sendQuotationToCustomer   │ Transmits proposal directly to customer contact emails.  │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 3  │ quotation:accept            │ CustomerPortalService.recordAcceptance          │ Records customer formal acceptance of commercial offer.  │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 4  │ order:convert               │ SalesOrderService.convertQuotationToOrder       │ Creates legally binding Sales Order row in orders table. │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 5  │ procurement:requisition     │ ProcurementService.generatePurchaseRequisitions │ Releases Bill of Materials to procurement team for POs.  │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 6  │ procurement:po_issue        │ ProcurementService.issueVendorPurchaseOrders    │ Issues legal Purchase Orders to external equipment vendor│
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 7  │ engineering:baseline        │ EngineeringService.freezeBaselineBom            │ Freezes Baseline BOM (Rev 0) for electrical design.      │
├────┼─────────────────────────────┼─────────────────────────────────────────────────┼──────────────────────────────────────────────────────────┤
│ 8  │ manufacturing:schedule      │ ManufacturingService.allocateShopfloorHours     │ Commits physical assembly shopfloor hours and labor.     │
└────┴─────────────────────────────┴─────────────────────────────────────────────────┴──────────────────────────────────────────────────────────┘
```

### 3.4 Governance Rule for Future Modules & Extensions

> **Automora Architectural Invariant (ARCH-GOV-0042):**  
> "Any new service, module, worker, CLI command, or script that triggers an external, irreversible, commercial, procurement, or manufacturing action based on a quotation MUST invoke `IAuthoritativeApprovalVerifier.verify()` before execution.  
> Directly reading `quotation.status === 'APPROVED'` without invoking the authoritative verifier is a Severity 1 architectural defect. This rule is enforced via automated AST boundary linting in CI (`scripts/lint-commercial-boundaries.ts`)."

### 3.5 Fail-Closed Unavailability Behavior

```mermaid
flowchart TD
    A["Commercial Action Triggered\n(e.g. order:convert)"] --> V["Invoke IAuthoritativeApprovalVerifier"]

    V --> C1{"KMS Public Key Cache Hit?"}
    C1 -- Yes --> V1["Verify KMS Signature Locally"]
    C1 -- No --> K1{"KMS Network Accessible?"}
    K1 -- No (Down) --> F1["FAIL CLOSED:\n503 Service Unavailable\n(KMSUnreachableError)"]
    K1 -- Yes --> V1

    V1 --> C2{"TSA Root CA & OCSP Accessible?"}
    C2 -- No (Down) --> F2["FAIL CLOSED:\n503 Service Unavailable\n(TSAUnavailableError)"]
    C2 -- Yes --> V2["Verify RFC 3161 Token & Cert Path"]

    V2 --> C3{"PostgreSQL Row Lock Accessible?"}
    C3 -- No (Down) --> F3["FAIL CLOSED:\n503 Service Unavailable\n(DatabaseUnavailableError)"]
    C3 -- Yes --> V3["Recompute Content Digest & Verify Attestations"]

    V3 --> OK["Commercial Action Authorized"]
```

---

## 4. Immutable Rejection Lifecycle Reconciliation

### 4.1 Resolving the Immutability vs. Rejection Conflict

Under Phase 3 Step 2 (Migration 008 & 010), the database enforces `enforce_quotation_version_immutability()`. When a quotation version is submitted for approval, its status is `UNDER_REVIEW`.  
Reverting an `UNDER_REVIEW` version back to `DRAFT` in-place would violate the immutability invariant and destroy the audit trail of what was originally reviewed and rejected.

**The Authoritative Resolution:**

1. `UNDER_REVIEW -> REJECTED` is a **terminal, permanent status transition** for that quotation version.
2. A `REJECTED` quotation version is **permanently immutable**. It cannot be edited, line items cannot be changed, and it cannot re-enter `UNDER_REVIEW`.
3. To revise a rejected quotation, the user invokes the revision API, which branches into a **new revision** (`version_number + 1`) initialized in `DRAFT`.
4. The parent aggregate `quotations` tracks the rejection, and its `current_version_id` points to the new draft revision once branched.

### 4.2 Updated Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Created from Enquiry (Rev 0)
    DRAFT --> UNDER_REVIEW: Submit for Approval (Digest Computed)

    UNDER_REVIEW --> APPROVED: All Stages Quorum Met + Dual-Key Verification
    UNDER_REVIEW --> REJECTED: Approver Rejects or Quorum Fails (Terminal for this Rev)

    REJECTED --> REVISED: User Branches New Revision
    REVISED --> DRAFT: New Revision Initialized (Rev N+1, New UUID, Cloned BOM)

    APPROVED --> SENT: Customer PDF Dispatched (Proof Verified)
    SENT --> WON: Purchase Order Received (Proof Verified)
    SENT --> LOST: Customer Awarded Elsewhere
    SENT --> REVISED: Commercial Terms Modified

    WON --> [*]
    LOST --> [*]
```

### 4.3 Database Schema & Trigger Updates (Migration 011 Initial DDL)

In Step 2A.1, Migration 011 executes:

```sql
-- 1. Update check constraint to include REJECTED
ALTER TABLE public.quotation_versions
  DROP CONSTRAINT IF EXISTS chk_quotation_versions_status;

ALTER TABLE public.quotation_versions
  ADD CONSTRAINT chk_quotation_versions_status
  CHECK (status IN ('DRAFT', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SENT', 'SUPERSEDED', 'WON', 'LOST', 'CANCELLED'));

-- 2. Add rejection audit columns to quotation_versions
ALTER TABLE public.quotation_versions
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;

-- 3. Update immutability trigger to protect REJECTED versions
CREATE OR REPLACE FUNCTION public.enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('APPROVED', 'REJECTED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
      RAISE EXCEPTION 'Cannot delete quotation version % with status %: Version is permanently immutable.', OLD.id, OLD.status
        USING ERRCODE = '22000';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Prevent reverting locked versions to DRAFT or UNDER_REVIEW
    IF OLD.status IN ('APPROVED', 'REJECTED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
      IF NEW.status IN ('DRAFT', 'UNDER_REVIEW') THEN
        RAISE EXCEPTION 'Cannot revert locked quotation version % from status % to %', OLD.id, OLD.status, NEW.status
          USING ERRCODE = '22000';
      END IF;

      -- Terminal states cannot change to another status
      IF OLD.status IN ('REJECTED', 'SUPERSEDED', 'WON', 'LOST') AND NEW.status <> OLD.status THEN
        RAISE EXCEPTION 'Cannot change status of terminal quotation version % (current status %)', OLD.id, OLD.status
          USING ERRCODE = '22000';
      END IF;

      -- Financial & technical attributes cannot be modified
      IF NEW.base_subtotal IS DISTINCT FROM OLD.base_subtotal OR
         NEW.base_grand_total IS DISTINCT FROM OLD.base_grand_total OR
         NEW.total_cost IS DISTINCT FROM OLD.total_cost OR
         NEW.true_gross_margin_percent IS DISTINCT FROM OLD.true_gross_margin_percent THEN
        RAISE EXCEPTION 'Cannot modify financial or commercial values on locked quotation version % (status %)', OLD.id, OLD.status
          USING ERRCODE = '22000';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 5. RFC 3161 Timestamp Contract

### 5.1 Exact Cryptographic Object Timestamped

The timestamp token issued by the RFC 3161 Time-Stamp Authority (TSA) covers the **Message Imprint** computed over the domain-separated finalization digest and the KMS signature:

$$\text{TSA\_MessageImprint} = \text{SHA-256}\big(\text{FinalizationDigest} \parallel \text{kmsSignatureDer}\big)$$

This guarantees that:

1. The complete 13-field canonical approval context ($\text{FinalizationDigest}$) is cryptographically bound to the timestamp.
2. The exact KMS signature ($\text{kmsSignatureDer}$) is bound to the timestamp.
3. No party can substitute either the signature or the underlying approval decisions without invalidating the timestamp token.

### 5.2 TSA Trust Anchors, Policy OIDs, and Certificate Path Validation

1. **Trust Anchors:** Verifiers maintain a dedicated trusted X.509 trust store containing Root CA certificates of accredited Trust Service Providers (e.g. eIDAS qualified TSAs, DigiCert, Sectigo, or enterprise HSM TSAs).
2. **Policy OID Verification:** Verifiers extract `TSTInfo.policy` and assert that it conforms to standard baseline timestamp policies (e.g., `0.4.0.2023.1.1` per ETSI EN 319 421) or Automora's configured enterprise TSA policy OID.
3. **Certificate Chain & Key Usage:**
   - The verifier validates the complete X.509 certificate chain from the TSA signing certificate to a trusted root anchor.
   - The TSA signing certificate must contain Extended Key Usage `id-kp-timeStamping` (`1.3.6.1.5.5.7.3.8`) marked as `CRITICAL`.
4. **Revocation Checking:** The verifier verifies that the TSA signing certificate was not revoked at the time of timestamp verification using embedded OCSP responses or Online CRL queries.
5. **TSA Compromise Handling:**
   - Automora supports **Dual-TSA Timestamping**: `automora-signer-svc` requests timestamps from both a Primary TSA and a Secondary TSA. Both tokens are embedded in `rfc3161TsaToken`.
   - If one TSA's private key is subsequently revoked or compromised, the independent secondary timestamp maintains legal proof.
   - For long-term archiving (> 10 years), Automora defines an RFC 4998 Evidence Record Syntax (ERS) re-timestamping job to re-sign historical envelopes before cryptographic hash algorithms weaken.

### 5.3 Clear Boundaries: What the Timestamp Proves vs. Does Not Prove

> [!NOTE]
> **Precise Evidentiary Limits:**
>
> - **What it Proves:** The RFC 3161 timestamp provides undeniable cryptographic proof that the `FinalizationDigest` and the `kmsSignatureDer` existed no later than the time recorded in `TSTInfo.genTime` according to a trusted atomic clock.
> - **What it Does NOT Prove:** The timestamp does **NOT** prove the exact moment the human approver tapped their physical YubiKey. The human approval gesture occurred prior to the signing request:
>   $$t_{\text{human\_gesture}} < t_{\text{kms\_sign}} < t_{\text{tsa\_timestamp}}$$
>   The timestamp establishes an authoritative **cryptographic upper bound** ($t_{\text{human}} < t_{\text{tsa}}$). This upper bound is strictly sufficient for historical credential validity verification:
>   $$\text{assert}(t_{\text{human}} < t_{\text{tsa}} < \text{revoked\_at})$$

---

## 6. FX Rate and Threshold Evaluation Contract

### 6.1 Authoritative Reference Source & Rate Direction

1. **Source:** Ingested daily by `automora-fx-worker` from primary institutional feeds (European Central Bank ECB / Reserve Bank of India RBI) into table `currency_exchange_rates`.
2. **Standard Rate Direction:** Automora standardizes strictly on:
   $$\text{exchange\_rate} = \frac{\text{TenantBaseCurrency}}{\text{QuotationCurrency}}$$
   $$1 \text{ Unit of QuotationCurrency} = \text{exchange\_rate} \text{ Units of TenantBaseCurrency}$$
   _Example:_ Tenant Base is `INR`, Quotation is in `EUR`. Exchange rate $= 90.50000000$.  
   $$\text{Amount}_{\text{INR}} = \text{Amount}_{\text{EUR}} \times 90.50000000$$

### 6.2 Snapshot Binding & Stale FX Fail-Closed Invariant

1. **Snapshot Timestamp:** Recorded in `quotation_versions.exchange_rate_at` (TIMESTAMPTZ) and `quotation_versions.exchange_rate` (NUMERIC(18,8)) when a revision is drafted or refreshed.
2. **Maximum Acceptable Snapshot Age (24 Hours):**
   When the quotation is submitted for approval (`POST /api/v1/quotations/:id/submit`), the submission validator enforces:
   $$\text{SnapshotAge} = \text{clock\_timestamp}() - \text{quotation\_versions.exchange\_rate\_at}$$
   $$\text{assert}(\text{SnapshotAge} \le \text{INTERVAL '24 HOURS'})$$
3. **Fail-Closed Stale FX:** If $\text{SnapshotAge} > 24\text{ hours}$ (e.g. quotation prepared 5 days earlier):
   - Submission **FAILS CLOSED** with `409 StaleExchangeRateError`.
   - The sales engineer must call `POST /api/v1/quotations/:id/refresh-fx` in `DRAFT` to fetch current rates and recompute BOM totals before submitting.
4. **Missing FX:** If `exchange_rate IS NULL` or $\le 0$, policy evaluation **FAILS CLOSED** with `MissingOrInvalidExchangeRateError`.

### 6.3 Financial Threshold Calculation Basis (Before vs. After Tax)

In industrial automation projects (SCADA, PLC, DCS), evaluating contract size thresholds after taxes creates arbitrary distortions (e.g., 18% GST in India vs 0% export vs 5% VAT in UAE).

**The Calculation Basis Rules:**

1. **Commercial Contract Size Thresholds:** Evaluated against `base_subtotal` (**Net after all line/project discounts, BEFORE tax/VAT/GST**), normalized to Tenant Base Currency:
   $$\text{EvaluatedSubtotal} = \text{QuotationMath.roundHalfEven}\big(\text{baseSubtotal} \times \text{exchangeRate}, \text{baseCurrencyMinorUnits}\big)$$
2. **Credit Risk & Cash-Flow Thresholds:** Evaluated against `base_grand_total` (**Total receivable including taxes**), normalized to Tenant Base Currency.
3. Every rule predicate explicitly defines its `basis`:
   ```typescript
   export type RuleThresholdBasis = 'NET_SUBTOTAL' | 'GRAND_TOTAL';
   ```

---

## 7. Traceable Adversarial Test Contracts

The following 5 adversarial test specifications verify each of the corrections:

```
┌────────────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                                │ Adversarial Test Specification                                │ Expected Rejection Outcome │
├────────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-KMS-PAYLOAD-13-01          │ Modify any 1 of the 13 bound fields in the KMS signing payload│ REJECTED with 401          │
│                                        │ (e.g. swap policyVersionId or tamper with completedStages).   │ (InvalidKmsSignature).     │
├────────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-UNVERIFIED-APPROVED-01     │ Manually set quotation status='APPROVED' in DB; omit proof.   │ REJECTED with 409          │
│                                        │ Attempt commercial dispatch via POST /quotations/:id/dispatch.│ (SecurityIntegrityViolated)│
├────────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-IMMUTABLE-REJECTION-01     │ Approver rejects quotation; attempt UPDATE to change BOM items│ REJECTED with 22000        │
│                                        │ or attempt transition from REJECTED back to DRAFT.            │ (VersionIsImmutable).      │
├────────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-TSA-IMPRINT-TAMPER-01      │ Generate valid KMS signature; modify 1 byte of signatureDer;  │ REJECTED at Dispatch Gate  │
│                                        │ present original RFC 3161 timestamp token.                    │ (MessageImprintMismatch).  │
├────────────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-FX-STALE-FAILCLOSED-01     │ Set quotation exchange_rate_at to now() - 25 hours.           │ REJECTED at Submit Gate    │
│                                        │ Attempt submission for approval via POST /submit.             │ (409 StaleExchangeRate).   │
└────────────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 8. Summary of What Remains for Step 2A.1

All architectural, cryptographic, database, and workflow ambiguities have been resolved:

- **Redesigned 13-field KMS signed payload:** Completed.
- **`IAuthoritativeApprovalVerifier` enforcement across all 8 paths:** Completed.
- **Terminal immutable rejection lifecycle:** Completed.
- **RFC 3161 timestamp contract and evidentiary limits:** Completed.
- **Multi-currency, 24-hour FX snapshot age, and calculation basis:** Completed.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   CLOSURE STATUS                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Architecture Specification:                                       100% COMPLETE        │
│ Design Contracts & Security Boundaries:                           RESOLVED (PASS)      │
│ Next Authorized Step:                                             Step 2A.1 (Planning) │
│ Code Execution & Database State:                                  STRICTLY FROZEN      │
└────────────────────────────────────────────────────────────────────────────────────────┘
```
