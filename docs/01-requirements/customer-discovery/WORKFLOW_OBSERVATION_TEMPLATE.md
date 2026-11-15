# Workflow Observation & Ethnographic Shadowing Template

- **Document ID:** `DISC-TEMPLATE-WORKFLOW`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Purpose:** Standardized observational instrument for live shadowing and ethnographic study of industrial operational workflows.
- **Governing Protocol:** [Customer Discovery Strategy](CUSTOMER_DISCOVERY_STRATEGY.md), [Customer Evidence Register](CUSTOMER_EVIDENCE_REGISTER.md)

---

## 1. Observation Session Metadata

| Field                            | Description / Value                                                                                                                                                                                                    |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Observation ID**               | `OBS-YYYYMMDD-XX` (e.g., `OBS-20261120-01`)                                                                                                                                                                            |
| **Company Code / Anonymized ID** | `CUST-XX` (e.g., `CUST-AZTEC` or `CUST-INTEGRATOR-A`)                                                                                                                                                                  |
| **Customer Sub-Segment**         | [ ] Integrator (SEG-01) &nbsp; [ ] Instrumentation (SEG-02) &nbsp; [ ] Analyzers/SWAS (SEG-03) &nbsp; [ ] Panels (SEG-04) &nbsp; [ ] Software (SEG-05) &nbsp; [ ] Distributor (SEG-06) &nbsp; [ ] Service/AMC (SEG-07) |
| **Observer Name & Role**         | Name, Role (e.g., Lead Product Designer, Antigravity AI Observer)                                                                                                                                                      |
| **Subject Name & Role**          | Name / Title (e.g., Senior Estimation Engineer, Sales Manager)                                                                                                                                                         |
| **Date & Time of Observation**   | YYYY-MM-DD                                                                                                                                                                                                             | Start: HH:MM | End: HH:MM | Total Elapsed: X.X hours |
| **Observation Mode**             | [ ] Live In-Person Desk Shadowing &nbsp; [ ] Screen-Share Video Session &nbsp; [ ] Retrospective Project Walkthrough                                                                                                   |
| **Project / Deal Reference**     | Internal Project Code or Description (Sanitized)                                                                                                                                                                       |

---

## 2. Workflow Identification & Context

- **Workflow Name:** (e.g., _Technical RFQ Intake & Initial Sizing_, _Hierarchical BOM Assembly_, _Quotation Revision & Client Diffing_, _Margin Floor Approval Routing_, _Order-to-Engineering BOM Freezing_, _On-Site SAT Punch-List Signoff_)
- **Operational Lifecycle Stage:** Stage X of 20 (e.g., Stage 4: Quotation Formulation)
- **Primary Business Goal:** (What is the operator trying to achieve in this session?)
- **Trigger Event:** What event caused this workflow to begin? (e.g., _Customer sent email with 40-page tender specification and I/O Excel sheet_)
- **Initial Preconditions:** What must be true before this workflow can start? (e.g., _Customer account created, preliminary credit check cleared, technical feasibility confirmed_)

---

## 3. Structural Workflow Analysis

### 3.1 Actors & Role Boundaries

- **Primary Operator:** (Who is performing the hands-on work?)
- **Secondary / Supporting Actors:** (Who provides inputs, answers questions, or assists?)
- **Approval Authorities:** (Who has the power to sign off, reject, or mandate changes?)

### 3.2 Inputs & Source Artifacts Received

List all files, emails, physical prints, or chat messages used as inputs:

| Input ID  | Artifact Description             | Format (PDF, Excel, Email, Paper) | Source / Provider   | Completeness (1–5) | Quality & Legibility Issues Noted                       |
| :-------- | :------------------------------- | :-------------------------------- | :------------------ | :----------------: | :------------------------------------------------------ |
| **IN-01** | Client RFQ Tender Specification  | PDF (Unstructured)                | Client Procurement  |        3/5         | Missing voltage requirements; ambiguous I/O redundancy  |
| **IN-02** | Vendor Component Pricebook       | Excel / PDF                       | Siemens Distributor |        4/5         | List price current; discount factor requires phone call |
| **IN-03** | Historical Project BOM Reference | Excel (Legacy)                    | Internal Archive    |        3/5         | Obsolete PLC part numbers from 2022 project             |

---

## 4. Chronological Activity Log (Step-by-Step Observation)

Document every distinct action observed in real time, noting tools, interruptions, and operator verbalizations:

| Step # | Time (Elapsed) | Observed Action & Micro-Task                                                      | Tools / Systems Used                 | Friction / Delay / Verbal Commentary                                        |
| :----: | :------------: | :-------------------------------------------------------------------------------- | :----------------------------------- | :-------------------------------------------------------------------------- |
| **1**  | 00:00 – 00:15  | Opened client PDF; manually highlighted digital and analog I/O counts             | Adobe Acrobat Reader                 | _"The client split the I/O across three different tables in the appendix."_ |
| **2**  | 00:15 – 00:35  | Opened personal Excel template; manually typed channel counts into I/O tab        | Excel (`BOM_Template_v4_FINAL.xlsx`) | Re-checked counts twice due to formatting confusion.                        |
| **3**  | 00:35 – 00:55  | Sized PLC hardware: looked up CPU part number in vendor catalog PDF               | PDF Catalog + Browser Search         | Vendor catalog is 1,200 pages; used Ctrl+F repeatedly.                      |
| **4**  | 00:55 – 01:10  | Phone call to vendor sales engineer to confirm stock availability and discount    | Mobile Phone                         | Waited 15 minutes for vendor to return call with discount %.                |
| **5**  | 01:10 – 01:40  | Estimated panel wiring, enclosure sizing, and programming hours                   | Excel calculation formula            | Guesswork on engineering hours based on previous similar project.           |
| **6**  | 01:40 – 01:55  | Generated Word proposal document; copy-pasted line items from Excel               | Microsoft Word (`Quote_Doc.docx`)    | Column formatting broke during paste; spent 10 mins fixing tables.          |
| **7**  | 01:55 – 02:05  | Sent WhatsApp message to Managing Director requesting 4% margin discount approval | WhatsApp Web                         | Blocked: MD in meeting; quotation cannot be sent until approved.            |

