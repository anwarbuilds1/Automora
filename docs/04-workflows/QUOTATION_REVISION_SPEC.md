# Quotation Revision & Immutability Specification: Automora (Phase 3)

## 1. Context & Business Rationale

In industrial automation and engineered-system bidding:

- Quotations represent legally binding commercial offers with high financial liabilities.
- Projects undergo multiple rounds of negotiation, scope trimming, and technical clarifications before purchase order award.
- Permitting in-place mutations of issued quotations causes catastrophic commercial failures:
  - Field salespeople quietly lowering margins after management approval.
  - Discrepancies between what the customer received via PDF and what resides in the database.
  - Inability to reconstruct the exact cost and scope baseline when a dispute arises during project execution.

Automora enforces **Absolute Revision Immutability** and deterministic **Revision Branching**.

---

## 2. Version Lifecycle & State Invariants

Each quotation contains an ordered sequence of immutable revisions (`Rev 0`, `Rev 1`, `Rev 2`, $\dots$):

```mermaid
sequenceDiagram
    autonumber
    actor Sales as Sales / Estimation Engineer
    participant Engine as Quotation Engine (Phase 3)
    participant Snap as Quotation Snapshot Storage
    participant Appr as Approval Module (Phase 4)
    actor Approver as Commercial Approver
    actor Client as Customer

    Sales->>Engine: Initialize Quotation (from Enquiry or Blank)
    Engine->>Snap: Create Rev 0 (Status: DRAFT)
    Sales->>Engine: Build BOM, configure margins, finalize scope
    Sales->>Engine: Submit Rev 0 for Approval
    Engine->>Snap: Lock Rev 0 (Status: UNDER_REVIEW)
    Engine->>Appr: Submit Quotation Snapshot (IQuotationApprovalContract)
    Appr->>Approver: Route to Approval Tiers
    Approver->>Appr: Sign Off Approval Decision
    Appr->>Engine: Return Signed ApprovalProof (HMAC-SHA256)
    Engine->>Snap: Verify Proof & Transition to APPROVED
    Sales->>Engine: Dispatch Rev 0 PDF to Client
    Engine->>Snap: Mark Rev 0 as SENT (PERMANENTLY IMMUTABLE)

    Note over Client,Sales: Customer requests 5% price reduction & scope adjustment

    Sales->>Engine: Request "Branch New Revision" on Quote
    Engine->>Snap: Acquire SELECT FOR UPDATE on parent Quotation
    Engine->>Snap: Deep-Clone Rev 0 items & scope into Rev 1 (Status: DRAFT, rev_number: 1)
    Engine->>Snap: Mark Rev 0 as SUPERSEDED
    Sales->>Engine: Remove items, adjust discount (changeReason: "Customer budget negotiation")
    Sales->>Engine: Submit Rev 1 for Approval (Fresh Approval Evaluation)
```

### 2.1 State Definitions

- **`DRAFT`:** Working revision. All additions, deletions, unit price overrides, and scope adjustments are permitted.
- **`UNDER_REVIEW`:** Locked. Active evaluation by designated approval managers in the Approvals module. Zero item or price mutations permitted.
- **`APPROVED`:** Passed all required approval gates. Bound to a verified `ApprovalProof`. Ready for customer PDF generation.
- **`SENT`:** Dispatched to customer. **Permanently immutable**. Never allows mutation, deletion, or recall to draft.
- **`SUPERSEDED`:** Historical record preserved for auditing. Replaced by a newer revision (`Rev + 1`).
- **`WON`:** Terminal success state. Customer purchase order received and reconciled against this specific revision.
- **`LOST`:** Terminal archive state. Customer awarded project elsewhere or cancelled tender. Requires non-empty `lostReason`.

---

## 3. Revision Triggers (When a New Version is Mandatory)

An issued quotation version **must never be edited in place**. A new revision (`rev_number = previous + 1`) is required under any of the following triggers:

