# Automora Customer Interview Guide: Non-Leading Discovery Protocol

- **Document ID:** `DISC-GUIDE-20261115`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Current Stage:** Planning & Research Design
- **Document Owner:** Product Discovery Lead & Antigravity AI
- **Effective Date:** 2026-11-15
- **Status:** `APPROVED (Planning Baseline)`
- **Governing Protocol:** [AGENTS.md](../../../AGENTS.md), [Customer Discovery Strategy](CUSTOMER_DISCOVERY_STRATEGY.md), [Task Lifecycle](../../11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md)

---

## 1. Interviewer Principles & The "Mom Test" Protocol

To guarantee that interviews produce unvarnished truth rather than polite compliments or imaginary feature requests, all interviewers must strictly adhere to the following principles:

1. **Talk About Their Life, Not Your Idea:** Never introduce Automora, mention our feature roadmap, or show product mockups during problem discovery.
2. **Ask About Past Specifics, Never Future Speculations:**
   - ❌ _Leading/Hypothetical:_ "Would an automated quotation tool help you quote faster?"
   - ✅ _Past/Empirical:_ "Walk me through the last quotation you sent out this week. When did the client enquiry arrive, and when did the final proposal leave your desk?"
3. **Talk About Concrete Artifacts and Money:**
   - ❌ _Leading/Vague:_ "Do quotation revisions cause problems?"
   - ✅ _Past/Empirical:_ "Can you open the folder for a recent project that had 3 or more revisions? What changed between Rev 0 and Rev 2, and what did that change cost you?"
4. **Listen For Strong Emotions & Workarounds:** When an interviewee mentions a custom spreadsheet they built, a late night spent fixing a BOM, or a deal lost due to slow response, lean in: _"Why did you have to build that spreadsheet yourself? What broke before you made it?"_
5. **Silence is a Feature:** Ask a concise question and remain silent for at least 5 seconds. Allow the interviewee to fill the silence with real operational details.

---

## 2. Interview Guide by Stakeholder Persona

```mermaid
flowchart TD
    MD["Managing Director / Founder<br/>(Macro Economics, Strategy, Profit Margins, Risk)"]
    Sales["Sales & Business Development<br/>(Lead Ingestion, Turnaround Time, Lost Deals)"]
    Est["Estimation & Quotations<br/>(BOM Sizing, Excel Models, Pricing Errors)"]
    Eng["Engineering & Design<br/>(Spec Handover, CAD/PLC Hours, Scope Creep)"]
    Proc["Procurement & Operations<br/>(Vendor Pricing, Lead Times, Cost Variance)"]
    Serv["Field Service & Commissioning<br/>(Site Punch-Lists, Handover, AMC Renewals)"]

    MD --- Sales --- Est --- Eng --- Proc --- Serv
```

---

### Section A: Managing Director / Founder / Business Owner

**Strategic Focus:** Macro economics, project profitability, margin leakage, cash flow, operational scalability, and software spending authority.

#### 1. Context & Business Model Baseline

- "How many active projects does your team execute in a typical month or quarter?"
- "What is your typical project value range—from smallest component supply to largest turnkey engineering system?"
- "What proportion of your revenue comes from hardware supply vs. control panel manufacturing vs. engineering programming vs. maintenance services?"

#### 2. Margin Visibility & Leakage

- "When you look at your completed projects over the last six months, what was your target gross margin at quotation time versus the actual margin realized at final handover?"
- "Think about the last project where the realized margin came in significantly lower than estimated. What happened between quotation and final sign-off?"
- "How do you currently know if a salesperson is offering an unapproved discount or cutting engineering hours to win a tender?"
- "How do you track whether commercial payment terms or warranty liabilities are reviewed before a bid is dispatched?"

#### 3. Operational Bottlenecks & Scale Constraints

