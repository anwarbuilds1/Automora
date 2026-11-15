# Customer Discovery Report Template

- **Document ID:** `DISC-TEMPLATE-REPORT`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Purpose:** Standardized report format for synthesizing findings from customer discovery interviews, workflow observations, and artifact audits.
- **Governing Protocol:** [Customer Discovery Strategy](CUSTOMER_DISCOVERY_STRATEGY.md), [Problem Validation Scorecard](PROBLEM_VALIDATION_SCORECARD.md)

---

## 1. Executive Summary

- **Company / Account Reference:** `CUST-XX` (e.g., _AZtec Automation Solutions_ or _Integrator Alpha_)
- **Target Sub-Segment:** [ ] System Integrator (SEG-01) &nbsp; [ ] Instrumentation (SEG-02) &nbsp; [ ] Analyzers/SWAS (SEG-03) &nbsp; [ ] Panels (SEG-04) &nbsp; [ ] Software (SEG-05) &nbsp; [ ] Distributor (SEG-06) &nbsp; [ ] Service/AMC (SEG-07)
- **Investigation Date Range:** YYYY-MM-DD to YYYY-MM-DD
- **Key Discovery Finding:** (1–2 sentences summarizing the single most important operational or commercial truth discovered about this business)
- **Strategic Recommendation:** [ ] Strong Design Partner Candidate &nbsp; [ ] Secondary Expansion Candidate &nbsp; [ ] Disqualified / Poor Strategic Fit

---

## 2. Customer & Company Profile

### 2.1 Operational & Commercial Demographics

- **Annual Turnover / Revenue:** (e.g., \$4.5M annual revenue)
- **Total Headcount:** (e.g., 42 full-time employees)
- **Role Breakdown:**
  - Sales & BD: X persons
  - Estimation & Tendering: X persons
  - Engineering & Design: X persons
  - Workshop Panel Fabrication: X technicians
  - Field Commissioning & Service: X field engineers
  - Accounting & Administration: X persons
- **Primary Industrial Verticals Served:** (e.g., Water & Wastewater, Food & Beverage Packaging, Pharmaceuticals, Power Generation)
- **Core Automation Vendor Alignment:** (e.g., Siemens Solution Partner, Rockwell Authorized System Integrator, Schneider System Builder)

### 2.2 Project Economics Baseline

- **Typical Deal Size Range:** Min: \$X &nbsp;|&nbsp; Median: \$X &nbsp;|&nbsp; Max: \$X
- **Monthly Enquiry (RFQ) Volume:** X enquiries/month
- **Monthly Dispatched Quotations:** X proposals/month
- **Average Win Rate (% of quoted bids won):** X%
- **Target Gross Margin %:** X% &nbsp;|&nbsp; **Actual Realized Gross Margin %:** X%
- **Margin Leakage Baseline:** Estimated \$X or X% gross margin lost between quotation and final project signoff.

---

## 3. Observed Workflows & Journey Mapping

Document the real-world operational path observed during shadowing, noting the actual tools, physical documents, and handoffs:

```mermaid
flowchart LR
    W1["1. RFQ Intake<br/>(Email / WhatsApp)"] --> W2["2. Technical Sizing<br/>(Vendor PDF Catalogs)"]
    W2 --> W3["3. BOM & Costing<br/>(Excel Workbook)"]
    W3 --> W4["4. Proposal Formatting<br/>(Word / PDF Export)"]
    W4 --> W5["5. Internal Sign-off<br/>(WhatsApp Message)"]
    W5 --> W6["6. Client Dispatch<br/>(Email Attachment)"]
```

### Detailed Workflow Step Audit

_(Cross-reference completed [Workflow Observation Templates](WORKFLOW_OBSERVATION_TEMPLATE.md))_

1. **RFQ Ingestion & Specification Parsing:** How are technical requirements extracted from incoming client documents?
2. **Component Lookup & Cost Estimation:** How are part numbers, list prices, and discount factors compiled?
3. **Quotation Generation & Formatting:** How is the formal client document created and branded?
4. **Approval Routing & Margin Governance:** How are discounts and payment terms vetted by management?
5. **Revision Handling & Client Negotiation:** How are client modifications tracked and re-quoted?
6. **Order Handover & Downstream Execution:** How is the won quotation transferred to engineering, procurement, and accounting?

---

## 4. Validated Problems (Scorecard Evaluation)

List all operational problems that met the objective evidence thresholds defined in the [Problem Validation Scorecard](PROBLEM_VALIDATION_SCORECARD.md):

| Problem Title / Workflow Friction        | Scorecard Total (0–50) | Key Supporting Artifacts / Evidence IDs               | Quantified Impact (Hours / \$ Lost)                      | Validation Status      |
| :--------------------------------------- | :--------------------: | :---------------------------------------------------- | :------------------------------------------------------- | :--------------------- |
| **Quotation BOM Assembly Bottleneck**    |      **42 / 50**       | `EVD-XXX`, `ART-001` (Excel BOM with broken macro)    | 8.5 active engineer hours per quote; \$18k/yr labor cost | `STRONGLY VALIDATED`   |
| **Quotation Revision Version Confusion** |      **40 / 50**       | `EVD-XXX`, `ART-002` (Rev 1 vs Rev 3 PDF discrepancy) | 3.2 days delay per revision; \$4.2k component dispute    | `STRONGLY VALIDATED`   |
| **Manual Data Re-Entry into Tally**      |      **34 / 50**       | `EVD-XXX`, `OBS-001` (Observed 45 mins re-typing BOM) | 45 mins per won order; 2 wrong part numbers ordered      | `MODERATELY VALIDATED` |

---

## 5. Contradictory Findings & Disproven Hypotheses

Explicitly record every instance where customer reality **contradicted** Automora's product assumptions, roadmap scope, or architectural models:

```mermaid
flowchart TD
    Assump["Automora Roadmap Assumption"] --> Fact["Customer Discovery Reality"]
    Fact --> Impact["Architectural / Product Impact"]
```

1. **Contradiction 1:**
   - _Previous Assumption:_ (e.g., _Integrators want clients to review and sign quotes via an interactive web portal._)
   - _Observed Customer Reality:_ (e.g., _Client EPC procurement officers strictly mandate receiving static, digitally signed PDF proposals on company letterhead. They explicitly refuse to log into vendor web portals._)
   - _Product Decision / Remediation:_ (e.g., _Deprioritize Phase 6 Customer Review Portal; elevate Phase 5 Server-Side PDF Proposal Generation to top MVP priority._)

2. **Contradiction 2:**
   - _Previous Assumption:_ (e.g., _Integrators need complex multi-currency exchange rate calculators._)
   - _Observed Customer Reality:_ (e.g., _95% of components are purchased from domestic distributors in local currency; foreign exchange risk is absorbed by the master distributor._)
   - _Product Decision / Remediation:_ (e.g., _Keep multi-currency in Phase 3.2 optional and secondary; do not force complex FX configuration during onboarding._)

---

## 6. Quantitative Evidence & Time/Cost Baselines

Consolidated baseline metrics derived from interviews, shadowing, and audited artifacts:

| Operational Metric                                 | Customer's Current Baseline | Industry Target / Benchmark | Estimated Annual Waste / Cost of Inaction |
| :------------------------------------------------- | :-------------------------: | :-------------------------: | :---------------------------------------- |
| **Average Time to Turn Around a Quotation**        |           X days            |         $< 2$ days          | X deals lost due to delayed response      |
| **Average Revisions per Quotation**                |         X revisions         |        1–2 revisions        | X engineer hours spent reworking BOMs     |
| **Quotation Assembly Labor Hours per Bid**         |           X hours           |         $< 1$ hour          | \$X in senior engineering payroll         |
| **Frequency of Component Pricing Errors**          |        X% of quotes         |           $< 1\%$           | \$X in direct margin erosion post-order   |
| **Data Re-Typing Events Across Project Lifecycle** |         X instances         |      1 (Single Entry)       | X hours spent re-entering BOMs            |

---

## 7. Existing Solutions & Workarounds Audit

Document every tool currently employed to perform these operational workflows and why each fails to provide an end-to-end solution:

| Category                     | Existing Tool in Use        | Annual Spend | What the Customer Likes  | Where the Tool Completely Breaks Down                                |
| :--------------------------- | :-------------------------- | :----------: | :----------------------- | :------------------------------------------------------------------- |
| **CRM & Pipeline**           | Excel / WhatsApp / Zoho CRM |     \$X      | Zero friction to start   | Disconnected from BOMs; zero margin visibility; forgotten follow-ups |
| **Estimation & Costing**     | Custom Excel Workbook       |     \$0      | Infinitely flexible      | Fragile formulas; no revision tracking; outdated vendor pricebooks   |
| **Proposal Output**          | Microsoft Word / PDF Export |     \$X      | Full control over layout | Manual table formatting; copy-paste errors from Excel                |
| **Approval Flow**            | WhatsApp Web / Verbal       |     \$0      | Instant on mobile        | Zero audit trail; no margin floor enforcement; lost approvals        |
| **Accounting / Order Entry** | Tally Prime / QuickBooks    |     \$X      | Reliable compliance      | Flat ledger; zero support for hierarchical engineering BOMs          |

---

## 8. Willingness-to-Pay Evidence & Commercial Budget Analysis

- **Decision-Maker Authority:** Who has the authority to approve a software purchase? (e.g., _Managing Director has sole authority for investments $> ₹25,000$_)
- **Historical Software Budget:** What did this business spend on IT/software in the last 12 months? (e.g., _Office 365: ₹10,000/mo, Tally Prime: ₹25,000/yr, AutoCAD Electrical / EPLAN: ₹1,80,000/yr_)
- **Price Sensitivity & ROI Anchor:** How does the customer evaluate return on investment? (e.g., _If Automora saves 1 lost tender or prevents 1 pricing error per year (₹2,50,000 value), an annual subscription of ₹1,00,000–₹2,00,000 is considered self-funding._)
- **Stated Price Range:** (e.g., ₹15,000–₹35,000/month for a 5-engineer team license)
- **Commercial Commitment Test Result:**
  - [ ] Signed Letter of Intent (LOI) to pilot
  - [ ] Agreed to provide real sanitized pricebooks and BOMs for beta testing
  - [ ] Verbal interest only (No commercial commitment)
  - [ ] Refused to consider recurring SaaS subscriptions

---

## 9. Product Implications for Automora

1. **Validated Entry-Point Workflow (The Wedge):** Which exact feature subset should be built first to deliver immediate value without requiring full operational migration?
2. **Roadmap Revisions Required:** Which planned features in `MASTER_DEVELOPMENT_PLAN.md` should be accelerated, deferred, or cancelled based on this customer's evidence?
3. **Architectural & Data Model Fit:** Does the existing database schema (Organizations, CRM, Enquiries, Catalog, Suppliers, Quotations) cleanly support this customer's real-world data, or are schema changes required?

---

## 10. Recommended Next Actions

1. **Follow-Up Discovery Required:** Specific open questions that require a second interview or additional artifact inspection.
2. **Artifact Collection Actions:** Outstanding files to be requested with permission (sample BOMs, pricebooks).
3. **Design Partner Progression:** Recommended milestone for this customer (e.g., _Proceed to Workflow Observation Session #2_ or _Invite to Beta Pilot Group_).

---

_Report template certified for customer discovery synthesis — 2026-11-15._