---

## 5. Technology & Systems Landscape

Detail every software application, file storage, communication channel, and physical artifact utilized:

```mermaid
flowchart LR
    A["Email Client<br/>(Outlook/Gmail)"] --> B["Local/Shared Excel<br/>(BOM & Costing)"]
    B --> C["Word Document<br/>(Proposal Text)"]
    C --> D["WhatsApp / Phone<br/>(Informal Approval)"]
    D --> E["PDF Printer<br/>(Client Dispatch)"]
    E --> F["Tally / ERP<br/>(Post-Order Re-entry)"]
```

- **Systems Involved:** (e.g., Microsoft Excel, Microsoft Word, Outlook, WhatsApp Web, Adobe Acrobat, Tally Prime, Google Drive)
- **Data Islands:** Identify where data was manually copied between disconnected applications.
- **Shadow IT / Personal Utilities:** Did the operator use unmanaged personal scripts, personal Dropbox, or custom desktop macros?

---

## 6. Decisions, Gates & Human Approvals

- **Commercial / Technical Decisions Observed:** (e.g., Selecting Siemens S7-1500 vs. S7-1200; setting gross margin target at 24%; applying 8% buyout markup)
- **Approval Criteria Enforced:** (e.g., Margin $< 20\%$ requires Director sign-off; contract value $> \$50,000$ requires Technical Director review)
- **Approval Medium & Traceability:** How was approval requested and granted? (e.g., _WhatsApp voice note: "Go ahead with 22%"_ — zero auditable audit trail in the quote document)
- **Non-Negotiable Human Approval Requirements:** Where in this workflow **MUST** a human retain absolute veto authority? (e.g., _Final commercial margin release, non-standard warranty terms, contractual penalty clauses_)

---

## 7. Outputs, Deliverables & Handoffs

- **Outputs Produced:** (e.g., `Quotation_Rev0_Final.pdf`, `Internal_Costing_BOM.xlsx`, `Tender_Compliance_Sheet.xlsx`)
- **Downstream Recipient(s):** (e.g., Client Procurement Engineer, Internal Sales Manager)
- **Handoff Mechanism:** (e.g., Email attachment, shared server drop-folder, printed physical folder)
- **Handoff Friction & Ambiguity:** What context was lost during the handoff? (e.g., _The salesperson did not explain to the client that programming hours excluded weekend commissioning_)

---

## 8. Failure Modes, Exceptions & Rework

- **Exceptions Encountered:** (e.g., Client requested an obsolete sensor model; vendor stated 26-week lead time)
- **Rework & Scrappage Observed:** Did the operator have to throw away work and restart? How much time was lost? (e.g., _Excel formula broke in cell J45, corrupting margin rollup; spent 25 minutes debugging_)
- **Potential Errors Detected by Observer:** (e.g., _Operator forgot to add enclosure cooling fans to the BOM; would have resulted in \$450 unbudgeted cost during manufacturing_)

---

## 9. Quantitative Operational Baselines

| Metric                                                | Measured Baseline in this Session | Typical Historical Estimate (Reported) | Units                |
| :---------------------------------------------------- | :-------------------------------: | :------------------------------------: | :------------------- |
| **Active Operator Labor Time**                        |                                   |                                        | Hours / Minutes      |
| **Elapsed Clock Time (Start to Output)**              |                                   |                                        | Hours / Days         |
| **Idle Wait / Blocked Time**                          |                                   |                                        | Hours / Minutes      |
| **Number of Data Re-entry Events**                    |                                   |                                        | Discrete Instances   |
| **Number of Tool Switches**                           |                                   |                                        | Application Switches |
| **Number of Line Items Assembled**                    |                                   |                                        | BOM Line Items       |
| **Estimated Cost of Operator Labor for this Session** |                                   |                                        | \$ / Local Currency  |

---

## 10. Qualitative Assessment & Automation Opportunities

### 10.1 Business Impact of Current Friction

- **Margin Risk:** (e.g., High risk of margin erosion due to manual discount calculations)
- **Sales Velocity Impact:** (e.g., 48-hour delay in quote dispatch reduces win probability)
- **Employee Morale & Burnout:** (e.g., Operator expressed high frustration with manual table formatting in Word)

### 10.2 High-Value Automation Opportunities

- [ ] Automated I/O schedule ingestion and PLC rack sizing.
- [ ] Centralized catalog lookup with dynamic vendor discount matrices.
- [ ] 1-click proposal PDF generation directly from verified BOM data.
- [ ] In-app approval routing replacing informal WhatsApp threads.
- [ ] Automated revision diff generator highlighting line-item changes.

### 10.3 Invariant Trust & Security Boundaries

- What aspects of this workflow **must NOT be fully automated**?
  - _Rule 1:_ AI may propose catalog matches, but an engineer must confirm technical compatibility.
  - _Rule 2:_ System may calculate margins, but a designated authority must authorize bids below margin floor.
  - _Rule 3:_ Every revision increment must permanently lock the previous version.

---

_Template certified for ethnographic workflow shadowing — 2026-11-15._
