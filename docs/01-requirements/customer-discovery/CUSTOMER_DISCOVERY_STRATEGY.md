# Automora Customer Discovery Strategy & Market Validation Framework

- **Document ID:** `DISC-STRATEGY-20261115`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Current Stage:** Planning & Research Design
- **Document Owner:** Product Discovery Lead & Antigravity AI
- **Effective Date:** 2026-11-15
- **Status:** `APPROVED (Planning Baseline)`
- **Governing Protocol:** [AGENTS.md](../../../AGENTS.md), [Master Development Plan](../../11-ai-development/MASTER_DEVELOPMENT_PLAN.md), [Task Lifecycle](../../11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md)

---

## 1. Executive Summary & Problem Framing

Automora is conceived as **"The Operating System for Industrial Businesses"**, targeting the complex operational workflows of industrial automation system integrators, electrical panel manufacturers, instrumentation distributors, and engineering service providers.

While the engineering team has successfully built and verified core technical capabilities (multi-tenancy, CRM models, technical enquiry intake, hierarchical BOM estimation, banker's rounding financial math, and quotation version immutability), **technical correctness does not equal validated market demand**.

The purpose of this Customer Discovery Strategy is to institute a rigorous, evidence-based research process to answer five foundational questions before committing engineering resources to subsequent commercial modules:

```mermaid
flowchart TD
    Q1["1. Real-World Problem Existence<br/>Do industrial businesses actually suffer from the operational frictions we assume?"] --> Q2["2. Workflow Friction Mapping<br/>Which exact operational stages create the greatest bottlenecks and margin losses?"]
    Q2 --> Q3["3. Workaround Audit<br/>How do businesses currently cope using spreadsheets, WhatsApp, and generic ERPs?"]
    Q3 --> Q4["4. Commercial Urgency & WTP<br/>Are these problems frequent and costly enough to justify purchasing a dedicated vertical SaaS?"]
    Q4 --> Q5["5. Strategic Entry Point<br/>Which single customer sub-segment and initial workflow should be Automora's beachhead?"]
```

> [!CRITICAL]
> **Core Discovery Directive:**  
> The existing product roadmap is a set of **untested hypotheses**, not validated customer requirements. AZtec Automation Solutions is a candidate design partner, not a representative proxy for the entire market. All findings must be supported by empirical evidence, documented artifacts, and observable behaviors.

---

## 2. Core Discovery Objectives

The customer discovery workstream (`DISC-001`) must achieve the following specific objectives:

1. **Test Core Operational Hypotheses:** Rigorously validate or invalidate the 7 core operational friction hypotheses regarding lead handling, quotation turnaround, revision management, approval communication, data duplication, project handover, and commissioning tracking.
2. **Quantify the Cost of Inaction (COI):** Establish empirical baselines for:
   - Engineer and sales hours spent per quotation and revision.
   - Cycle time from RFQ receipt to official quotation dispatch.
   - Margin erosion resulting from estimation errors, unallocated discounts, or outdated vendor pricing.
   - Cost of internal rework during assembly and site commissioning caused by quotation specification mismatches.
3. **Map the As-Is Workflow Landscape:** Document the real-world operational journey (tools, physical handoffs, informal channels, approval gates) across distinct industrial segments.
4. **Identify the Wedge / Entry-Point Workflow:** Determine the single highest-urgency workflow where Automora can deliver immediate, measurable ROI (10x better than existing workarounds) to secure initial adoption.
5. **Establish Commercial Willingness-to-Pay (WTP):** Gather concrete behavioral evidence of software purchasing authority, existing operational tool budgets, and switching willingness.

---

## 3. Target Customer Profiles & Segmentation Taxonomy

The industrial automation market in **India** (the primary discovery geography) is highly fragmented, encompassing businesses with radically different operating models, cost structures, and technical deliverables. Automora evaluates seven distinct sub-segments across standardized Indian Rupee (INR) turnover tiers:

### 3.1 Initial Geographic Focus: India

**India** is designated as the primary initial discovery geography based on:

1. Direct accessibility to reference customer AZtec Automation Solutions.
2. High concentration of mature automation system integration and panel fabrication clusters (e.g., Pune / Pimpri-Chinchwad, Ahmedabad / Vadodara, Chennai / Sriperumbudur, NCR / Faridabad, and Bengaluru).
3. Common operational, tax (GST), and accounting (Tally) infrastructure across regional integrators.

### 3.2 Indian Industrial Automation Segments & Segment-Specific Revenue Envelopes

> [!NOTE]
> **Tripartite Revenue Framework: Clarifying Turnover Ranges Across Documents:**
>
> To eliminate any ambiguity between high-level market positioning and empirical field research, Automora establishes a strict tripartite revenue distinction:
>
> 1. **Long-Term Ideal Customer Profile (ICP) Scope ([TARGET_CUSTOMERS.md](../../00-introduction/TARGET_CUSTOMERS.md)):** Defines Automora's hypothesized addressable commercial market across India (**₹10 Crore to ₹500 Crore** turnover). This is a broad strategic planning assumption, **not a customer eligibility gate** or research barrier.
> 2. **Segment-Specific Typical Revenue Envelopes (Table Below):** Reflects the real-world economic profile and capital intensity of businesses operating within each specific sub-segment in India. For instance, software engineering houses (`SEG-05`) typically generate ₹3 Cr – ₹25 Cr with high gross margins, whereas equipment distributors (`SEG-06`) pass through heavy hardware volumes reaching ₹15 Cr – ₹150 Cr on thin distribution margins.
> 3. **Discovery Research Sampling Cohorts ([Section 6.1](#61-sample-stratification-criteria-indian-market-context)):** Defines the empirical stratification brackets (Cohort A: `< ₹5 Cr`; Cohort B: `₹5 Cr – ₹50 Cr`; Cohort C: `₹50 Cr – ₹150 Cr`) used to test whether workflow friction scales with company size.
> 4. **Commercial Customer Eligibility:** Broad and non-restrictive during discovery. Any business engineering panels, configuring multi-line bills of materials, or integrating automation systems is eligible for discovery and eventual software adoption, regardless of arbitrary turnover thresholds.

| Segment ID | Industry Sub-Segment                                             | Primary Deliverables                                                                                    | Typical Turnover (INR) & Headcount                 | Dominant Cost Driver                                        | Key Workflow Hypothesis (Unverified)                                                               |
| :--------- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------------------------------------------------- | :---------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **SEG-01** | **Industrial Automation System Integrators**                     | Turnkey control systems, PLC/SCADA programming, integrated panels, field commissioning                  | ₹10 Cr – ₹100 Cr turnover<br/>20–120 employees     | Engineering software hours + volatile hardware buyouts      | Sizing software hours is guesswork; quotation revisions cause engineering handoff disconnects.     |
| **SEG-02** | **Process Instrumentation Suppliers & Distributors**             | Flowmeters, pressure/temp transmitters, valves, analytical sensors, calibration certs                   | ₹5 Cr – ₹50 Cr turnover<br/>10–50 employees        | Vendor buyout discounts + import logistics                  | High-volume RFQs with short deadlines; manual margin calculations against changing OEM pricebooks. |
| **SEG-03** | **Industrial Analyzer System Integrators (SWAS / CEMS)**         | Steam & Water Analysis Systems (SWAS), Continuous Emission Monitoring (CEMS), sample conditioning racks | ₹15 Cr – ₹120 Cr turnover<br/>25–150 employees     | Engineered mechanical piping + specialized sensor analyzers | Complex, highly customized tender BOMs; multiple revisions during EPC technical bid evaluations.   |
| **SEG-04** | **Electrical Control Panel Manufacturers & Switchgear Builders** | MCC, PCC, VFD panels, PLC control desks, sheet-metal enclosures                                         | ₹10 Cr – ₹80 Cr turnover<br/>20–150 employees      | Sheet metal commodities + copper busbars + switchgear       | Raw material price volatility; estimation is disconnected from live workshop fabrication costs.    |
| **SEG-05** | **PLC / SCADA Solution Providers & Software Houses**             | Specialized software licenses, DCS migrations, OT cybersecurity, MES interfaces                         | ₹3 Cr – ₹25 Cr turnover<br/>10–40 employees        | Senior programmer billable rates                            | Pure service quotation; tracking unbilled scope creep and change requests during commissioning.    |
| **SEG-06** | **Industrial Equipment & Component Distributors**                | Drives, motors, pneumatics, sensors, power supplies (distribution & trade)                              | ₹15 Cr – ₹150 Cr turnover<br/>15–80 employees      | Inventory carrying cost + vendor rebates                    | Rapid quotation turnaround; complex multi-tier discount negotiations with EPC contractors.         |
| **SEG-07** | **Installation, Field Commissioning & AMC Providers**            | On-site cabling, loop checking, cold/hot commissioning, preventive maintenance, AMCs                    | ₹3 Cr – ₹30 Cr turnover<br/>15–100 field engineers | Field technician travel + overtime labor                    | Tracking warranty expirations, preventive maintenance schedules, and field punch-list signoffs.    |

### 3.3 Multi-Dimensional Operational Complexity Vectors (Beyond Pure Revenue)

In industrial automation, annual turnover alone is an unreliable proxy for operational complexity:

- An **equipment distributor** doing ₹60 Cr turnover in pass-through Siemens VFDs may operate with only 12 employees, a flat product pricebook, and minimal estimation friction.
- A **turnkey system integrator** doing ₹12 Cr turnover may employ 45 engineers building 100% custom PLC/SCADA architectures, wrestling with extreme multi-disciplinary BOM complexity, dynamic labor estimations, and frequent revision disputes.

Discovery compares businesses across **five operational complexity vectors**:

1. **Pass-Through Hardware vs Value-Add Engineering Ratio:** High pass-through hardware behaves like wholesale trade; high engineering/panel fabrication introduces acute quotation estimation and revision risks.
2. **Standard Product vs Engineered-to-Order (ETO) Ratio:** Repeat catalog builds have low estimation friction; 100% custom engineered panels require continuous, multi-iteration sizing.
3. **Monthly RFQ Volume & Line-Item Density:** 5 tender bids per month with 500 line items each requires radically different workflows than 80 rapid quotes with 4 line items each.
4. **Dedicated Technical Headcount:** Number of specialized estimation engineers, software programmers, panel designers, and commissioning engineers.
5. **In-House vs Outsourced Fabrication Dependency:** Self-owned sheet-metal and wiring workshops versus third-party panel fabrication contract shops.

---

## 4. Segment Prioritization Methodology

### 4.1 Strict Separation: Initial Research Sequencing vs. Validated Market Attractiveness

> [!WARNING]
> **Governance Invariant on Market Validation:**  
> **Zero industrial segments are currently validated as commercially attractive, viable, or ready for software adoption.** Prioritizing certain segments reflects a strategic hypothesis to structure initial _research sequencing_, NOT a proven business conclusion. Under no circumstances should planning documents cite initial prioritization as evidence of customer demand.

To avoid spreading discovery resources across seven disparate industries simultaneously, Automora applies a 5-dimension Segment Attractiveness Index (SAI) to determine **which segment to investigate first**:

```mermaid
flowchart LR
    S1["1. Workflow Pain Intensity (30%)"] --> Score["Segment Attractiveness Index (SAI)"]
    S2["2. Willingness & Ability to Pay (25%)"] --> Score
    S3["3. Market Accessibility & Sales Cycle (20%)"] --> Score
    S4["4. Automora Existing Fit (15%)"] --> Score
    S5["5. Strategic Expansion Leverage (10%)"] --> Score
    Score --> Decision{"Initial Research Sequencing"}
```

### 4.2 Prioritization Evaluation Dimensions (Research Sequencing Criteria)

1. **Workflow Pain Intensity (Weight: 30%):** Does the operational problem result in direct margin erosion, lost bids, or contractual liquidated damages?
2. **Willingness & Ability to Pay (Weight: 25%):** Does the business owner control an operational software budget? Is the business sufficiently profitable to afford recurring SaaS subscriptions (₹15,000–₹60,000/month)?
3. **Market Accessibility & Sales Cycle Velocity (Weight: 20%):** Can Automora access business owners directly without navigating multi-tier corporate IT procurement committees?
4. **Current Architectural Fit (Weight: 15%):** How closely does Automora's existing codebase (Phases 1–3: Organization, CRM, Enquiries, Catalog, Suppliers, Quotations) match the segment's core operational entities?
5. **Strategic Expansion Leverage (Weight: 10%):** Does capturing this segment provide downstream leverage to expand into adjacent stages (Procurement, Panel Assembly, Site Commissioning, AMC)?

### 4.3 Assumptions and Risks Behind Prioritizing SEG-01 and SEG-04

Automora sequences initial customer discovery around **`SEG-01` (Industrial Automation System Integrators)** and **`SEG-04` (Electrical Control Panel Manufacturers)** based on three explicit assumptions:

- **Assumption 1 (Dual BOM Complexity):** These segments combine physical hardware buyouts (PLCs, switchgear, sheet metal) with engineering labor (software development, wiring labor, testing hours). This dual-nature BOM theoretically represents the highest calculation friction and margin risk.
- **Assumption 2 (Frequent Technical Revisions):** System integrators and panel builders operate between fluctuating OEM prices and demanding EPC client specifications, theoretically generating 2–5 revisions per tender.
- **Assumption 3 (Commercial Deal Size):** Average project values (₹10 Lakh to ₹2 Crore) provide sufficient gross margin dollars to justify software investment.

**Known Risks & Falsification Triggers of this Prioritization:**

- _Risk A (Heterogeneity & Custom Habit):_ Integrators may have entrenched, bespoke Excel workbooks that resist any standardized data model. If discovery reveals that integrators refuse to adapt to a structured schema, research priority immediately pivots to high-volume distribution (`SEG-02`).
- _Risk B (Low Willingness to Pay):_ Indian SMB integrators may treat engineering estimation labor as a cheap fixed overhead rather than an expensive problem worth solving with SaaS software.
- _Falsification Condition:_ If 4 out of the first 5 interviewed integrators demonstrate $< 2$ hours spent on quotation assembly, or report zero lost deals from spreadsheet errors, **SEG-01/SEG-04 prioritization is rejected** and research pivots to `SEG-02` (Process Instrumentation).

---

## 5. Key Assumptions & Leap-of-Faith Hypotheses

> [!IMPORTANT]
> **Hypothesis Integrity Mandate:**  
> All numerical figures cited below (e.g., 15%–30% enquiry loss, 4–12 hours preparation, 2–5 revisions, 30% data re-entry waste) are **UNVERIFIED SPECULATIVE HYPOTHESES** formulated to establish falsifiable targets for customer discovery. They must **never** be cited as established industry benchmarks or validated market facts.

```mermaid
flowchart TD
    H1["H1: Lead Intake & Follow-ups are Leaky"] --> Loss1["Hypothesized Impact: Deals lost through lack of follow-up"]
    H2["H2: Quotations Require Repetitive Manual Assembly"] --> Loss2["Hypothesized Impact: 4–12 hours spent per bid"]
    H3["H3: Revisions Cause Administrative Chaos"] --> Loss3["Hypothesized Impact: Quoting wrong specs, legal disputes"]
    H4["H4: Approvals Depend on Informal WhatsApp/Email"] --> Loss4["Hypothesized Impact: Below-margin bids dispatched"]
    H5["H5: Data Duplication Across 4+ Fragmented Tools"] --> Loss5["Hypothesized Impact: 30% time wasted re-typing data"]
    H6["H6: Order Handover to Procurement/Engineering Fails"] --> Loss6["Hypothesized Impact: Quoted margins erode during execution"]
    H7["H7: Commissioning & AMC Documentation is Unmaintained"] --> Loss7["Hypothesized Impact: Lost renewal revenue, unpaid claims"]
```

### Detailed Hypothesis Breakdown, Measurement Protocols & Falsification Criteria

#### Hypothesis 1: Lead Ingestion & Qualification Friction

- **Hypothesis Statement:** Industrial businesses lose an estimated 15%–30% of potential enquiries because incoming leads (email, phone, WhatsApp, distributor RFQ portals) are tracked in personal notebooks or spreadsheets without systematic follow-up reminders.
- **Measurement Protocol:**
  1. Inspect 30 consecutive chronological enquiry emails / messages received across 3 sales engineers.
  2. Cross-reference each with the formal quotation log.
  3. Calculate empirical drop-off ratio: $\text{Drop-off \%} = \frac{\text{Enquiries with zero follow-up or quotation}}{\text{Total qualified enquiries received}} \times 100$.
- **Contradictory Evidence Indicators:**
  - Integrator maintains a functioning CRM (Zoho, HubSpot, Salesforce) with daily management reviews.
  - Sales engineers report an enquiry volume $< 4$ per month where every deal is actively pursued.
- **Falsification Condition:** If measured enquiry drop-off due to lack of tracking is $< 5\%$, or if businesses report zero lost deals from tracking failures, **H1 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Test whether enquiry leakage due to unorganized tracking creates material commercial loss justifying dedicated lead intake software.
  - _Affecting Complexity Variables:_ Monthly enquiry volume (5 vs 100); lead channel fragmentation (emails, WhatsApp, phone, OEM portal); dedicated sales coordinator presence; deal cycle length.
  - _Statistical Aggregation Level:_ Median drop-off rate measured across businesses within Cohort B (Mid-Size Integrators receiving $\ge 15$ enquiries/month), evaluated independently per company rather than pooling with low-volume boutique firms.
  - _Risk of Premature Rejection:_ In low-volume, high-value custom ETO shops (e.g. 2 bids/month), every enquiry is memorable and managed directly by the founder with 0% drop-off; calculating a simple arithmetic mean across low-volume and mid-volume firms would pull the aggregate drop-off below 5%, falsely invalidating H1 despite severe lead leakage in active sales teams.

#### Hypothesis 2: Repetitive & Error-Prone Quotation Preparation

- **Hypothesis Statement:** Estimation engineers spend an estimated 4 to 12 active hours assembling each quotation in Excel, repeatedly copy-pasting part numbers, manually looking up PDF vendor pricebooks, and guessing labor hours, resulting in frequent mathematical errors and delayed proposal turnaround.
- **Measurement Protocol:**
  1. Live stopwatch and video-recorded desk shadowing of at least 3 quotation assembly sessions from RFQ receipt to draft proposal.
  2. Measure active engineer labor time vs idle wait time.
  3. Audit 15 historical quotation spreadsheets; inspect formula links, broken cells, and manual overrides.
- **Contradictory Evidence Indicators:**
  - Integrator utilizes pre-configured, standardized BOM assemblies that generate proposals in $< 30$ minutes.
  - Estimation engineers express high satisfaction with Excel and report $< 1$ calculation error per year.
- **Falsification Condition:** If active quotation assembly labor time averages $< 60$ minutes across bids, or if estimation errors occur in $< 2\%$ of audited historical quotations, **H2 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Determine whether quotation estimation represents a critical engineering labor bottleneck with high error rates that justify a specialized hierarchical BOM calculator.
  - _Affecting Complexity Variables:_ Standard catalog vs. Engineered-to-Order (ETO) ratio; BOM line-item count (10 lines vs 500 lines); multi-disciplinary scope (PLC/SCADA + switchgear + mechanical piping + site cabling); volatile component pricing volatility.
  - _Statistical Aggregation Level:_ Median active engineer assembly time calculated strictly on custom Engineered-to-Order (ETO) bids ($> 25$ unique line items) within each audited firm, rather than a pooled arithmetic mean across all quote types.
  - _Risk of Premature Rejection:_ If simple repeat spare parts quotes or standard direct-on-line motor starter panels (which take 15–20 minutes in Excel) are averaged together with 400-line DCS tenders (which take 8–14 hours), the pooled mean will be dragged down below 60 minutes, prematurely rejecting H2 and obscuring the massive labor bottleneck on complex bids.

#### Hypothesis 3: Quotation Revision Administrative Overhead & Version Confusion

- **Hypothesis Statement:** Industrial quotations undergo an estimated average of 2 to 5 technical revisions (`Rev 0` → `Rev 3+`) driven by client scope adjustments. Versioning in Excel/Word leads to accidental overwriting of pricing, loss of structural diff visibility, and disputes over which revision was accepted.
- **Measurement Protocol:**
  1. Audit project archive folders for 20 completed projects (10 won, 10 lost).
  2. Count the exact distribution of revision files (`_v0`, `_v1`, `_v2`, `_final`, `_final_revised`).
  3. Compare line items between consecutive revisions to measure what changed (hardware, discounts, terms).
- **Contradictory Evidence Indicators:**
  - $> 75\%$ of dispatched quotations are accepted at `Rev 0` without commercial or technical changes.
  - Strict folder permissions and PDF naming conventions completely eliminate revision disputes.
- **Falsification Condition:** If average revision count across projects is $\le 1.2$, or if zero commercial disputes or pricing errors occurred due to revision confusion across 20 audited projects, **H3 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Validate whether iterative technical scope adjustments cause version drift, pricing errors, and commercial disputes that require immutable versioning and revision diffing.
  - _Affecting Complexity Variables:_ Customer procurement profile (EPC contractor vs end-user plant vs small OEM); tender bidding phase (budgetary enquiry vs firm techno-commercial negotiation); engineering scope fluidity.
  - _Statistical Aggregation Level:_ Median revision count computed across won and contracted projects (specifically excluding abandoned budgetary inquiries) across audited historical project folders.
  - _Risk of Premature Rejection:_ Up to 50% of incoming enquiries are budgetary "price checks" that are abandoned at Rev 0 without negotiations; including abandoned budgetary quotes in a global average would skew the metric toward 1.0 revision, falsely disproving the severe 3–6 revision cycle that occurs on real, contracted industrial projects.

#### Hypothesis 4: Informal & Ungoverned Commercial Approvals

- **Hypothesis Statement:** Commercial discount approvals and margin floor exceptions are communicated informally over WhatsApp, phone calls, or verbal hallway discussions, resulting in proposals dispatched below target gross margins without managing director visibility.
- **Measurement Protocol:**
  1. Audit 15 quotation sign-offs against actual email/WhatsApp communication records.
  2. Compare quoted gross margin % against company target margin floors.
  3. Interview managing directors on instances where they discovered below-margin quotes post-dispatch.
- **Contradictory Evidence Indicators:**
  - Managing Director Personally quotes and signs every proposal.
  - A formal ERP workflow or strict gatekeeper policy blocks quote generation without signed authorization.
- **Falsification Condition:** If 100% of quotes are personally reviewed by the owner prior to dispatch, or if below-margin quote dispatch occurs in $0\%$ of audited cases, **H4 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Confirm whether informal discount communication (WhatsApp/hallway) causes quotes to be dispatched below minimum margin floors without executive visibility, justifying a formal approval matrix engine.
  - _Affecting Complexity Variables:_ Organizational management structure (sole-proprietor owner-estimator vs delegated multi-tier sales hierarchy); geographic dispersion (single-office vs branch offices); commercial discount delegation authority.
  - _Statistical Aggregation Level:_ Evaluated specifically within firms employing $\ge 2$ sales or estimation engineers (Cohorts B and C), measured per business rather than aggregated with owner-operated boutique shops.
  - _Risk of Premature Rejection:_ In boutique firms ($< ₹5$ Cr) where the founder personally estimates, prices, and signs every quote at a single desk, below-margin dispatch is 0%; evaluating single-owner firms would prematurely reject H4, ignoring the margin leakage that reliably emerges the moment an owner delegates pricing to employed sales engineers.

#### Hypothesis 5: Severe Data Duplication Across Disconnected Tools

- **Hypothesis Statement:** Critical project information is manually re-typed an estimated four times across its lifecycle: (1) Enquiry spec sheet, (2) Estimation Excel BOM, (3) Word quotation document, and (4) Accounting software (Tally Prime) upon order receipt, consuming up to 30% of engineering/administrative time.
- **Measurement Protocol:**
  1. Count discrete keystrokes and data re-entry fields across 5 won orders being transferred into Tally.
  2. Measure elapsed minutes spent re-entering BOM line items, tax rates, and customer addresses.
  3. Identify discrepancies between the quotation PDF and the resulting Tally sales order.
- **Contradictory Evidence Indicators:**
  - Automated XML/Excel import tools already connect estimation sheets directly to Tally.
  - Sales orders contain only 1–3 summary line items, making manual re-entry take $< 5$ minutes.
- **Falsification Condition:** If total administrative re-entry time across a project lifecycle takes $< 20$ minutes total and introduces zero data entry errors, **H5 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Assess the productivity drain and transcription error rate caused by manually re-typing project data across enquiry logs, Excel BOMs, Word proposals, and Tally Prime.
  - _Affecting Complexity Variables:_ BOM line-item granularity; accounting entry depth (summary service order vs itemized inventory tracking); presence of custom Excel-to-Tally XML scripts; ERP vs Tally usage.
  - _Statistical Aggregation Level:_ Median cumulative re-entry time measured across itemized hardware projects ($> 15$ lines) from quotation acceptance through Tally sales order creation and purchase order release.
  - _Risk of Premature Rejection:_ If an accounting department enters customer orders into Tally as a single lump-sum line item (e.g., "Automation System as per PO #101 — ₹45,00,000"), re-entry takes only 2 minutes; this superficially appears efficient but pushes data duplication downstream to purchasing and engineering, who must re-enter all 200 items into supplier purchase orders. Evaluating only the Tally sales order creation creates a false negative.

#### Hypothesis 6: Broken Handover from Sales to Procurement & Engineering

- **Hypothesis Statement:** When a customer issues a Purchase Order, the quoted BOM is not cleanly transferred to engineering and procurement, leading procurement to buy components at different prices or specifications than estimated, eroding project margins.
- **Measurement Protocol:**
  1. Compare the line-item BOM in the accepted quotation against actual vendor POs for 5 completed projects.
  2. Measure price variance ($\Delta \text{Cost} = \text{Actual Purchase Price} - \text{Estimated Quoted Cost}$).
  3. Interview project managers regarding component rework or wrong parts ordered due to handover ambiguity.
- **Contradictory Evidence Indicators:**
  - Engineering leads attend all estimation reviews and sign off on BOMs prior to quotation dispatch.
  - Vendor prices are contractually locked with suppliers before quotes are submitted.
- **Falsification Condition:** If cost variance between quoted BOM and actual procurement is $< 2\%$ across audited projects, **H6 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Measure margin erosion caused by disconnects between what sales estimated and what procurement buys, validating the necessity of quotation-to-procurement BOM freezing.
  - _Affecting Complexity Variables:_ Execution cycle length (30-day quick turnaround vs 9-month turnkey project); component price volatility (copper, sheet metal, semiconductors); formal Engineering Change Order (ECO) discipline.
  - _Statistical Aggregation Level:_ Mean cost variance calculated on executed projects with lead times $> 60$ days, normalized to exclude client-authorized scope additions and engineering change orders.
  - _Risk of Premature Rejection:_ In rapid off-the-shelf component supply or short-turnaround panels where components are purchased within 48 hours of quote acceptance, cost variance is $\sim 0\%$; sampling only short-cycle jobs would mask the severe margin erosion that occurs on 3–9 month engineered projects where vendor prices escalate and specifications drift.

#### Hypothesis 7: Commissioning, Punch-Lists & AMC Data Black Hole

- **Hypothesis Statement:** Once hardware is delivered to the site, commissioning punch-lists and site modifications are recorded on paper or WhatsApp. Post-warranty AMC renewals are forgotten, causing businesses to lose high-margin recurring service revenue.
- **Measurement Protocol:**
  1. Review 12 months of completed project warranty expiration dates across 2 integrators.
  2. Measure what percentage of expiring warranties were actively solicited for an Annual Maintenance Contract.
  3. Calculate lost AMC revenue: $\text{Lost Revenue} = \text{Unsolicited Contracts} \times \text{Average AMC Value}$.
- **Contradictory Evidence Indicators:**
  - Integrator does not offer AMC services (hardware/project supply only; client end-user handles maintenance).
  - Dedicated service CRM actively alerts service coordinators 60 days prior to warranty expiration.
- **Falsification Condition:** If AMC services account for $< 3\%$ of total business revenue or if $> 80\%$ of warranty expirations are already successfully renewed via existing calendar alerts, **H7 is invalidated**.
- **Falsification Threshold Safeguards:**
  - _Threshold Purpose:_ Verify whether post-commissioning handover and warranty tracking constitute a significant uncaptured recurring revenue opportunity.
  - _Affecting Complexity Variables:_ Business model (product trading vs turnkey EPC vs specialized maintenance); client maintenance capability (end-user plant team vs outsourced); SLA contract structure.
  - _Statistical Aggregation Level:_ Evaluated strictly within turnkey system integrators and service providers (SEG-01, SEG-03, SEG-07) with an active installed base, measured as the percentage of expired warranties converted to AMCs.
  - _Risk of Premature Rejection:_ Testing H7 on panel builders (SEG-04) or equipment distributors (SEG-06) who provide factory fabrication/supply without site service contracts would show 0% AMC revenue; treating that as proof that AMC management is unimportant would falsely dismiss a primary revenue stream for turnkey system integrators.

---

## 6. Interview Sampling Strategy

To establish market-wide validity rather than building custom software for a single company, the discovery program will sample **8 to 10 independent industrial automation businesses in India**:

```mermaid
pie title Discovery Sample Composition (8-10 Target Businesses in India)
    "System Integrators (SEG-01)" : 3
    "Panel Manufacturers (SEG-04)" : 2
    "Instrumentation Suppliers (SEG-02)" : 2
    "Analyzer Systems / SWAS (SEG-03)" : 1
    "AMC & Service Providers (SEG-07)" : 1
```

### 6.1 Sample Stratification Criteria (Indian Market Context)

1. **Company Size (Turnover in INR & Headcount):**
   - 2 Boutique Integrators: **< ₹5 Crore** turnover (10–20 personnel).
   - 5 Small to Mid-Size Integrators / Panel Builders: **₹5 Crore – ₹50 Crore** turnover (20–80 personnel).
   - 2 Upper Mid-Market Automation Leaders: **₹50 Crore – ₹150 Crore** turnover (80–250 personnel).
2. **Regional Industrial Manufacturing Clusters (India):**
   - Western Belt: Pune / Pimpri-Chinchwad (Automotive, Engineering), Ahmedabad / Vadodara (Chemical, Pharma).
   - Southern Belt: Chennai / Sriperumbudur (Automotive, Heavy Machinery), Bengaluru (High-Tech, Electronics).
   - Northern Belt: NCR / Faridabad / Gurgaon (Packaging, General Manufacturing).
3. **Vendor Ecosystem Diversity:**
   - Authorized Solution Partners for global Tier 1 OEMs (Siemens, Rockwell Automation, Schneider Electric, ABB).
   - Multi-brand independent system integrators.

### 6.2 The Role of AZtec Automation Solutions

- **Design Partner Candidate #1:** AZtec will serve as the initial candidate for deep ethnographic shadowing and interview prototyping.
- **Strict Guardrail:** AZtec's input will count as **one sample data point** ($N=1$). Under no circumstances will AZtec's unique operational preferences, nomenclature, or organograms be treated as industry standards without verification across at least 3 independent peer businesses.

---

## 7. Evidence Collection Methodology & Hierarchy

Discovery findings must be grounded in observable facts. Automora adopts a strict **Evidence Hierarchy**:

```mermaid
flowchart TD
    Tier1["Tier 1 (Highest Confidence): Audited Historical Artifacts<br/>(Real quotation spreadsheets, revision diffs, WhatsApp chat logs, Tally entries)"]
    Tier2["Tier 2 (High Confidence): Direct Observational Shadowing<br/>(Watching an engineer assemble a real BOM in real time)"]
    Tier3["Tier 3 (Moderate Confidence): Customer-Reported Past Specifics<br/>('On the NTPC project last month, we had 4 revisions and lost $3,200')"]
    Tier4["Tier 4 (Low Confidence / Unvalidated): General Statements & Opinions<br/>('We usually respond to quotes quickly')"]
    Tier5["Tier 5 (Zero Value / Toxic): Hypothetical Commitments<br/>('If you build an AI quotation tool, we would definitely buy it')"]

    Tier1 --> Pass["Validates Problem"]
    Tier2 --> Pass
    Tier3 --> Pass
    Tier4 --> Reject["Requires Artifact Corroboration"]
    Tier5 --> Reject
```

### Investigation Modes

1. **Retrospective Project Autopsies:** Reviewing 3 recently closed projects (1 won, 1 lost, 1 executed with low margin) from start to finish.
2. **Live Workflow Shadowing:** Sitting with an estimation engineer while they prepare a live quotation from an incoming customer RFQ.
3. **Artifact Audit:** Collecting sanitized sample documents:
   - Incoming client enquiry spec sheets.
   - Internal estimation spreadsheets with formulas.
   - Dispatched quotation PDFs (`Rev 0`, `Rev 1`, `Rev 2`).
   - Customer purchase orders and internal handover job cards.

### 7.1 The 7-Tier Willingness-to-Pay (WTP) Commitment Ladder

A critical methodological failure in B2B customer discovery is conflating general IT spending with willingness to purchase a new vertical SaaS. In India, virtually every industrial business pays for Tally Prime and Microsoft Office; this proves baseline IT literacy and statutory GST compliance, **NOT** willingness to pay for quotation automation.

Automora enforces a rigorous **7-Tier WTP Commitment Ladder**:

| Tier       | WTP Commitment Stage                                 | Nature of Evidence                                                                                                                                                                                                                   | Evidentiary Value & Governance Rule                                                                                                                                                  |
| :--------- | :--------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tier 0** | **Non-Committal Verbal Interest**                    | Statements such as: _"Sounds great"_, _"We would definitely use this"_, _"₹25,000/month is reasonable"_.                                                                                                                             | **Zero Evidentiary Value (Rejected).** Courtesy bias and hypothetical enthusiasm carry no predictive validity.                                                                       |
| **Tier 1** | **Historical General Software Expenditure**          | Invoices for statutory or horizontal tools (e.g., Tally Prime, MS Office 365, basic AutoCAD, Google Workspace).                                                                                                                      | **Baseline IT Literacy Only.** Proves the business has an operational bank account and buys standard utilities, but **never counts as direct proof of willingness to buy Automora**. |
| **Tier 2** | **Historical Workaround Spend**                      | Invoices or payroll records proving expenditure to alleviate the quotation/BOM bottleneck: external Excel VBA macro developers, custom ERP customization retainers, or dedicated clerical staff hired solely for quotation re-entry. | **Demonstrated Economic Problem.** Confirms the business actively allocates capital to alleviate the friction, establishing a concrete economic baseline.                            |
| **Tier 3** | **Formally Approved Budget Line Item**               | Written confirmation of an approved operational improvement budget line item for the current fiscal year (e.g., ₹2 Lakh to ₹5 Lakh allocated for sales/estimation digitalization).                                                   | **Moderate Commercial Intent.** Proves financial capacity and executive intent, though uncommitted to Automora specifically.                                                         |
| **Tier 4** | **Purchase Approval Authority Commitment**           | Direct engagement with the sole financial decision-maker (Managing Director / Owner in SMBs; CFO/VP in mid-market) confirming formal evaluation criteria and pricing envelope.                                                       | **Executive Alignment.** Mandatory prerequisite before initiating pilot negotiations.                                                                                                |
| **Tier 5** | **Signed Pilot Commitment / Letter of Intent (LOI)** | Contractual or written commitment of senior personnel time: committing at least 15 hours of an estimation engineer's time and 5 hours of management review over 30 days to test Automora alongside existing tools.                   | **Non-Monetary Skin-in-the-Game.** Highest pre-monetary commitment standard; qualifies for beta access and validates commercial interest.                                            |
| **Tier 6** | **Actual Paid Pilot Deposit**                        | Payment of an advance deposit (e.g., ₹15,000–₹50,000) for a structured 60-day pilot or proof of value.                                                                                                                               | **Definitive Pre-Release Validation.** Direct financial exchange confirming commercial willingness to pay.                                                                           |
| **Tier 7** | **Repeat Paid Subscription or Annual Renewal**       | Production rollout with recurring monthly/annual SaaS fee payment.                                                                                                                                                                   | **Sustained Production Adoption.** Ultimate commercial validation; required before full-scale commercial marketing.                                                                  |

---

## 8. Risks, Cognitive Biases & Mitigation Protocols

Customer discovery in B2B enterprise software is fraught with false positives. The discovery team must enforce the following safeguards:

| Cognitive Bias / Risk             | Manifestation in Industrial Context                                                                                            | Mandatory Mitigation Protocol                                                                                                                                                                                                                                                                                                                                |
| :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Courtesy Bias**                 | Business owners are polite and compliment Automora's concept to avoid offending the interviewer.                               | **The Mom Test Protocol:** Never pitch Automora or describe software features during problem discovery. Talk only about the customer's current life, past projects, and real costs.                                                                                                                                                                          |
| **Hypothetical Feature Syndrome** | The customer says: _"If you add CAD drawing parsing and ERP two-way sync, I'll buy it."_                                       | Never ask: _"Would you like feature X?"_ Ask: _"How did you solve this problem last week? How much did that workaround cost you?"_                                                                                                                                                                                                                           |
| **The "Proxy User" Trap**         | Speaking only with the Managing Director, who describes how workflows _ought_ to work rather than how they _actually_ work.    | Interview multi-level stakeholders: Directors, Sales Engineers, Estimation Engineers, and Workshop Managers independently.                                                                                                                                                                                                                                   |
| **N=1 Over-Fitting (AZtec Bias)** | Designing the database schema to reflect AZtec's specific quotation layout or approval rules.                                  | Require cross-validation from at least 3 distinct businesses before standardizing any workflow pattern.                                                                                                                                                                                                                                                      |
| **Willingness-to-Pay Illusion**   | The interviewee claims they would pay ₹25,000/month, or shows invoices for Tally Prime/Office 365 as proof of software budget. | **Enforce the 7-Tier WTP Ladder:** Statutory accounting software (Tally) or generic email (Office 365) proves only legal compliance and basic IT connectivity, **never** commercial willingness to buy vertical SaaS. Demand Tier 5 (Signed LOI with senior engineering hours allocated) or Tier 6 (Paid Pilot Deposit) before classifying WTP as validated. |

---

## 9. Discovery Success Criteria & Advancement Thresholds

The customer discovery workstream (`DISC-001`) will conclude, and subsequent product implementation phases will be unlocked, only when the following objective criteria are met:

```mermaid
flowchart TD
    Crit1["Criterion 1: 8+ Independent Interviews Completed across 3+ Segments"] --> Gate{"Discovery Advancement Gate"}
    Crit2["Criterion 2: At Least 1 Core Workflow Scored >= 35/50 on Scorecard"] --> Gate
    Crit3["Criterion 3: Verified Cycle Time & Cost Baselines Documented with Real Artifacts"] --> Gate
    Crit4["Criterion 4: Disconfirming Evidence Documented & Roadmap Reconciled"] --> Gate
    Crit5["Criterion 5: At Least 2 Businesses Express Concrete Commitment (Pilot / LOI)"] --> Gate
    Gate -->|All Satisfied| Advance["Advance to Feature Specification & MVP Design"]
    Gate -->|Any Missing| Pivot["Refine Hypotheses / Pivot Target Segment"]
```

1. **Sample Breadth:** Completion of at least 8 in-depth interviews across at least 3 distinct industrial sub-segments.
2. **High-Urgency Problem Identification:** At least one specific workflow scores $\ge 35/50$ on the [Problem Validation Scorecard](PROBLEM_VALIDATION_SCORECARD.md) across multiple independent companies.
3. **Artifact-Backed Baselines:** Verification of active quotation turnaround time, revision counts, and margin leakage supported by audited artifacts from at least 3 companies.
4. **Disconfirming Evidence Recorded:** Identification and formal documentation of at least 2 existing roadmap assumptions that were disproven or required significant restructuring.
5. **Commercial Pilot Traction:** At least 2 independent businesses (including or excluding AZtec) formally commit to participating in a zero-cost or paid pilot of the validated entry-point workflow.

---

_Document certified by Product Discovery Workstream Lead — 2026-11-15._