- "What is currently the single biggest bottleneck that prevents your business from doubling its quotation output?"
- "If your sales team received 50 technical enquiries next week instead of 10, what would break first inside your company?"
- "How do you manage company memory when a senior estimation engineer or technical manager leaves the company?"

#### 4. Existing Software Spend & Budget Authority

- "What software tools do you currently pay for across sales, engineering, estimation, and accounting?"
- "What did you spend on your last ERP, CRM, or CAD software investment, and was it adopted or abandoned? Why?"
- "If an operational software tool demonstrably saved your senior engineers 5 hours per week each, what kind of monthly or annual investment would you consider reasonable?"

---

### Section B: Sales & Business Development Team

**Strategic Focus:** Lead ingestion, qualification speed, client responsiveness, quotation turnaround, revision cycles, and win/loss tracking.

#### 1. Lead Ingestion & Qualification Reality

- "Where did the last five customer enquiries on your desk originate (email, WhatsApp, phone, website, tender portal)?"
- "Walk me through how you log an incoming enquiry. Where does it get written down first?"
- "How do you decide whether an enquiry is worth quoting or should be rejected?"
- "Have you ever missed a tender submission deadline? Tell me about the most recent time that happened."

#### 2. Quotation Assembly & Turnaround Velocity

- "From the moment a customer sends you an RFQ, how long does it typically take to send back an official proposal? Walk me through the stages."
- "What is the fastest quotation you've sent recently, and what was the slowest? Why the difference?"
- "Which team members do you have to chase or wait for before you can finish a quotation?"

#### 3. Client Revisions & Negotiations

- "Think about a major proposal you submitted recently that underwent multiple revisions. What caused each revision?"
- "How did you show the customer what changed between Rev 0 and Rev 1?"
- "Have you ever accidentally quoted an old price or sent the wrong revision to a client? What was the outcome?"

#### 4. Follow-up Discipline & Win/Loss Data

- "How do you keep track of which quotes are awaiting customer feedback right now?"
- "What is your win rate on dispatched quotes, and how do you track why lost deals were lost?"
- "How often does a customer call you about a quote you sent three months ago, and how easily can you find the exact pricing you promised?"

---

### Section C: Estimation Engineers & Solutions Architects

**Strategic Focus:** Technical specification parsing, BOM construction, component lookup, labor hour estimation, spreadsheet models, and costing accuracy.

#### 1. Technical Sizing & Specification Parsing

- "When a client sends an enquiry with an equipment specification or I/O list, walk me through how you extract the required hardware."
- "What do you do when the client's specification is ambiguous or incomplete?"
- "How do you determine the required PLC chassis size, power supply wattage, and terminal block quantities?"

#### 2. BOM Assembly & Component Costing

- "Can you open the spreadsheet you use to build Bills of Materials? Show me how you calculated the pricing on a recent job."
- "Where do you look up component list prices and vendor discounts for brands like Siemens, Schneider, or Rockwell?"
- "How often do you find that a vendor pricebook in your spreadsheet is out of date? What happens when a price has increased by 15%?"
- "How do you calculate buyout items (enclosures, cables, third-party instruments) that aren't in your standard catalog?"

#### 3. Engineering Labor & Risk Estimation

- "How do you estimate software engineering hours for PLC programming, SCADA screen design, and site commissioning?"
- "Do you use a mathematical formula or an engineer's gut feel? When was the last time that estimate was wrong?"
- "How do you factor in contingency, transport, testing, and insurance costs?"

#### 4. Spreadsheet Maintenance & Error Frequency

- "Who built the current estimation spreadsheet template, and who is allowed to change its formulas?"
- "Have you ever discovered a broken formula, copy-paste error, or missing line item after a quotation was already dispatched? Walk me through what happened."

---

### Section D: Engineering & Technical Design Team

**Strategic Focus:** Quotation-to-project handover, scope clarity, engineering drawing generation, bill of materials discrepancies, and scope creep.

#### 1. Project Handover from Sales

