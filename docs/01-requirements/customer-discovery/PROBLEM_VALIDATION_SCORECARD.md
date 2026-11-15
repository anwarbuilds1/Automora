# Automora Problem Validation Scorecard: Objective Scoring Model

- **Document ID:** `DISC-SCORECARD-20261115`
- **Task ID:** `DISC-001`
- **Workstream:** Product Discovery & Customer Research
- **Current Stage:** Planning & Evaluation Instrument Design
- **Document Owner:** Product Discovery Lead & Antigravity AI
- **Effective Date:** 2026-11-15
- **Status:** `APPROVED (Planning Baseline)`
- **Governing Protocol:** [Customer Discovery Strategy](CUSTOMER_DISCOVERY_STRATEGY.md), [Customer Evidence Register](CUSTOMER_EVIDENCE_REGISTER.md)

---

## 1. Executive Mandate & Purpose

A critical failure mode in B2B software is declaring a problem "validated" merely because customers complain about it during an interview. In reality, business operators complain about many minor inconveniences that they will never pay money or change behavior to solve.

The **Automora Problem Validation Scorecard** establishes an objective, multi-dimensional quantitative instrument to evaluate whether an observed operational friction is:

1. **Severe and frequent enough** to cause measurable financial loss.
2. **Inadequately addressed** by existing workarounds (Excel, WhatsApp, Tally).
3. **Commercially actionable**, backed by demonstrable willingness to pay.
4. **Feasible to solve** with an initial software wedge without overwhelming onboarding complexity.

```mermaid
flowchart LR
    Obs["Customer Discovery Evidence<br/>(Interviews + Shadowing + Artifacts)"] --> Model["10-Dimension Objective Scoring Model<br/>(0 to 50 Points Total)"]
    Model --> Score{"Validation Score Threshold"}
    Score -->|Score >= 38| Strong["STRONGLY VALIDATED<br/>(Immediate MVP Beachhead)"]
    Score -->|Score 28 - 37| Moderate["MODERATELY VALIDATED<br/>(Secondary Feature Scope)"]
    Score -->|Score 18 - 27| Weak["WEAK / SPECULATIVE<br/>(Requires Further Evidence)"]
    Score -->|Score < 18| Invalid["INVALIDATED / NON-PROBLEM<br/>(Deprioritize or Remove)"]
```

---

## 2. The 10 Validation Dimensions & Scoring Rubric

Each candidate problem or workflow is scored across **10 distinct dimensions** on a scale from **1 to 5 points** (maximum total score: **50 points**):

### Dimension 1: Problem Frequency (Weight: 10%)

_How often does this operational event occur in the business?_

- **1 Point (Rare):** Once or twice a year (e.g., annual ISO recertification).
- **2 Points (Occasional):** Once or twice a month.
- **3 Points (Regular):** Weekly event (e.g., weekly management pipeline review).
- **4 Points (Frequent):** Daily occurrence (e.g., multiple quotation updates or enquiry intakes per day).
- **5 Points (Continuous / High Volume):** Multiple times per day per engineer; core daily operational rhythm.

### Dimension 2: Active Labor Time Consumed (Weight: 10%)

_How many engineer, sales, or management hours are actively spent dealing with this workflow?_

