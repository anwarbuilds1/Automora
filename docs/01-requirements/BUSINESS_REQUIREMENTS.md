# Business Requirements: Automora

## 1. Business Objectives

Automora is designed to achieve measurable operational transformations for industrial automation companies:

| Objective Code | Metric / Target                               | Business Impact                                                                                                              |
| :------------- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **BR-01**      | **Reduce Quotation Turnaround Time by 65%**   | Shortens average time to submit an engineered bid from 5 days to < 1.5 days, significantly boosting bid win rates.           |
| **BR-02**      | **Eliminate Negative-Margin Contracts**       | Enforces hard margin checks during BOM creation and quotation sign-off, preventing accidental discounts or cost oversights.  |
| **BR-03**      | **Zero Revision Mismatch**                    | Establishes immutable quotation revision history so that awarded purchase orders match the exact engineered BOM agreed upon. |
| **BR-04**      | **100% Auditability of Commercial Approvals** | Mandates digital approval trails for discounts, credit terms, and custom design approvals, ending informal email sign-offs.  |
| **BR-05**      | **Multi-Tenant SaaS Scalability**             | Supports hundreds of independent industrial businesses with zero cross-tenant contamination and 99.9% platform availability. |

---

## 2. Business Workflows & Invariants

### 2.1 The Sales & Estimation Boundary

1. **Lead Qualification:** Leads must be captured with company name, contact details, industrial segment, and estimated budget before advancing to Enquiry.
2. **Technical Enquiry Intake:** Enquiries must log customer technical parameters (e.g. required PLC make, enclosure rating, site location, delivery date).
3. **BOM Assembly:** Every quotation must be backed by a Bill of Materials detailing hardware components, panel assembly labor hours, engineering software development hours, and commissioning expenses.

### 2.2 Commercial Governance Invariants

1. **Margin Floor Enforcement:** If a quotation's calculated Gross Margin falls below the organization's configured threshold (e.g., `< 20%`), it **cannot** be dispatched to the client without Level 2 (Director/GM) approval.
2. **Quote Revision Immutability:** Once an official quotation (`Rev 0`) has been marked "Sent" or "Approved", it is locked. Any subsequent price, BOM, or terms adjustment requires generating `Rev 1`, cloning the original items, and re-triggering approval policies.
3. **PO-to-Quote Reconciliation:** A Sales Order cannot be generated without linking to the specific approved Quotation Revision number.