- "Walk me through what happens the day a customer sends a formal Purchase Order for a project you estimated."
- "What exact files or documents does the sales engineer hand over to you?"
- "How often does the engineering team discover that what was sold cannot be built for the price quoted?"
- "Can you describe a recent project where sales promised a feature or delivery schedule that engineering couldn't deliver?"

#### 2. Detailed BOM Expansion & Component Selection

- "How do you convert the high-level quotation BOM into a manufacturing BOM for the panel workshop?"
- "Do you have to re-enter part numbers into CAD software or ERP, or is there an automated transfer?"
- "What happens when an engineer selects a slightly different part number during detailed design than what was quoted?"

#### 3. Change Order & Scope Creep Tracking

- "During panel assembly or software development, how do you handle customer change requests?"
- "How do you track whether engineering change requests are billed to the client or absorbed as internal losses?"

---

### Section E: Procurement & Operations Team

**Strategic Focus:** Vendor purchase orders, lead time tracking, vendor price variances, commodity price inflation, and workshop delivery schedules.

#### 1. Procurement Handover & PO Creation

- "When an order is confirmed, how do you receive the list of parts that need to be purchased?"
- "Do you re-type the bill of materials into your accounting or ERP software? How many line items was your largest recent order?"
- "How long does it take to create purchase orders for a complete automation project?"

#### 2. Price Variances & Margin Erosion

- "Think about a recent project where the actual purchase price from a vendor was higher than what was estimated in the quotation. Why did that happen?"
- "How do you alert the project manager or managing director when purchase prices exceed the estimated cost baseline?"
- "How do you manage vendor delivery delays for long-lead items (e.g., specialized VFDs or flowmeters)?"

---

### Section F: Field Service, Commissioning & AMC Teams

**Strategic Focus:** Site Acceptance Testing (SAT), punch-list resolution, warranty expiration tracking, emergency service dispatch, and AMC renewals.

#### 1. Field Handover & Site Commissioning

- "What documentation does the field commissioning engineer take to the customer site?"
- "When site changes are made (e.g., rewiring an I/O channel or modifying PLC code on site), how are those redlines transferred back to the head office?"
- "Walk me through how Site Acceptance Testing (SAT) is officially signed off by the customer."

#### 2. Warranty & Service Job Cards

- "When a customer calls with a breakdown during the warranty period, how do you verify if the failed component is covered under warranty?"
- "Where are field service job cards, technician travel hours, and replaced spare parts recorded?"

#### 3. Annual Maintenance Contract (AMC) Renewals

- "How do you know when an automation system's warranty is about to expire?"
- "Walk me through how an AMC proposal is generated and priced."
- "Have you ever lost an AMC renewal simply because nobody on your team remembered to reach out before the contract lapsed?"

---

## 3. Post-Interview Debrief & Synthesis Protocol

Within **2 hours** of completing each interview, the interviewer must complete the following debrief steps:

1. **Audio / Notes Sanitization:** Transcribe key quotes, anonymizing customer names or proprietary part pricing if requested.
2. **Fact vs. Opinion Classification:** Tag every statement using the [Customer Evidence Register](CUSTOMER_EVIDENCE_REGISTER.md) schema:
   - _Observed Fact_ vs. _Reported Fact_ vs. _Assumption_ vs. _Hypothetical Opinion_.
3. **Artifact Cataloging:** Store sanitized sample files (spreadsheets, quotation PDFs, job cards) in `docs/01-requirements/customer-discovery/artifacts/` with unique IDs.
4. **Disconfirming Evidence Flagging:** Explicitly highlight any statement or artifact that contradicts Automora's existing roadmap or technical architecture.
5. **Scorecard Entry:** Record observed problem severity metrics into the [Problem Validation Scorecard](PROBLEM_VALIDATION_SCORECARD.md).

---

_Document certified by Product Discovery Workstream Lead — 2026-11-15._
