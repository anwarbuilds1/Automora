# Quotation Security & Access Control Model: Automora (Phase 3)

## 1. Security Context & Threat Model

In industrial automation:

- **Cost & Margin Confidentiality:** A company's net supplier purchase costs (OEM buyout discounts) and gross margins are sensitive proprietary commercial secrets. If leaked to a customer or competitor, pricing power is destroyed.
- **Unauthorized Discounting:** Field sales personnel under pressure to hit sales volume targets may attempt to reduce margins below viable project delivery costs.
- **Post-Approval Manipulation:** Modifying quotation line items or payment terms after management signoff.
- **Cross-Tenant Data Leakage:** Competitors operating on the same multi-tenant SaaS platform must never be able to discover each other's BOMs, pricing strategies, or customer proposals.

Automora enforces a three-tier defense model:

1. **Kernel Multi-Tenancy:** PostgreSQL `FORCE ROW LEVEL SECURITY` on all quotation and catalogue tables.
2. **Fine-Grained RBAC & Workflow Guards:** Role-based capabilities governing lifecycle operations.
3. **Field-Level Cost & Margin Masking (Projection Guard):** Dynamic redaction of internal component costs and profit percentages based on caller privileges, enforced at both the database query and API serialization layers.

---

## 2. Decoupled Role-Based Permissions Matrix

To prevent architectural overlap between **Phase 3 (Quotations)** and **Phase 4 (Approvals)**, responsibilities and permissions are strictly decoupled:

```mermaid
flowchart TD
    subgraph Roles["Automora Industrial Roles"]
        SE["SALES_ENGINEER"]
        EE["ESTIMATION_ENGINEER"]
        SM["SALES_MANAGER"]
        MD["MANAGING_DIRECTOR"]
        FC["FINANCE_CONTROLLER"]
        RO["READ_ONLY_AUDITOR"]
    end

    subgraph QuotationModuleCaps["@/modules/quotations Capabilities (Phase 3)"]
        RC["quotation:read_commercial\n(Selling Prices, Scope, Terms)"]
        RCM["quotation:read_cost_margin\n(Internal Costs, SPAs, Margins)"]
        CR["quotation:create\n(Initialize from Enquiry / Blank)"]
        UPD["quotation:update_draft\n(Edit Items, Quantities, Terms)"]
        REV["quotation:create_revision\n(Branch Rev N+1)"]
        SUB["quotation:submit_approval\n(Submit to Approvals Module)"]
        DIS["quotation:dispatch\n(Release PDF to Customer)"]
        CAN["quotation:cancel\n(Abandon Draft Quote)"]
    end

    subgraph ApprovalModuleCaps["@/modules/approvals Capabilities (Phase 4)"]
        AE["approval:evaluate\n(Evaluate Margin & Value Rules)"]
        AT1["approval:sign_off_tier1\n(Sales Manager Floor Signoff)"]
        AT2["approval:sign_off_tier2\n(Executive Margin Floor Signoff)"]
        AF["approval:sign_off_finance\n(Credit & Payment Signoff)"]
    end

    SE --> RC & CR & UPD & REV & SUB & DIS & CAN
    EE --> RC & RCM & CR & UPD & REV & SUB & CAN
    SM --> RC & RCM & CR & UPD & REV & SUB & DIS & CAN & AT1
    MD --> RC & RCM & CR & UPD & REV & SUB & DIS & CAN & AT1 & AT2 & AF
    FC --> RC & RCM & AF
    RO --> RC
```

### Detailed Responsibility & Permission Matrix

| Capability / Action              |     `SALES_ENG`      |    `ESTIMATION`    |    `SALES_MGR`     |   `MANAGING_DIR`   |     `FINANCE`      |     `AUDITOR`      | Module Ownership & Scope                                            |
| :------------------------------- | :------------------: | :----------------: | :----------------: | :----------------: | :----------------: | :----------------: | :------------------------------------------------------------------ |
| **`quotation:read_commercial`**  |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | View quotation headers, client selling prices, scope, and terms     |
| **`quotation:read_cost_margin`** |    :x: (Masked)*     | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: |    :x: (Masked)    | View internal supplier buyout costs, labor rates, and gross margins |
| **`quotation:create`**           |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Create a quotation container and Rev 0                              |
| **`quotation:update_draft`**     |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Add/modify items, quantities, and terms in `DRAFT` status           |
| **`quotation:create_revision`**  |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Branch a new revision (`Rev N+1`) with mandatory change reason      |
| **`quotation:submit_approval`**  |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Transition revision from `DRAFT` to `UNDER_REVIEW`                  |
| **`quotation:dispatch`**         | :white_check_mark:** |        :x:         | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Generate and release unwatermarked PDF to customer                  |
| **`quotation:cancel`**           |  :white_check_mark:  | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Mark a draft quotation as CANCELLED                                 |
| **`approval:sign_off_tier1`**    |         :x:          |        :x:         | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         | Owned by Phase 4: Sign off Tier 1 commercial approvals              |
| **`approval:sign_off_tier2`**    |         :x:          |        :x:         |        :x:         | :white_check_mark: |        :x:         |        :x:         | Owned by Phase 4: Sign off Executive margin floor approvals         |
| **`approval:sign_off_finance`**  |         :x:          |        :x:         |        :x:         | :white_check_mark: | :white_check_mark: |        :x:         | Owned by Phase 4: Sign off payment and credit terms                 |

