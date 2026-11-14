# Approval Matrix Engine: Domain Model & Architecture Design

**Document ID:** `docs/04-domain/APPROVAL_DOMAIN_DESIGN.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED DESIGN SPECIFICATION  
**Author:** AI Coding Agent (Automora Software Architecture)  
**Target Module:** `@/modules/approvals`  
**Related Documents:**

- [`APPROVAL_POLICY_ENGINE.md`](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/APPROVAL_POLICY_ENGINE.md)
- [`APPROVAL_WORKFLOW_SPEC.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_WORKFLOW_SPEC.md)
- [`APPROVAL_SECURITY_MODEL.md`](file:///home/anwar/Workspace/personal/automora/docs/08-security/APPROVAL_SECURITY_MODEL.md)
- [`APPROVAL_DATABASE_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/05-database/APPROVAL_DATABASE_DESIGN.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary & Purpose

The **Approval Matrix Engine** provides Automora with enterprise-grade commercial governance designed specifically for industrial automation system integrators, process instrumentation suppliers, panel builders, and equipment distributors.

Operating as an autonomous bounded context `@/modules/approvals` within Automora's Modular Monolith, it enables organizations to:

1. Define deterministic, version-controlled approval policies.
2. Evaluate quotation commercial parameters, technical scope, and BOM hierarchies.
3. Orchestrate sequential and parallel multi-stage approvals.
4. Enforce strict segregation of duties (submitters cannot approve their own quotations).
5. Record immutable, append-only decision logs.
6. Generate KMS-backed asymmetric cryptographic approval proofs (ECDSA P-256).

---

## 2. Bounded Context Boundaries & Separation of Concerns

```
+───────────────────────────────────+───────────────────────────────────+
| @/modules/approvals               | @/modules/quotations              |
+───────────────────────────────────+───────────────────────────────────+
| OWNS:                             | OWNS:                             |
| - Approval policies & versions    | - Quotation aggregate & versions  |
| - Rules, predicates & templates   | - Quotation line items (BOM tree) |
| - Approval requests & stages      | - Financial calculation engine    |
| - Assignee resolution & quorums   | - Revision branching (rev + 1)    |
| - Decision records (append-only)  | - Dispatch & customer transitions |
| - KMS proof signing & verification| - Quotation activity logs         |
|                                   |                                   |
| DOES NOT MUTATE:                  | DOES NOT EVALUATE:                |
| - Does not update quotation rows  | - Does not determine approvers    |
| - Does not calculate BOM margins  | - Does not compute quorums        |
+───────────────────────────────────+───────────────────────────────────+
```

Inter-module communication occurs strictly across public boundaries via TypeScript interfaces:

- `IQuotationModule.getQuotationSnapshot(tenantId, quoteId, versionNum): Promise<QuotationEvaluationSnapshot>`
- `IApprovalModule.evaluateAndSubmit(tenantId, actorId, request): Promise<ApprovalRequestDto>`
- `IApprovalModule.verifyApprovalProof(tenantId, quoteVersionId, proof): Promise<ProofVerificationResult>`

---

## 3. Domain Entity Aggregate Models

```mermaid
classDiagram
    class ApprovalPolicy {
        +UUID id
        +UUID organizationId
        +String name
        +String description
        +Boolean isDefault
        +PolicyStatus status
        +Integer currentVersionNumber
        +createDraftVersion()
        +archive()
    }

    class ApprovalPolicyVersion {
        +UUID id
        +UUID organizationId
        +UUID policyId
        +Integer versionNumber
        +PolicyVersionStatus status
        +MatchStrategy matchStrategy
        +Boolean isActive
        +DateTime activatedAt
        +DateTime deactivatedAt
        +addRule()
        +activate()
    }

    class ApprovalRule {
        +UUID id
        +UUID organizationId
        +UUID policyVersionId
        +Integer priorityOrder
        +String name
        +RulePredicate[] predicates
        +MatchMode matchMode
        +addStageTemplate()
    }

    class ApprovalStageTemplate {
        +UUID id
        +UUID organizationId
        +UUID ruleId
        +String canonicalStageKey
        +Integer stageOrder
        +String name
        +ExecutionMode executionMode
        +QuorumRule quorumRule
        +Integer quorumThreshold
        +ApproverTarget approverTarget
        +Integer slaHours
    }

    class ApprovalRequest {
        +UUID id
        +UUID organizationId
        +UUID quotationId
        +UUID quotationVersionId
        +Integer versionNumber
        +UUID policyVersionId
        +String contentDigest
        +ApprovalRequestStatus status
        +UUID submittedBy
        +DateTime submittedAt
        +DateTime completedAt
        +recordDecision()
        +cancel()
        +finalize()
    }

    class ApprovalStageInstance {
        +UUID id
        +UUID organizationId
        +UUID approvalRequestId
        +Integer stageOrder
        +String canonicalStageKey
        +String name
        +StageStatus status
        +DateTime startedAt
        +DateTime completedAt
        +DateTime slaDeadline
        +evaluateQuorum()
    }

    class ApprovalDecisionRecord {
        +UUID id
        +UUID organizationId
        +UUID stageInstanceId
        +UUID actorUserId
        +UUID onBehalfOfUserId
        +DecisionOutcome outcome
        +String comments
        +DateTime recordedAt
    }

    ApprovalPolicy "1" *-- "many" ApprovalPolicyVersion
    ApprovalPolicyVersion "1" *-- "many" ApprovalRule
    ApprovalRule "1" *-- "many" ApprovalStageTemplate
    ApprovalRequest "1" *-- "many" ApprovalStageInstance
    ApprovalStageInstance "1" *-- "many" ApprovalDecisionRecord
```

---

## 4. HIGH-01: Canonical Content Digest Specification

### 4.1 RFC 8785 JSON Canonicalization Scheme (JCS)

To prevent proof replay, tampering, or ambiguity between floating-point representations, the content digest is calculated strictly over the RFC 8785 canonical JSON serialization of the quotation version:

- **Schema Identifier:** `automora.quotation.digest.v1`
- **Hash Function:** SHA-256 (`hex` encoded string, 64 characters)
- **Key Sorting:** Deterministic lexicographical Unicode sort at all JSON levels
- **Text Normalization:** Unicode Normalization Form C (NFC)
- **Array Sorting:** Line items sorted deterministically by `parentItemId NULLS FIRST, sortOrder ASC, id ASC`

### 4.2 Exact Mathematical Precision & Derivation

All numeric values are derived from the repository's financial calculation contract (`QuotationMath` scale 8, Banker's Rounding Half-Even):

- **Monetary Totals & Unit Prices:** Serialized as strings with **exactly 4 decimal places** (`"150000.0000"`).
- **Quantities:** Serialized as strings with **exactly 3 decimal places** (`"10.000"`).
- **Exchange Rates:** Serialized as strings with **exactly 6 decimal places** (`"1.000000"`).
- **Percentages & Gross Margins:** Serialized as strings with **exactly 2 decimal places** (`"25.00"`), or `null` if undefined (zero revenue).

### 4.3 Field-by-Field Inclusion/Exclusion Matrix

```
┌──────────────────────────────────────┬─────────────────────────┬──────────┬──────────────────────────────────────────┐
│ Field Path                           │ Type & Representation   │ Included │ Rationale / Justification                │
├──────────────────────────────────────┼─────────────────────────┼──────────┼──────────────────────────────────────────┤
│ schemaVersion                        │ "automora.quotation...v1"│ YES      │ Domain separation & protocol versioning  │
│ organizationId                       │ UUID string             │ YES      │ Strict tenant binding                    │
│ quotationId                          │ UUID string             │ YES      │ Entity identity binding                  │
│ quotationVersionId                   │ UUID string             │ YES      │ Revision snapshot binding                │
│ versionNumber                        │ Integer                 │ YES      │ Monotonic revision counter binding       │
│ currency                             │ ISO 4217 (e.g. "USD")   │ YES      │ Billed commercial currency               │
│ exchangeRate                         │ String (6 decimals)     │ YES      │ FX snapshot to tenant base currency      │
│ pricingMode                          │ String (MARGIN_DRIVEN)  │ YES      │ Commercial pricing model                 │
│ taxTreatment                         │ String (EXCLUSIVE)      │ YES      │ Statutory tax calculation treatment      │
│ validityDays                         │ Integer                 │ YES      │ Offer expiration timeframe               │
│ paymentTerms                         │ String (NFC) or null    │ YES      │ Customer credit & cash terms             │
│ deliveryTerms                        │ String (NFC) or null    │ YES      │ Incoterms & logistics risk transfer      │
│ warrantyTerms                        │ String (NFC) or null    │ YES      │ Liability & technical warranty scope     │
│ baseSubtotal                         │ String (4 decimals)     │ YES      │ Baseline item price total                │
│ optionalItemsSubtotal                │ String (4 decimals)     │ YES      │ Optional / alternative equipment total   │
│ baseTaxes                            │ String (4 decimals)     │ YES      │ Statutory taxes on base items            │
│ baseGrandTotal                       │ String (4 decimals)     │ YES      │ Total legally binding customer payable   │
│ totalCost                            │ String (4 decimals)     │ YES      │ Baseline BOM procurement/assembly cost   │
│ trueGrossProfit                      │ String (4 decimals)     │ YES      │ Absolute gross profit net of taxes       │
│ trueGrossMarginPercent               │ String (2 dec) or null  │ YES      │ Commercial profitability metric          │
│ items[].id                           │ UUID string             │ YES      │ Item entity identifier                   │
│ items[].parentItemId                 │ UUID string or null     │ YES      │ BOM assembly hierarchy binding           │
│ items[].sortOrder                    │ Integer                 │ YES      │ Deterministic document presentation order│
│ items[].itemType                     │ Enum (PRODUCT/SERVICE..)│ YES      │ Line item commercial classification      │
│ items[].partNumber                   │ String (NFC)            │ YES      │ Engineering model code / part number     │
│ items[].description                  │ String (NFC)            │ YES      │ Detailed technical specification         │
│ items[].quantity                     │ String (3 decimals)     │ YES      │ Contracted delivery quantity             │
│ items[].unitOfMeasure                │ String (NFC)            │ YES      │ Engineering unit (EA, M, LOT, SET)       │
│ items[].unitCost                     │ String (4 decimals)     │ YES      │ Unit BOM cost                            │
│ items[].unitSellingPrice             │ String (4 decimals)     │ YES      │ Quoted unit selling price                │
│ items[].lineDiscountPercent          │ String (2 decimals)     │ YES      │ Item-level discount                      │
│ items[].lineTotalSellingPrice        │ String (4 decimals)     │ YES      │ Extended line item price                 │
│ items[].lineTotalCost                │ String (4 decimals)     │ YES      │ Extended line item cost                  │
│ items[].isOptional                   │ Boolean                 │ YES      │ Commercial option status                 │
│ status                               │ Enum (UNDER_REVIEW)     │ NO       │ Lifecycle state; transitions upon approval│
│ approvalProof / approvalProofDigest  │ JSONB / String          │ NO       │ Self-referential proof containers        │
│ createdAt / approvedAt               │ Timestamps               │ NO       │ System insertion audit metadata          │
│ approvedBy                           │ UUID string             │ NO       │ Result of workflow, not quotation input  │
└──────────────────────────────────────┴─────────────────────────┴──────────┴──────────────────────────────────────────┘
```

### 4.4 Sensitivity Analysis & Avalanche Effect Proof

Because the canonical quotation content digest is hashed using **SHA-256**, it inherits the strict cryptographic avalanche property:

- Any single-bit change in any included field produces a completely uncorrelated 256-bit hash.
- **Proof of Mutability Sensitivity:**
  1. If `quotation_versions.base_grand_total` changes by `$0.0001` (e.g. `"150000.0000"` to `"150000.0001"`), the canonical string changes, resulting in a completely different SHA-256 output.
  2. If `quotation_line_items.quantity` changes by `0.001` (e.g. `"10.000"` to `"10.001"`), the digest changes.
  3. If `quotation_versions.exchange_rate` changes by `0.000001`, the digest changes.
  4. If a line item's `description`, `part_number`, or `technical_tag` has a single character or casing altered, the digest changes.
  5. If line item array elements are reordered, the deterministic sort (`parentItemId NULLS FIRST, sortOrder ASC, id ASC`) preserves canonical order, preventing spoofing via array permutation.
  6. If a non-included field (`status`, `created_at`, `approval_proof`) is updated, the digest is unaffected, allowing lifecycle transitions without invalidating the commercial commitment.

---

## 5. HIGH-03: Tenant Membership & Delegation Integrity

### 5.1 Dynamic Active Directory Resolution

Approval authority is strictly bounded by active tenant membership in `@/modules/organization`:

1. **Assignee Qualification:** When resolving roles (e.g. `SALES_MANAGER`) to individual user IDs, the query enforces:
   `status = 'ACTIVE' AND deleted_at IS NULL`. Users who are `SUSPENDED`, `INVITED`, or `REMOVED` are excluded.
2. **Mid-Flight Approver Invalidation:** If an assigned approver is suspended or leaves the organization while an approval request is pending:
   - The stage instance quorum evaluator filters out inactive assignees.
   - If the remaining active assignees are fewer than the required quorum threshold ($N < \text{threshold}$), the stage automatically raises an `APPROVER_DEFICIENCY_ESCALATION` event.
   - The workflow routes the task to the tenant's configured escalation fallback role (`ORG_ADMIN`).
3. **Delegation Invariants:**
   - Both `delegator_user_id` and `delegate_user_id` must have `ACTIVE` status.
   - An active delegation automatically terminates if either user's membership status changes from `ACTIVE`.

---

## 6. Permanent Version Invalidation on Rejection

In compliance with Automora's commercial immutability rules:

- An approval request resulting in `REJECTED` or `REVISION_REQUIRED` terminates the workflow.
- The associated `quotation_versions` record is permanently locked in its terminal review state.
- **In-place editing of rejected versions is strictly prohibited.**
- To address reviewer feedback, the quotation owner must call `QuotationRevisionService.branchRevision()`, creating version $N+1$ in `DRAFT` status while preserving version $N$ and its complete decision audit log indefinitely.