- **1 Point (Negligible):** $< 15$ minutes per week.
- **2 Points (Low):** 15–60 minutes per week.
- **3 Points (Moderate):** 1–4 hours per week per key person.
- **4 Points (Substantial):** 5–15 hours per week per key person (significant productivity drain).
- **5 Points (Dominant Sink):** $> 15$ hours per week (represents $> 35\%$ of a high-salary professional's working hours).

### Dimension 3: Elapsed Cycle Time Delay (Weight: 10%)

_How much does this operational friction delay client turnaround or project progress?_

- **1 Point (Zero Delay):** Process is instantaneous or asynchronous without blocking downstream tasks.
- **2 Points (Minor Delay):** Causes 1–4 hours of idle waiting time.
- **3 Points (Noticeable Delay):** Causes 24–48 hours of project delay.
- **4 Points (Severe Bottleneck):** Causes 3–7 days of delay; risks missing tender submission deadlines.
- **5 Points (Deal-Killing Delay):** Frequently delays quotation turnaround past client deadlines, causing lost business.

### Dimension 4: Direct Financial Impact & Margin Erosion (Weight: 15%)

_What is the measurable monetary loss or margin risk resulting from errors or inefficiency?_

- **1 Point (Intangible):** Annoyance only; zero measurable revenue or margin loss.
- **2 Points (Minor Loss):** Minor administrative waste ($< \$500$ per year).
- **3 Points (Moderate Erosion):** Occasional pricing or calculation errors costing \$1,000–\$5,000 per year.
- **4 Points (Severe Loss):** Frequent margin leakage, missed vendor discounts, or unbilled scope creep costing \$10,000–\$50,000 per year.
- **5 Points (Existential Threat):** Quoting errors or revision mistakes have caused single-project losses exceeding \$20,000 or threatened business solvency.

### Dimension 5: Operational Risk & Compliance Liability (Weight: 10%)

_What catastrophic failure occurs when this process fails?_

- **1 Point (Zero Risk):** Minor internal typo; zero external consequence.
- **2 Points (Low Risk):** Customer notices a formatting discrepancy and asks for a correction.
- **3 Points (Moderate Risk):** Miscommunication causes a wrong part to be ordered, resulting in restocking fees.
- **4 Points (High Risk):** Quoting wrong technical specs results in commercial disputes, liquidated damages, or warranty disputes.
- **5 Points (Severe Legal / Safety Risk):** Violates safety standards (IEC 61439, UL 508A, ATEX), voiding insurance or creating legal liability.

### Dimension 6: Inadequacy of Existing Workarounds (Weight: 10%)

_How completely do current tools (Excel, Word, WhatsApp, Tally) fail to solve the problem?_

- **1 Point (Adequate Workaround):** Excel/Word handles it completely fine; users have no desire to change.
- **2 Points (Minor Frustration):** Existing tools work, but require occasional manual clean-up.
- **3 Points (Strained Workaround):** Spreadsheets are fragile and frequently corrupt, but the team manages to cope.
- **4 Points (Severe Tool Breakdown):** Multiple disconnected tools create data silos, version chaos, and communication breakdowns.
- **5 Points (Total Failure):** Existing tools are actively causing project failures, team burnout, and loss of institutional memory.

### Dimension 7: Buyer Urgency & Top-of-Mind Priority (Weight: 10%)

_Is solving this problem a top-3 priority for the business owner right now?_

- **1 Point (Unaware / Uninterested):** Owner does not consider this a priority.
- **2 Points (Acknowledged):** Owner agrees it's an issue, but has no active plans to address it this year.
- **3 Points (Simmering Priority):** Owner discusses it in management meetings, but has assigned no budget or leader.
- **4 Points (Active Search):** Owner is actively looking for tools, hiring consultants, or trying to build custom internal spreadsheets.
- **5 Points (Hair-on-Fire Urgent):** Owner states: _"If you can solve this, I will implement it next month; it is crippling our business."_

### Dimension 8: Willingness to Pay & Budget Precedent (Weight: 15%)

_Is there demonstrable budget authority, economic workaround expenditure, or contractual commitment to pay for software to solve this?_

- **1 Point (Zero WTP / Verbal Only):** Refuses to budget for software; views engineering estimation labor as cheap fixed overhead and expects software for free or nominal one-time charge. Non-committal verbal compliments only (Tier 0).
- **2 Points (Statutory / Utility IT Only):** Only pays for mandatory statutory utilities (e.g. Tally Prime for GST compliance, MS Office 365) and treats vertical workflow software as an unnecessary luxury ($< ₹2,500$/month total) (Tier 1). _(Note: General IT invoices do NOT qualify as vertical SaaS WTP)._
- **3 Points (Documented Workaround Spend / Approved Budget Line):** Business actively spends money on direct workarounds (paid external Excel macro consultants, custom ERP retainers, or dedicated data-entry staff) or has a formally approved digitalization budget line item (Tier 2/3).
- **4 Points (Contractual Pilot Commitment / LOI):** Sole financial decision-maker (Owner / MD / CFO) has signed a formal Letter of Intent (LOI) committing $\ge 15$ hours of engineering staff time and 5 hours of management time over 30 days to pilot Automora alongside existing tools (Tier 5).
- **5 Points (Paid Pilot Deposit / High Production WTP):** Business has paid a financial advance deposit (e.g., ₹15,000–₹50,000) for a structured 60-day pilot (Tier 6), or is currently spending $> ₹60,000$/month on specialized software or recurring developer retainers to solve this exact workflow.

### Dimension 9: Competitive Solution Density (Weight: 5%)

_Are generic horizontal software tools (Salesforce, HubSpot, SAP, Monday) already solving this effectively?_

- **1 Point (Crowded & Solved):** Well-established horizontal tools solve this natively and cheaply.
- **2 Points (Partially Solved):** Generic CRMs solve it with minor customization.
- **3 Points (Awkward Customization):** Generic tools require expensive custom development ($> ₹5,00,000$) to approximate a solution.
- **4 Points (Poor Fit):** Generic tools fundamentally lack industrial concepts (hierarchical BOMs, margin floor matrices, revision diffs).
- **5 Points (Complete White Space):** Zero existing software tools cater to this vertical industrial automation workflow.

### Dimension 10: Implementation & Adoption Feasibility (Weight: 5%)

_How easily can an industrial integrator adopt Automora without months of complex data migration or disruption?_

- **1 Point (Prohibitive Complexity):** Requires migrating 10 years of legacy ERP transactional history and retraining 100 people.
- **2 Points (Heavy Friction):** Requires extensive IT department approval and bespoke hardware integrations.
- **3 Points (Moderate Onboarding):** Requires uploading component pricebooks and 2 days of team training.
- **4 Points (Lightweight Adoption):** Can be adopted alongside existing accounting software (Tally) with self-service setup.
- **5 Points (Instant Wedge):** A single engineer or sales manager can start using it on day one without disrupting legacy systems.

---

## 3. Evidence Thresholds & Decision Gates

### 3.1 Rationale and Limitations of the 38/50 Threshold

The **38 / 50 threshold (76% of maximum score)** was established based on mathematical and risk considerations:

- **Rationale:** To cross 38 points, a candidate workflow must average $\ge 3.8$ across all 10 dimensions. Because the model enforces mandatory floor criteria (must score $\ge 4$ on Financial Impact, $\ge 4$ on Workaround Inadequacy, and $\ge 4$ on Willingness to Pay), a problem cannot achieve a qualifying score through frequency or annoyance alone.
- **Critical Limitations:**
  1. _Qualitative Heuristic, Not Scientific Proof:_ The scorecard is an internal prioritization heuristic to compare qualitative interview notes consistently. It does not replace market reality.
  2. _Vulnerability to Scoring Bias:_ An over-enthusiastic interviewer can easily inflate subjective scores (e.g., scoring Urgency as 5 instead of 3).
  3. _Zero Substitution Rule:_ A numerical score of 42/50 **NEVER** substitutes for real-world commercial traction (such as a signed pilot agreement or verified invoice).

### 3.2 Strict Separation: Operational Problem Severity vs. Commercial Willingness to Pay

> [!WARNING]
> **The Severity-WTP Fallacy:**  
> In industrial automation, business operators frequently endure **excruciating operational pain** (e.g., spending 12 hours debugging fragile Excel macros) while exhibiting **ZERO willingness to pay** for software to solve it. In cost-sensitive markets like India, business owners frequently view junior engineering labor as a cheap fixed overhead and view Excel as "free."

- An operational problem with 5/5 frequency, 5/5 labor time, and 5/5 workaround failure that scores 1/5 on Willingness to Pay is a **COMMERCIAL DEAD END**. It must NOT be selected as an entry wedge.
- A candidate wedge workflow must independently satisfy both criteria: **High Operational Friction AND Verified Commercial Willingness to Pay**.

### 3.3 Credible Willingness-to-Pay (WTP) Evidence Standards & The 7-Tier Commitment Ladder

To prevent false-positive validation from polite interviewees, WTP cannot be claimed based on verbal agreement or general IT expenditures.

> [!WARNING]
> **The Tally / Accounting Software Fallacy:**  
> In India, purchasing accounting software (e.g. Tally Prime) or generic office tools (Microsoft 365) proves only baseline statutory GST compliance and basic IT literacy. It **NEVER** proves willingness to purchase a dedicated vertical quotation automation platform. Never cite Tally invoices as proof of Automora WTP.

Automora strictly aligns scorecard evaluation with the [7-Tier WTP Commitment Ladder](CUSTOMER_DISCOVERY_STRATEGY.md#71-the-7-tier-willingness-to-pay-wtp-commitment-ladder):

| WTP Evidence Tier                             | Evidence Nature & Description                                                                                                         | Evidentiary Qualification for Scorecard                                                                                      |
| :-------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------- |
| **Tier 0: Non-Committal Verbal Interest**     | Stated interest: _"Yes, we would definitely pay for this"_ or _"₹25,000/month sounds reasonable."_                                    | **REJECTED (0 Points).** Courtesy bias; zero predictive value.                                                               |
| **Tier 1: Historical General Software Spend** | Invoices for statutory/horizontal software (Tally Prime, Office 365, basic CAD).                                                      | **Baseline IT Literacy Only (Max 2 Points).** Proves solvency only; never counts as vertical SaaS WTP.                       |
| **Tier 2: Historical Workaround Spend**       | Verified invoices/payroll for external Excel macro consultants, custom ERP retainers, or dedicated quotation clerks.                  | **Validates Economic Problem (Qualifies for 3 Points).** Proves the business actively spends money to manage the bottleneck. |
| **Tier 3: Approved Budget Line Item**         | Written documentation of a management-approved digitalization budget for the current fiscal year.                                     | **Moderate Intent (Qualifies for 3 Points).** Proves financial capacity, though uncommitted to Automora specifically.        |
| **Tier 4: Decision-Maker Alignment**          | Direct confirmation from the Managing Director / Owner with agreed-upon evaluation criteria and pricing envelope.                     | **Executive Alignment.** Mandatory prerequisite for pilot qualification.                                                     |
| **Tier 5: Signed Pilot Commitment / LOI**     | Contractual Letter of Intent (LOI) allocating $\ge 15$ hours of engineering staff time and 5 hours of management review over 30 days. | **Non-Monetary Skin-in-the-Game (Required for 4 Points).** Validates serious commercial interest.                            |
| **Tier 6: Actual Paid Pilot Deposit**         | Payment of an advance deposit (e.g., ₹15,000–₹50,000) for a structured 60-day trial deployment.                                       | **Definitive Pre-Release WTP (Required for 5 Points).** Confirms hard financial exchange.                                    |
| **Tier 7: Paid Production Subscription**      | Signed recurring monthly/annual SaaS subscription agreement post-pilot.                                                               | **Full Production Adoption.** Ultimate commercial validation.                                                                |

### 3.4 Canonical Scorecard Decision Matrix

A problem cannot be scored using developer guesses. Every score awarded must be backed by citations to specific entries in the [Customer Evidence Register](CUSTOMER_EVIDENCE_REGISTER.md):

| Total Score Range  | Validation Classification     | Evidence Threshold Requirement                                                                                                                                                                          | Product Action                                                                                           |
| :----------------: | :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| **38 – 50 Points** | **STRONGLY VALIDATED**        | Must have at least 2 `FACT-DOC` entries (audited artifacts) and 2 `FACT-OBS` entries across 2+ independent companies. Must score $\ge 4$ on Willingness to Pay with documented commercial WTP evidence. | **Immediate Entry Wedge:** Selected as primary feature scope for initial MVP launch.                     |
| **28 – 37 Points** | **MODERATELY VALIDATED**      | Must have at least 3 `FACT-REP` entries across 2+ companies.                                                                                                                                            | **Secondary Scope:** Include in subsequent roadmap phase; do not build in MVP.                           |
| **18 – 27 Points** | **WEAK / SPECULATIVE**        | Supported primarily by customer opinions or developer assumptions (`ASSUMP` / `HYP-UNV`).                                                                                                               | **Hold / Discovery Required:** Design targeted interviews to investigate further; freeze implementation. |
| **0 – 17 Points**  | **INVALIDATED / NON-PROBLEM** | Contradicted by customer evidence (`CONTRA`) or low frequency/WTP.                                                                                                                                      | **Reject / Eliminate:** Formally remove from roadmap scope.                                              |

---

## 4. Initial Hypothesis Evaluation Matrix (Baseline Prior to Discovery)

The following baseline scorecard records the initial evaluation of Automora's 7 core hypotheses as of task `DISC-001` initiation. In accordance with strict governance standards, **all initial scores are preliminary hypotheses awaiting empirical field verification**:

| Candidate Problem / Workflow                               | D1 Freq | D2 Time | D3 Delay | D4 Fin | D5 Risk | D6 Work | D7 Urg | D8 WTP | D9 Comp | D10 Adop | Total Prelim Score | Preliminary Classification        | Primary Evidence Needed                                      |
| :--------------------------------------------------------- | :-----: | :-----: | :------: | :----: | :-----: | :-----: | :----: | :----: | :-----: | :------: | :----------------: | :-------------------------------- | :----------------------------------------------------------- |
| **H1: Lead Intake & Follow-ups**                           |    4    |    2    |    2     |   3    |    2    |    2    |   2    |   2    |    2    |    4     |    **25 / 50**     | `WEAK / SPECULATIVE`              | Measure actual lead drop-off rate in 3 sales logs.           |
| **H2: Repetitive Quotation & BOM Assembly**                |    5    |    5    |    4     |   4    |    3    |    4    |   4    |   4    |    4    |    4     |    **41 / 50**     | `HYPOTHESIZED STRONG WEDGE`       | Shadow 3 estimation sessions; measure active assembly hours. |
| **H3: Quotation Revision Chaos & Version Drift**           |    4    |    4    |    4     |   4    |    4    |    4    |   4    |   4    |    5    |    4     |    **41 / 50**     | `HYPOTHESIZED STRONG WEDGE`       | Audit 5 multi-revision project folders; inspect diff errors. |
| **H4: Informal WhatsApp Approval & Margin Floor Breaches** |    4    |    2    |    3     |   4    |    4    |    4    |   4    |   4    |    4    |    4     |    **37 / 50**     | `MODERATELY VALIDATED HYPOTHESIS` | Verify if directors lose sleep over below-margin quotes.     |
| **H5: Data Duplication Across Spreadsheets & Tally**       |    5    |    4    |    3     |   3    |    3    |    4    |   3    |   3    |    3    |    4     |    **35 / 50**     | `MODERATELY VALIDATED HYPOTHESIS` | Time the re-entry of a 50-line BOM into Tally/ERP.           |
| **H6: Quotation-to-Project Handover Disconnect**           |    3    |    3    |    3     |   4    |    4    |    3    |   3    |   3    |    4    |    2     |    **32 / 50**     | `MODERATELY VALIDATED HYPOTHESIS` | Interview engineering leads on BOM specification mismatch.   |
| **H7: Commissioning Punch-Lists & Lost AMC Renewals**      |    2    |    2    |    2     |   4    |    3    |    2    |   2    |   2    |    3    |    3     |    **25 / 50**     | `WEAK / SPECULATIVE`              | Survey 5 service teams on AMC conversion and renewal rates.  |

> [!IMPORTANT]
> **Hypothesis Status:**  
> While **H2 (Quotation/BOM Assembly)** and **H3 (Revision Management)** exhibit the highest preliminary potential to serve as Automora's initial commercial entry point, **they remain unconfirmed hypotheses until backed by audited customer artifacts and verified willingness-to-pay commitments**.

---

_Scorecard certified as official problem evaluation instrument — 2026-11-15._