_\*Note on Sales Engineers: In some organizations, senior sales engineers have cost visibility. This is handled via tenant custom roles, but the default security profile masks internal costs from general field sales._  
_\*\*Note on Dispatch: A Sales Engineer can only dispatch after all required approvals are in `APPROVED` status._

---

## 3. Defense-in-Depth Field-Level Cost & Margin Masking

Relying solely on controller-level DTO transformations is vulnerable to internal data leaks if new endpoints or internal background workers serialize raw entities. Automora enforces field-level masking at **both** the repository query level and DTO presentation level:

```mermaid
flowchart TD
    REQ["API Request: GET /api/v1/quotations/:id/versions/:ver"] --> CHK{"Does caller have 'quotation:read_cost_margin'?"}

    CHK -- "YES (Management, Estimation, Finance)" --> PRIV_QUERY["Repository.findPrivilegedView(versionId)<br/>SELECT * FROM quotation_line_items"]
    CHK -- "NO (Field Sales, Read-Only Auditor)" --> COMM_QUERY["Repository.findCommercialView(versionId)<br/>SELECT id, part_number, description, qty, uom,<br/>selling_price, line_total, tax_code, line_tax<br/>(cost, supplier_id, margins omitted from SQL projection)"]

    PRIV_QUERY --> PRIV_DTO["Serialize DetailedEstimationDTO<br/>(Includes costs, margins, and SPAs)"]
    COMM_QUERY --> COMM_DTO["Serialize CommercialQuotationDTO<br/>(Costs and margins completely absent)"]

    PRIV_DTO --> RESP["HTTP 200 OK Response"]
    COMM_DTO --> RESP
```

### 3.1 Document Template Separation

- **Customer Proposals (`TECHNICAL`, `COMMERCIAL`):** Rendered from the commercial projection. Internal buyout costs and margins are physically absent from the rendering template context.
- **Internal Estimation Cost Sheet (`COST_SHEET`):** Generates full cost breakdown and supplier SPAs. Generating or downloading this document strictly requires `quotation:read_cost_margin`.

---

## 4. Approval Proof Integrity & Cryptographic Model

### 4.1 Boundary Contract with Approvals Module (`@/modules/approvals`)

```typescript
export interface IQuotationApprovalContract {
  organizationId: string;
  quotationId: string;
  versionId: string;
  versionNumber: number;
  quotationNumber: string;
  currency: string;
  baseSubtotal: string;
  baseGrandTotal: string;
  trueGrossProfit: string;
  trueGrossMarginPercent: string;
  paymentTerms: string;
  validityDays: number;
  contentDigest: string; // SHA-256 over canonical JSON of BOM items & financials
}
```

### 4.2 Signed Approval Proof Verification

When all required approval tiers in Phase 4 sign off, the Approvals module returns an immutable `ApprovalProof`. The Quotations module verifies this proof before transitioning to `APPROVED`:

```typescript
export interface ApprovalProof {
  proofId: string;
  organizationId: string;
  quotationId: string;
  versionId: string;
  versionNumber: number;
  contentDigest: string;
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
  keyId: string;
  signature: string; // HMAC-SHA256(canonicalPayload, approvalPrivateKey)
}
```

### 4.3 Key Custody & Attack Defenses

1. **Key Custody:** The Approvals module (`@/modules/approvals`) holds the private signing key in secure configuration. The Quotations module (`@/modules/quotations`) verifies the signature using the configured public key / shared verification key via the Approvals module contract.
2. **Replay Protection:** The proof payload binds `organizationId`, `quotationId`, `versionId`, and `contentDigest`. An approval proof from `Rev 0` cannot be replayed on `Rev 1` or on a different quote.
3. **Key Rotation:** Proofs embed `keyId` (`kid`). The verification service accepts signatures signed by any currently valid active key in the key registry.
4. **Revocation:** In case of emergency recall before customer dispatch, the Approvals module registers proof revocation. The dispatch validator asserts `proof.isRevoked === false`.
5. **Realistic Security Posture:** HMAC and digital signatures protect against unauthorized application-level or API manipulation. Defense against raw database superusers with direct write access requires PostgreSQL kernel immutability triggers and append-only audit logging.