1. **Commercial Price Adjustment:** Any change to list price, discount %, freight, or target margin.
2. **BOM Scope Modifications:** Adding, deleting, or altering components, enclosures, software licenses, or labor hours.
3. **Technical Specification Updates:** Customer issues an updated RFQ specification (e.g. changing power supply from 230V AC to 24V DC, or shifting PLC platform from Siemens to Rockwell).
4. **Supplier Cost Expiration:** A supplier Special Price Agreement (SPA) expires before customer contract award, forcing updated component costs.
5. **Commercial Terms Revision:** Changes to payment milestones, IncoTerms, or warranty duration.
6. **Quote Validity Expiration:** Quotation expires (standard 30/60 days validity) and customer requests price re-validation.

---

## 4. Deep-Cloning Engine & Concurrency Locking

When branching from `Rev N` to `Rev N+1`:

```mermaid
flowchart TD
    OLD["Source Revision: Rev N (Status: SENT)"] --> LOCK["1. SELECT id FROM quotations WHERE id = $1 FOR UPDATE"]

    subgraph DeepCloning["Atomic Transaction Boundary"]
        LOCK --> CHK_VER["2. Resolve next_version = MAX(version_number) + 1"]
        CHK_VER --> CL_VER["3. Create QuotationVersion row<br/>versionNumber = next_version<br/>status = 'DRAFT'<br/>previousVersionId = Rev N.id<br/>changeReason = validated string"]
        CL_VER --> CL_ITEMS["4. Deep-Clone All Line Items<br/>Generate new UUIDs<br/>quotationVersionId = Rev N+1.id<br/>Preserve sortOrder, quantities, costs, prices, taxCodes"]
        CL_ITEMS --> CL_SCOPE["5. Clone Technical Scope Snapshot"]
        CL_ITEMS --> CL_TERMS["6. Clone Commercial Terms Snapshot"]
        CL_ITEMS --> RST_APPR["7. Reset Approval State<br/>approvalProof = null<br/>approvalProofDigest = null"]
        RST_APPR --> MARK_OLD["8. Mark Rev N as SUPERSEDED"]
    end

    MARK_OLD --> NEW["New Active Revision: Rev N+1 (Status: DRAFT)"]
```

### 4.1 Concurrency & Race-Condition Prevention

1. **Pessimistic Row-Level Lock:** The revision branching transaction initiates with:
   ```sql
   SELECT id, current_version_number FROM quotations WHERE id = $1 FOR UPDATE;
   ```
   If two estimation engineers simultaneously attempt to branch `Rev 0`, the second transaction blocks until the first completes. The second transaction then observes `current_version_number = 1` and cleanly provisions `Rev 2` (or aborts if conflict policy dictates).
2. **Database Unique Constraint:**
   ```sql
   CONSTRAINT uq_quotation_version_number UNIQUE (quotation_id, version_number);
   ```
   Guarantees at the database kernel level that duplicate version numbers can never be committed.

### 4.2 Invariant Rules during Branching:

1. **Identifier Continuity:** The permanent `quotationNumber` (e.g. `AZ-Q-2026-0042`) is preserved across all revisions.
2. **Item Independence:** Cloned line items receive brand-new UUID primary keys. Modifying an item in `Rev 1` has zero retroactive impact on `Rev 0`.
3. **Approval Decoupling:** Approvals never carry forward. Even if `Rev 0` was approved by the Managing Director, `Rev 1` must undergo fresh policy evaluation because commercial pricing or technical liabilities have changed.
4. **Mandatory Change Reason:** The API rejects any revision creation request that lacks a structured, non-empty `changeReason` (minimum 10 characters).

---

## 5. Automated Revision Diff Engine

Automora calculates a real-time, deterministic visual diff comparing any two revisions (`Rev A` vs `Rev B`):

### 5.1 Item-Level Delta Analysis

- **Added Items:** Present in `Rev B` but absent in `Rev A`.
- **Removed Items:** Present in `Rev A` but absent in `Rev B`.
- **Modified Items:** Present in both with detected differences in quantity, unit cost, unit selling price, discount, or tax code.

### 5.2 Financial Variance Summary

