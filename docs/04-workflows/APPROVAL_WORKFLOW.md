# Multi-Level Approval Workflow & Matrix: Automora

> [!IMPORTANT]
> **Tenant Policy Configuration Note:**  
> The margin percentages (e.g. 22%, 15%, 20%) and monetary values used in the diagrams and tables below are **illustrative reference examples** representing typical industrial practice. Automora does **not** hardcode these thresholds into the platform. Every tenant organization defines its own threshold policies, role hierarchies, and approval tiers dynamically via the approval policy configuration engine.

---

## 1. Quotation Approval Workflow Diagram

```mermaid
flowchart TD
    SUB["Quotation Revision Submitted for Approval"] --> EVAL["Evaluate Tenant Approval Matrix Rules"]

    EVAL --> C1{"Gross Margin < Tier 1 Threshold?<br/>(e.g., < 22%)"}
    C1 -- "Yes" --> T1["Tier 1 Required: Sales Manager Sign-off"]
    C1 -- "No" --> C2{"Total Value > High-Value Threshold?<br/>(e.g., > $50,000)"}

    T1 --> C3{"Gross Margin < Tier 2 Floor?<br/>(e.g., < 15%)"}
    C3 -- "Yes" --> T2["Tier 2 Required: Managing Director Sign-off"]
    C3 -- "No" --> C2

    C2 -- "Yes" --> T2
    C2 -- "No" --> C4{"Non-Standard Credit Terms?<br/>(e.g., > 60 Days)"}

    C4 -- "Yes" --> TF["Finance Controller Sign-off"]
    C4 -- "No" --> COND{"Any Approvals Triggered?"}

    COND -- "No (All criteria within standard policy)" --> AUTO["Auto-Approve Quotation"]
    COND -- "Yes" --> ROUTE["Route Approval Tasks to Designated Users"]

    ROUTE --> ACTION{"Approver Action"}
    ACTION -- "Approved by all required tiers" --> APP["Mark Revision APPROVED"]
    ACTION -- "Rejected with comments" --> REJ["Mark Revision REJECTED & Return to Draft"]
    ACTION -- "Revision Requested" --> REV["Return to Estimation Engineer with Feedback"]
```

---

## 2. Multi-Level Approval Matrix Configuration (Illustrative Template)

Each tenant organization configures dynamic threshold rules during organization onboarding:

| Condition / Trigger (Tenant Example)                                 | Required Approver Role                        | SLA / Escalation                             |
| :------------------------------------------------------------------- | :-------------------------------------------- | :------------------------------------------- |
| **Gross Margin $\ge$ Standard Floor (e.g. 22%) & Value $\le$ Limit** | Auto-approved (or Sales Engineer self-sign)   | Instant                                      |
| **Gross Margin between Tier 1 & Tier 2 (e.g. 15% – 21.99%)**         | `SALES_MANAGER`                               | 24 Hours $\rightarrow$ Escalates to Director |
| **Gross Margin $<$ Executive Floor (e.g. 15%)**                      | `MANAGING_DIRECTOR`                           | 48 Hours                                     |
| **Total Value $>$ High Value Limit (e.g. $100,000)**                 | `MANAGING_DIRECTOR` + `SALES_MANAGER`         | 48 Hours                                     |
| **Payment Terms $>$ Standard Credit (e.g. 60 days net)**             | `FINANCE_CONTROLLER`                          | 24 Hours                                     |
| **Negative Margin Quote ($< 0\%$)**                                  | Strictly Blocked (System prevents submission) | N/A                                          |

---

## 3. Approval Invariant Guarantees

1. **No Self-Approval:** A Sales Engineer cannot approve their own quotation even if they hold temporary acting manager permissions.
2. **Sequential or Parallel Routing:** Tier 1 approvals run in parallel or sequence as configured by the organization admin.
3. **Audit Trail Cryptography:** Each approval event records the user ID, timestamp, IP address, and SHA-256 hash of the quotation revision snapshot.
