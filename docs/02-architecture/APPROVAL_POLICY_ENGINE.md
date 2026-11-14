# Approval Policy Engine: Architecture & Evaluation Specification

**Document ID:** `docs/02-architecture/APPROVAL_POLICY_ENGINE.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED ARCHITECTURAL SPECIFICATION  
**Author:** AI Coding Agent (Automora Software Architecture)  
**Target Module:** `@/modules/approvals`  
**Related Documents:**

- [`APPROVAL_DOMAIN_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_DOMAIN_DESIGN.md)
- [`APPROVAL_WORKFLOW_SPEC.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_WORKFLOW_SPEC.md)
- [`APPROVAL_SECURITY_MODEL.md`](file:///home/anwar/Workspace/personal/automora/docs/08-security/APPROVAL_SECURITY_MODEL.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary

The **Approval Policy Engine** is the deterministic decision-making core of `@/modules/approvals`. It evaluates a quotation's commercial parameters, technical scope, BOM attributes, and customer profile against an organization's active approval policy, producing an immutable, execution-ready workflow plan.

The engine is engineered as a **pure functional evaluator**: given identical inputs (quotation snapshot and immutable policy version), it produces bit-for-bit identical stage execution plans with zero side effects, zero database access, and zero network calls during evaluation.

---

## 2. HIGH-02: Deterministic Policy Composition Specification

### 2.1 Standardized Composition Standard: `RULE_COMPOSITE_UNION`

Automora rejects `FIRST_MATCHING_RULE` as the default standard because early-terminating rule evaluation causes critical governance blind spots. (For example, a low-margin rule might match first and halt, omitting mandatory executive sign-off required by a concurrent high-contract-value rule).

Automora standardizes on **Model A with Deterministic Rule Composition (`RULE_COMPOSITE_UNION`)**:

- Each tenant maintains exactly **one active policy version** (`is_active = TRUE`).
- The policy contains an ordered collection of rules with unique priorities ($10, 20, 30...$).
- When evaluated, **every rule** whose predicates match the quotation contributes to the composite workflow.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ COMPOSITION PIPELINE                                                                   │
│                                                                                        │
│ 1. Evaluate All Rule Predicates ──> Identify Set of Matching Rules                    │
│ 2. Collect All Stage Templates from Matching Rules                                     │
│ 3. Group Stage Templates by `canonical_stage_key`                                      │
│ 4. Order Groups by Global Canonical Stage Sequence                                     │
│ 5. Merge Group Configurations:                                                         │
│    - Target Assignees: Union of all specified roles and users                          │
│    - Quorum Rule: Strictest Quorum (ALL_REQUIRED > MAJORITY > ANY_APPROVER)            │
│    - Quorum Threshold: Maximum threshold among matching rules                         │
│    - SLA Hours: Minimum SLA hours across matching rules (strictest deadline wins)      │
│ 6. Output Deterministic Composite Execution Plan                                       │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Canonical Stage Hierarchy & Sequence

To prevent ordering deadlocks when composing multiple rules, all stage templates must map to an organization's global canonical stage sequence:

| Canonical Stage Key | Stage Order | Stage Domain & Purpose                                                                                     | Typical Authorized Roles              |
| :------------------ | :---------: | :--------------------------------------------------------------------------------------------------------- | :------------------------------------ |
| `TECHNICAL_REVIEW`  |      1      | Engineering feasibility, hazardous area compliance, custom fabrication vetting.                            | `LEAD_ENGINEER`, `TECHNICAL_DIRECTOR` |
| `COMMERCIAL_REVIEW` |      2      | Base pricing, standard margin review, customer payment term validation.                                    | `SALES_MANAGER`, `COMMERCIAL_LEAD`    |
| `FINANCIAL_REVIEW`  |      3      | High discounting authorization, credit risk, project financing vetting.                                    | `FINANCE_CONTROLLER`, `CFO`           |
| `EXECUTIVE_REVIEW`  |      4      | Final executive authority for high contract values ($> \$250\text{k}$) or critical low margins ($< 15\%$). | `MANAGING_DIRECTOR`, `CEO`            |

### 2.3 Rule Merging & Conflict Resolution Invariants

When multiple matching rules specify the same `canonical_stage_key`:

1. **Assignee Union:** The merged stage assigns review tasks to the union of all designated roles and users:
   $$\text{Assignees} = \bigcup_{r \in \text{MatchedRules}} r.\text{stage}.\text{assignees}$$
2. **Strictest Quorum Selection:**
   $$\text{Quorum} = \max_{\text{strictness}}(\text{ALL\_REQUIRED} > \text{MAJORITY} > \text{ANY\_APPROVER})$$
3. **Strictest SLA (Minimum Duration):**
   $$\text{SLA} = \min_{r \in \text{MatchedRules}}(r.\text{stage}.\text{sla\_hours})$$
4. **Execution Mode:** If any matching rule requires `SEQUENTIAL` review within the stage, the stage executes sequentially; otherwise `PARALLEL`.

### 2.4 Approver Deduplication & Segregation of Duties

- **Role Deduplication:** If an individual user belongs to two distinct roles assigned to the same stage (e.g. user is both `SALES_MANAGER` and `COMMERCIAL_LEAD`), the user is assigned **exactly once** to that stage instance.
- **Cross-Stage Segregation:** By default, an approver who authorized Stage 1 may also participate in Stage 2 if their role is assigned. However, if the policy sets `enforce_strict_stage_isolation = true`, the system requires distinct individuals for each stage.
- **Submitter Exclusion:** The quotation creator (`quotation_versions.created_by`) is **strictly barred** from all stage assignee pools. If the submitter is the sole member of an assigned role, the task automatically escalates to the tenant fallback role (`ORG_ADMIN`).

### 2.5 Fail-Closed Empty-Match Behavior

If a quotation matches zero rules in the active policy:

- The system **never silently auto-approves**.
- If the policy has an explicit `default_baseline_stage` defined (e.g., standard `COMMERCIAL_REVIEW` by `SALES_MANAGER`), it routes to that stage.
- If no default rule is configured, evaluation halts with `NoMatchingPolicyRuleError`, requiring an administrator to configure an applicable rule before the quotation can be submitted.

---

## 3. Five Realistic Industrial Quotation Evaluation Examples

The following examples demonstrate deterministic policy composition across real-world industrial automation bidding scenarios:

### Example 1: Standard PLC Automation Panel

- **Quotation Attributes:**
  - Base Grand Total: **\$45,000.0000**
  - True Gross Margin: **28.00%**
  - Project Discount: **5.00%**
  - Payment Terms: 30 Days Net
  - BOM Items: Standard Siemens S7-1500 PLC, Rittal Enclosure, standard wiring.
- **Matching Rules:**
  - Matches **Rule 10 (Standard Commercial Tier):** Grand Total $\le \$50\text{k}$, Margin $\ge 25\%$, Discount $\le 10\%$.
- **Composed Workflow Output:**
  - **Stage 1 (Order 2): `COMMERCIAL_REVIEW`**
    - Name: "Area Sales Manager Approval"
    - Assignees: `SALES_MANAGER`
    - Execution Mode: `PARALLEL`
    - Quorum Rule: `ANY_APPROVER` (1 of $N$)
    - SLA: **24 Hours**

---

### Example 2: High-Discount Process Instrumentation Supply

- **Quotation Attributes:**
  - Base Grand Total: **\$120,000.0000**
  - True Gross Margin: **22.00%**
  - Project Discount: **18.00%** (Exceeds standard 10% ceiling)
  - Payment Terms: 60 Days Net
  - BOM Items: Endress+Hauser Coriolis Flowmeters, Rosemount Transmitters (Catalog Buyouts).
- **Matching Rules:**
  - Matches **Rule 20 (Mid-Value Contracts):** Grand Total between $\$50\text{k}$ and $\$250\text{k}$. Requires `COMMERCIAL_REVIEW` (SLA 24h, `SALES_MANAGER`).
  - Matches **Rule 40 (Excessive Discount Schedule):** Discount $> 15\%$. Requires `FINANCIAL_REVIEW` (SLA 12h, `FINANCE_CONTROLLER`, Quorum `ALL_REQUIRED`).
- **Composed Workflow Output (Merged via `RULE_COMPOSITE_UNION`):**
  - **Stage 1 (Order 2): `COMMERCIAL_REVIEW`**
    - Assignees: `SALES_MANAGER`
    - Quorum: `ANY_APPROVER` | SLA: **24 Hours**
  - **Stage 2 (Order 3): `FINANCIAL_REVIEW`**
    - Assignees: `FINANCE_CONTROLLER`
    - Quorum: `ALL_REQUIRED` | SLA: **12 Hours** (Strict financial sign-off required before dispatch)

---

### Example 3: Low-Margin Turnkey EPC Subcontract

- **Quotation Attributes:**
  - Base Grand Total: **\$480,000.0000**
  - True Gross Margin: **11.50%** (Severely compressed; baseline target is 25%)
  - Project Discount: **8.00%**
  - Payment Terms: 90 Days Net with 10% Retention Guarantee
  - BOM Items: Turnkey MCC Panel fabrication, cabling, DCS engineering services, on-site commissioning.
- **Matching Rules:**
  - Matches **Rule 30 (High-Value Tier):** Grand Total $> \$250\text{k}$. Requires `COMMERCIAL_REVIEW` + `EXECUTIVE_REVIEW`.
  - Matches **Rule 50 (Critical Margin Floor Breach):** Margin $< 15\%$. Requires `TECHNICAL_REVIEW` (Scope Scrub) + `FINANCIAL_REVIEW` + `EXECUTIVE_REVIEW`.
  - Matches **Rule 60 (Extended Credit Risk):** Payment Terms $> 60$ Days. Requires `FINANCIAL_REVIEW`.
- **Composed Workflow Output (Merged Stages):**
  - **Stage 1 (Order 1): `TECHNICAL_REVIEW`**
    - Name: "Scope Scrub & Execution Risk Assessment"
    - Assignees: `LEAD_ENGINEER`
    - Quorum: `ALL_REQUIRED` | SLA: **24 Hours**
  - **Stage 2 (Order 2): `COMMERCIAL_REVIEW`**
    - Assignees: `COMMERCIAL_LEAD` $\cup$ `SALES_DIRECTOR`
    - Quorum: `ALL_REQUIRED` | SLA: **24 Hours**
  - **Stage 3 (Order 3): `FINANCIAL_REVIEW`**
    - Assignees: `FINANCE_CONTROLLER` $\cup$ `CFO`
    - Quorum: `ALL_REQUIRED` | SLA: **12 Hours**
  - **Stage 4 (Order 4): `EXECUTIVE_REVIEW`**
    - Name: "Managing Director Commercial Authorization"
    - Assignees: `MANAGING_DIRECTOR`
    - Quorum: `ALL_REQUIRED` | SLA: **48 Hours**

---

### Example 4: Zero-Value Warranty Replacement Panel

- **Quotation Attributes:**
  - Base Grand Total: **\$0.0000** (Zero Revenue)
  - Total BOM Cost: **\$3,200.0000**
  - True Gross Profit: **-\$3,200.0000**
  - True Gross Margin: `null` (Undefined per Phase 3 Step 2 financial contract)
  - Commercial Context: Warranty claim replacement of defective VFD drive and PLC I/O card.
- **Matching Rules:**
  - Matches **Rule 70 (Zero-Value Concession & Warranty):** Grand Total $= \$0.0000$ with Total Cost $> \$0.0000$.
- **Composed Workflow Output:**
  - **Stage 1 (Order 1): `TECHNICAL_REVIEW`**
    - Name: "Quality Assurance & Root Cause Verification"
    - Assignees: `QA_DIRECTOR`
    - Quorum: `ALL_REQUIRED` | SLA: **8 Hours**
  - **Stage 2 (Order 2): `COMMERCIAL_REVIEW`**
    - Name: "Service Director Commercial Authorization"
    - Assignees: `SERVICE_DIRECTOR`
    - Quorum: `ANY_APPROVER` | SLA: **12 Hours**

---

### Example 5: High-Value Hazardous Area SCADA System

- **Quotation Attributes:**
  - Base Grand Total: **\$1,250,000.0000**
  - True Gross Margin: **32.00%**
  - Project Discount: **4.00%**
  - Technical BOM: Custom ATEX/IECEx Zone 1 explosion-proof control panels, redundant Rockwell ControlLogix PLCs, SCADA server licenses.
- **Matching Rules:**
  - Matches **Rule 35 (Enterprise Tier):** Grand Total $> \$1,000,000.0000$.
  - Matches **Rule 80 (Hazardous Area / ATEX Compliance):** Line item technical tag contains `ATEX_ZONE_1` or item type `FABRICATION`.
- **Composed Workflow Output:**
  - **Stage 1 (Order 1): `TECHNICAL_REVIEW`**
    - Name: "ATEX Certified Hazardous Compliance Sign-off"
    - Assignees: `HAZARDOUS_COMPLIANCE_LEAD` $\cup$ `CHIEF_ENGINEER`
    - Quorum: `ALL_REQUIRED` (Both must verify compliance certificates) | SLA: **24 Hours**
  - **Stage 2 (Order 2): `COMMERCIAL_REVIEW`**
    - Assignees: `VP_SALES`
    - Quorum: `ANY_APPROVER` | SLA: **24 Hours**
  - **Stage 3 (Order 4): `EXECUTIVE_REVIEW`**
    - Name: "C-Suite Board Approval"
    - Assignees: `CEO` $\cup$ `CFO`
    - Quorum: `ALL_REQUIRED` | SLA: **48 Hours**

---

## 4. Pure Functional Evaluation Pipeline

The policy evaluation engine is implemented as a standalone domain service:

```typescript
export interface PolicyEvaluationInput {
  quotationSnapshot: QuotationEvaluationSnapshot;
  policyVersion: ImmutablePolicyVersion;
  tenantBaseCurrency: string;
}

export interface PolicyEvaluationOutput {
  policyVersionId: string;
  matchedRuleIds: string[];
  requiresApproval: boolean;
  executionPlan: ExecutionPlanStage[];
}

export class PolicyEvaluator {
  static evaluate(input: PolicyEvaluationInput): PolicyEvaluationOutput {
    // 1. Currency normalization to tenant base currency
    const normalizedSnapshot = CurrencyNormalizer.normalize(
      input.quotationSnapshot,
      input.tenantBaseCurrency,
    );

    // 2. Identify all matching rules
    const matchedRules = input.policyVersion.rules.filter((rule) =>
      PredicateEvaluator.matches(rule, normalizedSnapshot),
    );

    // 3. Fail-closed check
    if (matchedRules.length === 0) {
      if (input.policyVersion.defaultStage) {
        return this.buildSingleStagePlan(input.policyVersion.defaultStage);
      }
      throw new NoMatchingPolicyRuleError(
        'Quotation did not match any active policy rule and no default rule is configured.',
      );
    }

    // 4. Group templates by canonical stage key and merge
    const mergedStages = StageMerger.compose(matchedRules);

    // 5. Return immutable execution graph
    return {
      policyVersionId: input.policyVersion.id,
      matchedRuleIds: matchedRules.map((r) => r.id),
      requiresApproval: true,
      executionPlan: mergedStages,
    };
  }
}
```