$$\Delta \text{ Total Cost} = C_{\text{total}, B} - C_{\text{total}, A}$$
$$\Delta \text{ Base Selling Price} = S_{\text{net}, B} - S_{\text{net}, A}$$
$$\Delta \text{ Gross Profit} = P_{\text{true}, B} - P_{\text{true}, A}$$
$$\Delta \text{ Margin Points} = GM_{\text{true}, B} - GM_{\text{true}, A}$$

---

## 6. Cryptographic Approval Binding & Tamper Protection

### 6.1 The "SHA-256 Alone is Tamper-Proof" Fallacy & Realistic Threat Model

A standalone unkeyed SHA-256 hash is an integrity check against accidental corruption, **not** an adversarial tamper-proof control. If a rogue administrator or attacker with SQL access modifies line items in the database, they could easily recompute `SHA-256(canonical_json)` and overwrite the hash column.

Automora implements a multi-layered defense model:

1. **Server-Keyed HMAC-SHA256 Signing:** Approval proofs are signed using a protected server key held exclusively by the Approvals module.
2. **PostgreSQL Kernel Immutability Triggers:** Database-level trigger blocks modifications to locked quotation records.
3. **Audit Defense-in-Depth:** Acknowledges that while cryptographic signatures protect against unauthorized application-level or API-level tampering, defense against raw database superuser attacks requires kernel-level trigger enforcement and immutable append-only audit logging.

### 6.2 Approval Proof Contract (`ApprovalProof`)

Upon approval completion, the Approvals module (`@/modules/approvals`) generates an immutable signed proof:

```typescript
export interface ApprovalProof {
  proofId: string;
  organizationId: string;
  quotationId: string;
  versionId: string;
  versionNumber: number;
  contentDigest: string; // SHA-256 over deterministic canonical JSON of line items & financials
  approvalPolicyVersion: string;
  requiredStages: string[];
  approvers: Array<{
    membershipId: string;
    role: string;
    stage: string;
    action: 'APPROVED';
    approvedAt: string;
  }>;
  submittedAt: string;
  finalApprovedAt: string;
  finalOutcome: 'APPROVED';
  keyId: string; // Key ID for signing key rotation
  signature: string; // HMAC-SHA256(canonicalPayload, approvalPrivateKey)
}
```

### 6.3 Security Mitigations Against Attacks

1. **Replay Attack Against Another Version:**
   - _Mitigation:_ The `ApprovalProof` explicitly binds `versionId`, `quotationId`, and `contentDigest`. Attempting to copy an approval proof from `Rev 0` to `Rev 1` will fail verification because `versionId` and `contentDigest` will not match.
2. **Replaying Outdated Approvals After Revision:**
   - _Mitigation:_ Branching into `Rev N+1` resets `approvalProof = null` and initializes in `DRAFT`.
3. **Revoked or Invalidated Approvals:**
   - _Mitigation:_ If an approver recalls signoff before dispatch, the Approvals module sets `revokedAt` on the proof. Quotations verifies `isRevoked === false` before dispatch.
4. **Key Compromise and Rotation:**
   - _Mitigation:_ The proof header includes a `keyId` (`kid`). The Approvals module supports multiple active verification keys during rotation. If a signing key is compromised, that `keyId` is blacklisted.
5. **Key Custody Separation:**
   - _Mitigation:_ The Approvals module (`@/modules/approvals`) exclusively holds the private signing key. The Quotations module (`@/modules/quotations`) cannot mint approval proofs; it only verifies them.

### 6.4 PostgreSQL Kernel Immutability Trigger

```sql
CREATE OR REPLACE FUNCTION enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
        RAISE EXCEPTION 'Quotation version % is locked in % status and cannot be modified or deleted.', OLD.id, OLD.status;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_quotation_versions_immutable
    BEFORE UPDATE OR DELETE ON quotation_versions
    FOR EACH ROW
    EXECUTE FUNCTION enforce_quotation_version_immutability();

CREATE TRIGGER trg_quotation_line_items_immutable
    BEFORE UPDATE OR DELETE ON quotation_line_items
    FOR EACH ROW
    WHEN (OLD.quotation_version_id IN (
        SELECT id FROM quotation_versions
        WHERE status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST')
    ))
    EXECUTE FUNCTION enforce_quotation_version_immutability();
```
