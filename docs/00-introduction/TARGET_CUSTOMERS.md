# Target Customers & Buyer Personas

## 1. Primary Target Customer Profiles (Ideal Customer Profile Assumptions)

Automora defines its initial **Ideal Customer Profile (ICP)** and broad addressable market around small to mid-sized (SMB) and lower mid-market industrial automation enterprises in India, typically ranging from 10 to 500 employees and **₹10 Crore to ₹500 Crore** (approx. \$1.5M to \$60M) in annual turnover.

> [!NOTE]
> **Scope Distinction: ICP Assumptions vs. Customer Eligibility vs. Research Sampling:**
>
> 1. **Long-Term ICP Assumptions (This Document):** Represents the hypothesized commercial sweet spot where multi-user estimation teams, multi-level approvals, and recurring SaaS budgets justify an enterprise platform. It is a strategic planning assumption, **not a rigid customer eligibility gate**.
> 2. **Commercial Customer Eligibility:** Any business assembling control panels, configuring multi-line bills of materials (BOMs), or integrating automation hardware is technically eligible to use Automora. Hard commercial eligibility boundaries (e.g. minimum user tiers or seat pricing) will be established only after customer discovery validates pricing thresholds.
> 3. **Discovery Research Sampling Cohorts:** As codified in the [Customer Discovery Strategy](../01-requirements/customer-discovery/CUSTOMER_DISCOVERY_STRATEGY.md#61-sample-stratification-criteria-indian-market-context), empirical research intentionally samples across three distinct turnover bands (Cohort A: `< ₹5 Cr`; Cohort B: `₹5 Cr – ₹50 Cr`; Cohort C: `₹50 Cr – ₹150 Cr`) to rigorously test whether workflow friction varies by organization scale.

| Customer Tier                          | ICP Characteristics                                                                       | Typical Headcount | Primary Needs                                                                           |
| :------------------------------------- | :---------------------------------------------------------------------------------------- | :---------------- | :-------------------------------------------------------------------------------------- |
| **Tier 1: Boutique Integrator**        | Fast-growing, specialized niche (e.g. food & beverage packaging, water treatment).        | 10 – 35           | Speed of quotation, professional PDF outputs, centralized customer tracking.            |
| **Tier 2: Mid-Size Engineering Firm**  | Multi-discipline (automation, instrumentation, panel shop, site commissioning).           | 35 – 150          | Margin protection, multi-level approvals, revision management, inventory/BOM sync.      |
| **Tier 3: Enterprise Regional Leader** | Multi-branch operations, multi-currency bids, dedicated estimation and procurement teams. | 150 – 500+        | Advanced role hierarchies, ERP integration, SLA tracking, executive pipeline analytics. |

---

## 2. Key Buyer & User Personas

### 2.1 Managing Director / Founder / Business Owner

- **Primary Goal:** Profitable revenue growth, business sustainability, cash flow health.
- **Pain Point:** Lack of visibility into project margins until months after the project begins; losing deals due to slow quotation turnaround.
- **Automora Value:** Executive dashboard showing quotation pipeline, win/loss conversion rates, and gross margin protection alerts.

### 2.2 Sales Manager / Senior Sales Engineer

- **Primary Goal:** Hit quarterly revenue targets, track customer interactions, close bids.
- **Pain Point:** Spending 60% of work hours building spreadsheets, manually formatting Word/PDF proposals, chasing managers for discount approvals.
- **Automora Value:** 10x faster quotation generation, automatic approval routing, automated customer follow-up alerts, instant revision diffs.

### 2.3 Estimation Engineer / Solutions Architect

- **Primary Goal:** Accurate technical sizing, accurate hardware/software cost rollup.
- **Pain Point:** Tracking volatile manufacturer component prices; copy-paste errors across Excel templates resulting in missed line items.
- **Automora Value:** Centralized component master library, standardized BOM templates (PLC racks, remote I/O, control panels), automated costing calculations.

### 2.4 Operations / Project Manager

- **Primary Goal:** On-time project delivery within estimated budget.
- **Pain Point:** Disconnect between what the sales team promised the client and what engineering must deliver.
- **Automora Value:** One-click conversion of approved quotation into a baseline project BOM and work breakdown structure (WBS).

---

## 3. Reference Partner Context: AZtec Automation Solutions

- **Status:** Initial reference partner and design co-innovator.
- **Operational Profile:** Industrial automation system integrator and panel manufacturer.
- **Role in Product Development:** Providing actual workflow observation, sample quotation formats, typical approval matrices, and user testing feedback.
- **Governance Mandate:** The Automora architecture must treat AZtec as Tenant #1. AZtec-specific business logic must be modeled as configurable organization parameters, guaranteeing that the platform remains fully generic for all other industry players.
