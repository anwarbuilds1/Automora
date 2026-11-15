# Automora Customer Evidence Register

- **Document ID:** `DISC-REGISTER-20261115`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Current Stage:** Planning & Research Baseline
- **Document Owner:** Product Discovery Lead & Antigravity AI
- **Effective Date:** 2026-11-15
- **Status:** `ACTIVE (Continuous Maintenance)`
- **Governing Protocol:** [Customer Discovery Strategy](CUSTOMER_DISCOVERY_STRATEGY.md), [Task Lifecycle](../../11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md)

---

## 1. Evidence Classification Taxonomy & Governance Rules

To prevent conversational speculation, developer intuition, or single-customer anecdotes from masquerading as validated market facts, every entry in this register must be assigned an explicit **Evidence Classification**:

| Classification Code | Evidence Type                | Rigor Standard & Definition                                                                                                                      | Permitted Use in Product Decisions                                                                      |
| :------------------ | :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| **`FACT-OBS`**      | **Observed Fact**            | Directly witnessed in real time by an Automora researcher during on-site shadowing or recorded live screen session.                              | May validate specific workflow steps and operational bottlenecks.                                       |
| **`FACT-REP`**      | **Customer-Reported Fact**   | Verbally reported by an interviewee describing a specific, verifiable past event (with project name, date, and metrics).                         | Corroborating evidence; requires triangulation with secondary interviews or artifacts.                  |
| **`FACT-DOC`**      | **Document-Backed Evidence** | Supported by a physical or digital artifact collected and archived (e.g., real quotation spreadsheet, revision PDF, email thread, Tally export). | **Highest Confidence.** Establishes mathematical, structural, and commercial ground truth.              |
| **`ASSUMP`**        | **Internal Assumption**      | Belief held by the Automora founding team or engineering team without external market verification.                                              | **Zero Decision Weight.** Must be tagged as an assumption and scheduled for discovery.                  |
| **`INFER`**         | **Inference / Deduction**    | Logical conclusion derived from combining two or more verified facts.                                                                            | Working model; requires direct customer confirmation before locking product architecture.               |
| **`HYP-UNV`**       | **Unverified Hypothesis**    | Formal proposition formulated to be tested during customer discovery interviews.                                                                 | Discovery agenda item; cannot be used to justify feature prioritization.                                |
| **`CONTRA`**        | **Contradictory Evidence**   | Empirical evidence that directly disproves, challenges, or limits an existing hypothesis, assumption, or roadmap feature.                        | **Mandatory Escalation.** Triggers immediate review and potential redesign or removal of feature scope. |

---

## 2. Confidence Scoring Scale

- **Confidence 1 (Very Low):** Single anecdotal opinion or internal developer assumption. Zero artifacts.
- **Confidence 2 (Low):** Reported verbally by 1 customer, but unverified by independent artifacts or cross-segment peers.
- **Confidence 3 (Moderate):** Reported by 2+ independent companies, OR supported by at least 1 verified historical artifact.
- **Confidence 4 (High):** Observed directly during live shadowing across 2+ companies AND supported by multiple historical artifacts.
- **Confidence 5 (Very High / Validated Ground Truth):** Replicated across 3+ independent customer segments with documented artifacts, quantified financial impact, and verified willingness to pay.

---

## 3. Canonical Evidence Log

The following table records the baseline inventory of existing Automora beliefs, engineering assertions, and design partner hypotheses as of task `DISC-001` initiation. In accordance with governance rules, **all pre-existing product assumptions are truthfully designated as `ASSUMP` or `HYP-UNV` until external discovery begins**:

| Evidence ID | Date Logged |     Target Segment     | Category / Topic                       | Classification | Confidence (1–5) | Stated Finding / Evidence Statement                                                                                                                                                                                 | Source / Originating Reference                             | Follow-up Required / Discovery Action                                                                                                                                               |
| :---------- | :---------: | :--------------------: | :------------------------------------- | :------------: | :--------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **EVD-001** | 2026-11-15  |      All Segments      | Multi-Tenancy & Security               |    `ASSUMP`    |        2         | Industrial customers require strict kernel-enforced data isolation and will not adopt multi-tenant SaaS if data leakage across competitor integrators is theoretically possible.                                    | Internal Architecture Assumption (ADR-0003, ADR-0010)      | Validate with Managing Directors during Section A interviews: Is PostgreSQL RLS acceptable to their IT/compliance requirements, or do enterprise EPCs demand on-prem/dedicated DBs? |
| **EVD-002** | 2026-11-15  |     SEG-01, SEG-04     | Quotation Version Immutability         |   `HYP-UNV`    |        2         | Industrial quotations undergo frequent revisions (`Rev 0` to `Rev 3+`). Overwriting old quotes causes commercial disputes and pricing confusion. Immutability with structural diffs is mandatory.                   | AZtec Reference Workflow; Engineering Invariant (ADR-0006) | Audit real project folders from 3+ integrators. Count actual revisions per deal. Collect 3 pairs of consecutive revision PDFs to inspect what actually changes.                     |
| **EVD-003** | 2026-11-15  |     SEG-01, SEG-04     | Approval Matrix & Margin Floors        |   `HYP-UNV`    |        2         | Commercial approvals are triggered by Gross Margin %, Discount %, and Total Value. Informal WhatsApp/verbal approvals lead to deals sold below acceptable margin floors.                                            | AZtec Reference Operational Context; Phase 4 Plan          | Interview sales engineers and directors: What is their actual approval workflow today? Do sales engineers genuinely bypass margins, or does the owner quote everything?             |
| **EVD-004** | 2026-11-15  | SEG-01, SEG-02, SEG-04 | Dynamic Catalog & Price Volatility     |   `HYP-UNV`    |        2         | Component pricebooks from major automation vendors (Siemens, Schneider, ABB) change frequently. Integrators lose margin because quotation spreadsheets contain outdated vendor list prices or discount factors.     | Engineering Assumption (Phase 3 Step 1 Catalog Design)     | Shadow estimation engineers looking up component prices. Inspect how vendor pricebooks are updated in Excel. Quantify frequency of vendor price changes.                            |
| **EVD-005** | 2026-11-15  |     SEG-01, SEG-02     | Lead Ingestion & Qualification         |   `HYP-UNV`    |        1         | Speculative working hypothesis: Integrators lose 15%–30% of sales enquiries due to manual logging in email and spreadsheets without automated follow-ups. (Needs empirical baseline calculation across sales logs). | General SaaS CRM Industry Narrative; ROADMAP.md Phase 2A   | Ask sales managers for their enquiry log. Measure what percentage of enquiries receive formal quotes and what percentage are dropped without follow-up.                             |
| **EVD-006** | 2026-11-15  |     SEG-01, SEG-04     | Technical Enquiry Specification Intake |   `HYP-UNV`    |        1         | Technical enquiries require capturing detailed engineering parameters (PLC architecture, I/O channel breakdown, environmental ratings) before a quotation can be built.                                             | Enquiries Module Data Model (Phase 2B)                     | Audit 5 incoming RFQ documents. Do clients provide structured I/O schedules, or unstructured narrative PDFs? How much time is spent clarifying specifications?                      |
| **EVD-007** | 2026-11-15  | SEG-01, SEG-04, SEG-05 | Engineering Labor Hour Sizing          |   `HYP-UNV`    |        2         | Sizing engineering programming hours (PLC logic, SCADA screens, site commissioning) is currently pure guesswork in Excel, leading to severe margin erosion during project execution.                                | Industrial Domain Analysis; INDUSTRY_DOMAIN.md             | Interview technical managers: How do they calculate software labor hours? Compare estimated labor hours against actual timesheets on 3 completed projects.                          |
| **EVD-008** | 2026-11-15  |     SEG-01, SEG-04     | Sales-to-Project Handover Disconnect   |   `HYP-UNV`    |        2         | When an order is won, transferring the quotation BOM to procurement and workshop assembly requires complete manual re-typing and causes severe component specification mismatches.                                  | Target Customer Profiles (TARGET_CUSTOMERS.md)             | Shadow a project kickoff meeting. Observe what files sales hands to engineering and procurement. Track if procurement re-enters data into Tally/SAP manually.                       |
| **EVD-009** | 2026-11-15  |         SEG-07         | Commissioning & AMC Renewal Tracking   |   `HYP-UNV`    |        1         | System integrators fail to capture high-margin Annual Maintenance Contracts (AMCs) because they do not track warranty expiration dates or service history systematically.                                           | Long-Term Lifecycle Vision (Stages 13–16)                  | Interview service managers: What percentage of projects convert to AMCs? Is AMC revenue a priority, or do boutique integrators ignore field maintenance?                            |
| **EVD-010** | 2026-11-15  |     SEG-02, SEG-06     | High-Volume Rapid RFQ Turnaround       |   `HYP-UNV`    |        1         | Process instrumentation distributors prioritize rapid quotation turnaround ($< 4$ hours) over complex hierarchical BOMs, requiring fast catalog lookup and bulk discount discounting.                               | Domain Analysis (INDUSTRY_DOMAIN.md)                       | Test whether instrumentation distributors have different software needs than turnkey panel builders. Determine if Automora's current BOM model fits them.                           |

---

## 4. Disconfirming Evidence & Rejected Hypotheses Log

When customer discovery reveals that an existing Automora assumption is false, inaccurate, or rejected by users, it must be documented here with the required architectural or product remediation:

| Rejection ID      | Date Logged | Rejected Assumption / Feature                           | Contradictory Evidence Summary            | Customer Source | Product & Architectural Impact |
| :---------------- | :---------: | :------------------------------------------------------ | :---------------------------------------- | :-------------- | :----------------------------- |
| _None logged yet_ |      —      | _Awaiting empirical interview and shadowing execution._ | _To be populated during field discovery._ | —               | —                              |

---

## 5. Artifact Archive Register

Every sample spreadsheet, tender document, quotation PDF, or job card collected from design partners must be assigned a unique tracking identifier and cataloged below:

| Artifact ID                | Date Collected | Customer Code | Artifact Type | File Description & Sanitization Status                                           | Key Analytical Insights Extracted |
| :------------------------- | :------------: | :-----------: | :------------ | :------------------------------------------------------------------------------- | :-------------------------------- |
| _Pending field collection_ |       —        |       —       | —             | _No confidential customer files collected without explicit human authorization._ | —                                 |

---

_Register certified for continuous customer evidence logging — 2026-11-15._
