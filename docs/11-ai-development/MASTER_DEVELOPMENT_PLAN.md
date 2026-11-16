# Master Development Plan: Automora

**Document Version:** 1.1.0  
**Effective Date:** 2026-11-15  
**Document Owner:** Antigravity AI (Primary AI Implementation Coordinator) & Core Human Engineering Team  
**Status:** APPROVED BASELINE  
**Scope:** Entire Automora Platform Engineering Lifecycle  
**Governing Documents:** [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), [Task Lifecycle & Plan Maintenance](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md), [Multi-Contributor Coordination](MULTI_CONTRIBUTOR_COORDINATION.md), [Phase Plan Register](PHASE_PLAN_REGISTER.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Executive Summary & Product Vision

### 1.1 Product Positioning

**Automora** is the **Operating System for Industrial Businesses**. It is a modern, industry-specific B2B SaaS platform engineered specifically for:

- Industrial automation system integrators (PLC, SCADA, DCS, Robotics).
- Electrical panel builders (MCC, PCC, Control Desks).
- Process instrumentation and sensor distributors.
- Industrial field engineering, commissioning, and AMC service providers.

**Core Tagline:** _Connect. Automate. Operate._

### 1.2 The Core Problem

Industrial automation businesses build mission-critical, custom cyber-physical systems. Every project requires an intricate blend of engineered hardware (PLCs, VFDs, contactors, terminals, enclosures), custom fabrication labor, engineering software development hours, site installation, and prolonged commissioning.

Generic CRMs (Salesforce, HubSpot) and horizontal ERPs (SAP, NetSuite, Odoo) fail industrial integrators because they cannot model:

1. **Dynamic Hierarchical Bills of Materials (BOMs):** Combining hardware components, engineering labor, and vendor buyouts with dynamic cost lookups.
2. **Deterministic Gross Margin & Floor Protection:** Real-time financial calculations preventing underpriced bids and calculating unallocated bulk discounts mathematically.
3. **Immutable Quotation Revisions:** Full legal traceability across `Rev 0`, `Rev 1`, `Rev 2` with itemized diffs and baseline freezing.
4. **Multi-Tier Commercial Approval Matrices:** Margin, discount, and contract value triggers enforcing executive sign-off before dispatch.
5. **Seamless Post-Quote Lifecycle:** Freezing quoted BOMs into Sales Orders, generating purchase requisitions, tracking field commissioning, and managing Annual Maintenance Contracts (AMCs).

Automora unifies this entire operational journey into a single, high-performance modular monolith deployed on modern serverless edge infrastructure.

---

## 2. Product Direction & Core Principles

### 2.1 Target Customer Profile (Industrial ICP)

- **Primary Segment:** Industrial Automation System Integrators ($5M–$50M annual turnover, 20–250 employees).
- **Secondary Segment:** Custom Control Panel Builders & Switchgear Manufacturers.
- **Tertiary Segment:** Process Instrumentation Suppliers & Factory Automation Distributors.
- **Design Partner & Reference Customer:** AZtec Automation Solutions.  
  _(Governance Invariant: Discover and validate real-world workflows from AZtec; never hardcode AZtec-specific business assumptions into generic platform tables or domain models)._

### 2.2 Key Differentiators vs Generic ERP/CRM

```mermaid
flowchart TD
    subgraph GenericPlatform["Generic CRM / ERP (Horizontal)"]
        G1["Flat product catalogs without revisions"]
        G2["Client-side calculated pricing"]
        G3["Mutable quotations that overwrite history"]
        G4["Generic approval workflows disconnected from margins"]
        G5["Disconnected third-party apps for field service"]
    end

    subgraph AutomoraPlatform["Automora Industrial OS (Vertical)"]
        A1["Hierarchical BOM with hardware + engineering labor"]
        A2["Backend-enforced deterministic math & discount allocation"]
        A3["Immutable snapshot revisions with structural diffs"]
        A4["Multi-tier margin floor & authority approval matrix"]
        A5["Unified lifecycle: Lead -> Quote -> PO -> Build -> Site Commissioning -> AMC"]
    end
```

### 2.3 Core Product Principles

1. **Deterministic Financial Calculation:** All pricing, line-item totals, tax computations, discount allocations, and gross margin percentages must be calculated by the backend. Client-supplied totals are strictly rejected.
2. **Immutable Auditability:** Commercial documents (quotations, approvals, purchase orders, commissioning sign-offs) become legally immutable upon finalization. Changes require explicit version increments.
3. **Kernel-Enforced Multi-Tenancy:** Multi-tenant data isolation is enforced at the database kernel level using PostgreSQL Row-Level Security (RLS) with `FORCE ROW LEVEL SECURITY`. Application-level `WHERE` clauses are defense-in-depth, not the primary isolation gate.
4. **Low-Latency Edge Delivery:** Responsive global performance via Cloudflare Pages and Cloudflare Workers with minimal cold starts.
5. **Field & Mobile Usability:** Designed for engineers working in panel workshops, switchgear rooms, and industrial field sites with intermittent connectivity.

### 2.4 Explicit Non-Goals & Boundaries (What Automora Will NOT Build)

To maintain engineering focus and velocity, Automora explicitly rejects the following:

- **Generic Consumer E-Commerce:** No B2C shopping carts, retail storefronts, or consumer payment processing.
- **Low-Level PLC/RTU Runtime Firmware:** Automora does not compile PLC code (IEC 61131-3) or run real-time machine control loops. It manages the business and engineering operations around them.
- **Full General Ledger Accounting:** Automora does not build a standalone national tax filing or general ledger engine. It integrates bidirectionally with standard accounting software (Tally, QuickBooks, Zoho Books, SAP).
- **Generic Social CRM:** No consumer social media marketing automation or mass email scraping.

### 2.5 AI Agent Capabilities vs Non-Negotiable Human Approvals

Automora incorporates AI to eliminate administrative overhead, but enforces strict trust boundaries:

| AI-Assisted Capabilities (Autonomous)                            | Non-Negotiable Human Approvals (Strictly Human)                |
| :--------------------------------------------------------------- | :------------------------------------------------------------- |
| Parsing specifications from unstructured customer RFQs/PDFs      | Signing or releasing quotations with margins below threshold   |
| Suggesting matching catalog parts from OEM pricebooks            | Overriding commercial credit limits or payment terms           |
| Generating draft BOM hierarchies from historical templates       | Modifying or overriding company approval matrix policies       |
| Drafting initial quotation cover letters and technical summaries | Authorizing purchase order releases to suppliers               |
| Anomaly detection in component pricing trends                    | Signing off on Site Acceptance Testing (SAT) and commissioning |
| Auto-generating test cases and code review summaries             | Promoting database migrations or production deployments        |

### 2.6 Business Assumptions: Technical Verification vs Commercial Customer Discovery

A critical distinction governs Automora's planning: **Technical correctness in unit and integration tests does not equal validated commercial customer demand.**

While the software engineering team has verified technical execution in code (Phases 1–3), commercial problem severity, workflow friction, and customer willingness to pay are systematically investigated under **Task `DISC-001` (Customer Discovery & Workflow Validation)** before commercial release. Crucially, **the planning framework for `DISC-001` is `VERIFIED (Plan Only)`, but customer field research remains `STAGED FOR REVIEW` behind Human Gate 1 (zero customer interviews conducted; zero documents collected; market demand unvalidated)**.

| Assumption                                                                                          |   Technical Status    | Commercial Customer Discovery Status | Evidence / Validation Source & Next Action                                                                                                                                                                                         |
| :-------------------------------------------------------------------------------------------------- | :-------------------: | :----------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Quotation Version Immutability** is mandatory to prevent commercial disputes and revision drift.  | `VERIFIED` (Software) | **STAGED FOR RESEARCH** (`DISC-001`) | Technical logic verified in Phase 3 Step 2 test suite. Commercial frequency, revision counts, and dispute costs staged for field research across 8–10 independent integrators (awaiting Human Gate 1 authorization).               |
| **Gross Margin % Approval Matrices** are required to prevent below-floor bid dispatch.              | `VERIFIED` (Software) | **STAGED FOR RESEARCH** (`DISC-001`) | Architectural rules verified. Real-world sales approval behaviors and discount workarounds staged for investigation via [Customer Interview Guide](../01-requirements/customer-discovery/CUSTOMER_INTERVIEW_GUIDE.md).             |
| **Dynamic Vendor Pricebook Snapshots** are required due to volatile component prices.               | `VERIFIED` (Software) | **STAGED FOR RESEARCH** (`DISC-001`) | Catalog/Supplier composite keys verified. Frequency of vendor price shifts and Excel lookup friction staged for audit via [Workflow Observation Template](../01-requirements/customer-discovery/WORKFLOW_OBSERVATION_TEMPLATE.md). |
| **Lead Tracking & Enquiry Intake** causes major revenue loss due to unorganized email/WhatsApp.     | `VERIFIED` (Software) | **STAGED FOR RESEARCH** (`DISC-001`) | CRM & Enquiry schemas verified. Actual lead drop-off rates and follow-up discipline staged for benchmarking against existing sales logs.                                                                                           |
| **Quotation BOM Construction** is the primary operational bottleneck (4–12 hours per proposal).     | `VERIFIED` (Software) | **STAGED FOR RESEARCH** (`DISC-001`) | Hierarchical BOM calculator verified. Active assembly hours, tool switching, and formula errors staged for scoring via [Problem Validation Scorecard](../01-requirements/customer-discovery/PROBLEM_VALIDATION_SCORECARD.md).      |
| **Quotation-to-Project Handover** causes margin erosion due to manual data re-entry into Tally/ERP. |       `PLANNED`       | **STAGED FOR RESEARCH** (`DISC-001`) | Hypothesis staged for evaluation during project kickoff shadowing.                                                                                                                                                                 |
| **Customer Portal Self-Acceptance** accelerates sales velocity.                                     |      `PROPOSED`       | **STAGED FOR RESEARCH** (`DISC-001`) | Testing whether EPC procurement mandates static signed PDFs vs. interactive web portals.                                                                                                                                           |
| **Mobile Offline-First Sync** for field commissioning engineers.                                    |      `PROPOSED`       | **STAGED FOR RESEARCH** (`DISC-001`) | Field testing scheduled in Phase 11 during site observation.                                                                                                                                                                       |

---

## 3. The 20 Industrial Lifecycle Stages

Automora orchestrates the complete 20-stage industrial lifecycle:

```mermaid
flowchart LR
    S1["1. Lead Ingestion"] --> S2["2. Lead Qual."]
    S2 --> S3["3. Tech Enquiry"]
    S3 --> S4["4. BOM Estimation"]
    S4 --> S5["5. Supplier Quotes"]
    S5 --> S6["6. Quotation Prep"]
    S6 --> S7["7. Approval Matrix"]
    S7 --> S8["8. PDF Dispatch"]
    S8 --> S9["9. Cust Negotiation"]
    S9 --> S10["10. Order Conv."]
    S10 --> S11["11. Eng Handover"]
    S11 --> S12["12. Procurement"]
    S12 --> S13["13. Panel Assembly"]
    S13 --> S14["14. Factory Accept (FAT)"]
    S14 --> S15["15. Site Delivery"]
    S15 --> S16["16. Site Accept (SAT)"]
    S16 --> S17["17. Invoicing"]
    S17 --> S18["18. Warranty Handover"]
    S18 --> S19["19. Ticket Service"]
    S19 --> S20["20. AMC Mgt"]
```

### Lifecycle Stage Classification

|   #    | Lifecycle Stage                        |   Status    | Responsible Module       | Description                                                                            |
| :----: | :------------------------------------- | :---------: | :----------------------- | :------------------------------------------------------------------------------------- |
| **1**  | **Lead Ingestion & Deduplication**     | `VALIDATED` | `crm`                    | Multi-channel lead capture (email, web, referral) with auto-deduplication.             |
| **2**  | **Lead Qualification & Follow-up**     | `VALIDATED` | `crm`                    | BANT scoring, sales qualification, activity timeline, and follow-up alerts.            |
| **3**  | **Technical Enquiry Intake**           | `VALIDATED` | `enquiries`              | Capture detailed specifications, technical documents, and requirements.                |
| **4**  | **BOM Estimation & Sizing**            | `VALIDATED` | `catalog` / `quotations` | Sizing I/O points, specifying drives/enclosures, mapping hardware costs.               |
| **5**  | **Supplier RFQ & Pricebook Mapping**   | `VALIDATED` | `suppliers`              | Matching components to supplier quotations and active distributor price lists.         |
| **6**  | **Quotation Assembly & Margin Math**   | `VALIDATED` | `quotations`             | Hierarchical line items, deterministic discount rollups, and gross margin math.        |
| **7**  | **Multi-Tier Approval Matrix**         | `APPROVED`  | `approvals`              | Automated approval routing triggered by margin floor, discount %, and contract size.   |
| **8**  | **PDF Proposal & Tech Summary**        | `PROPOSED`  | `dispatch`               | Branded PDF generation with technical datasheets, terms, and payment schedules.        |
| **9**  | **Customer Review & Revision Cycle**   | `PROPOSED`  | `portal` / `quotations`  | Customer revision requests, diff generation, snapshot branching (`Rev 0` -> `Rev 1`).  |
| **10** | **Sales Order Conversion**             | `PROPOSED`  | `orders`                 | Commercial conversion, PO receipt, and freezing quoted BOM to production baseline.     |
| **11** | **Engineering Handover & E-BOM**       | `PROPOSED`  | `engineering`            | Handover to electrical/automation design engineers; CAD/E-BOM synchronization.         |
| **12** | **Procurement & PO Dispatch**          | `PROPOSED`  | `procurement`            | Splitting BOM into buyouts, generating purchase requisitions, dispatching POs.         |
| **13** | **Workshop Assembly & Wiring**         | `PROPOSED`  | `manufacturing`          | Panel fabrication tracking, component staging, wiring checklists, and quality QA.      |
| **14** | **Factory Acceptance Testing (FAT)**   | `PROPOSED`  | `commissioning`          | Workshop simulation, I/O loop checks, customer inspection sign-off.                    |
| **15** | **Packing, Logistics & Site Delivery** | `PROPOSED`  | `logistics`              | Freight dispatch, site delivery verification, transit insurance logs.                  |
| **16** | **Site Acceptance Testing (SAT)**      | `PROPOSED`  | `commissioning`          | Field installation, sensor calibration, plant startup, and final handover certificate. |
| **17** | **Commercial Invoicing & Billing**     | `PROPOSED`  | `invoicing`              | Milestone billing (advance, delivery, commissioning) synced to accounting.             |
| **18** | **Warranty Handover & As-Built Docs**  | `PROPOSED`  | `service`                | As-built documentation vault, warranty period initiation, spare parts catalog.         |
| **19** | **Field Service & Defect Ticketing**   | `PROPOSED`  | `service`                | Breakdown ticket logging, SLA dispatch, field engineer mobile activity reports.        |
| **20** | **AMC Lifecycle & Preventive Care**    | `PROPOSED`  | `amc`                    | Recurring service contracts, scheduled maintenance visits, renewal alerts.             |

---

## 4. Master Product Phase Roadmap (Phase 0 to Phase 16)

The Automora product roadmap is structured into **17 Top-Level Parent Phases** (`PROD-PHASE-00` through `PROD-PHASE-16`) containing **19 Discrete Execution Phases / Milestone Units**. This structure accounts for the formal decomposition of Parent Phase 2 into two subphases (`PROD-PHASE-02A` and `PROD-PHASE-02B`) and Parent Phase 3 into two subphases (`PROD-PHASE-03.1` and `PROD-PHASE-03.2`).

Each discrete phase unit progresses through the canonical 11-status lifecycle:
`PROPOSED` -> `APPROVED` -> `AUTHORIZED` -> `IN PROGRESS` -> `IMPLEMENTED` -> `VERIFIED` -> `AWAITING HUMAN ACCEPTANCE` -> `CLOSED`  
_(Exception & Invariant states: `BLOCKED`, `DEFERRED`, `FROZEN`)_

```mermaid
flowchart TD
    P0["PROD-PHASE-00: Governance & Architecture (VERIFIED)"] --> P1["PROD-PHASE-01: Multi-Tenant Org & Identity (VERIFIED)"]

    subgraph P2["Parent Phase 02: CRM & Technical Enquiry Management"]
        direction TB
        P2A["PROD-PHASE-02A: CRM Foundation (VERIFIED)"] --> P2B["PROD-PHASE-02B: Technical Enquiry Intake (VERIFIED)"]
    end
    P1 --> P2

    subgraph P3["Parent Phase 03: Commercial Foundations & Quotation Core"]
        direction TB
        P3_1["PROD-PHASE-03.1: Catalog & Suppliers (VERIFIED)"] --> P3_2["PROD-PHASE-03.2: Quotation Engine & Math (VERIFIED)"]
    end
    P2 --> P3

    P3 --> P4["PROD-PHASE-04: Approval Policy Engine (APPROVED / Step 2A.1 FROZEN)"]
    P4 --> P5["PROD-PHASE-05: PDF Proposal & Dispatch (PROPOSED)"]
    P5 --> P6["PROD-PHASE-06: Customer Portal & Acceptance (PROPOSED)"]
    P6 --> P7["PROD-PHASE-07: Sales Order & Baseline Freeze (PROPOSED)"]
    P7 --> P8["PROD-PHASE-08: Procurement & Purchase Orders (PROPOSED)"]
    P8 --> P9["PROD-PHASE-09: Engineering Handover & E-BOM (PROPOSED)"]
    P9 --> P10["PROD-PHASE-10: Manufacturing & Assembly Tracking (PROPOSED)"]
    P10 --> P11["PROD-PHASE-11: Field Commissioning, FAT & SAT (PROPOSED)"]
    P11 --> P12["PROD-PHASE-12: Invoicing & Billing Integration (PROPOSED)"]
    P12 --> P13["PROD-PHASE-13: Service Desk & Warranty Management (PROPOSED)"]
    P13 --> P14["PROD-PHASE-14: Annual Maintenance Contracts (AMC) (PROPOSED)"]
    P14 --> P15["PROD-PHASE-15: Industrial Analytics & Profitability (PROPOSED)"]
    P15 --> P16["PROD-PHASE-16: Telemetry, SCADA/IoT & Extensibility (PROPOSED)"]
```

### Detailed Phase Specifications

#### `PROD-PHASE-00`: Project Inception, Repository Setup & Architecture Baseline

- **Status:** `VERIFIED`
- **Scope:** Repository structure, TypeScript strict mode, Vitest, ESLint boundary rules, Prettier, 250 LOC check, CI workflow, initial ADRs.
- **Verification Evidence:** `docs/audits/INITIAL_REPOSITORY_AUDIT.md`, `SECONDARY_GOVERNANCE_AUDIT.md`.

#### `PROD-PHASE-01`: Organization & Multi-Tenant Access Foundation

- **Status:** `VERIFIED`
- **Scope:** PostgreSQL schema with kernel RLS (`FORCE ROW LEVEL SECURITY`), user identity, Bcrypt hashing, JWT token lifecycle, organization memberships, roles, permissions, RBAC authorization guards.
- **Verification Evidence:** `docs/audits/PHASE_1_VERIFICATION.md`, `PHASE_1_SECURITY_AUDIT.md` (33 tests passing).

#### `PROD-PHASE-02`: CRM & Technical Enquiry Management

##### `PROD-PHASE-02A`: CRM Foundation (Customers, Contacts, Leads)

- **Status:** `VERIFIED`
- **Scope:** Customer accounts, contact directory, lead qualification lifecycle, activity timeline, `lostReason` state invariant, RLS policies.
- **Verification Evidence:** `docs/audits/PHASE_2A_VERIFICATION.md` (20 tests passing).

##### `PROD-PHASE-02B`: Technical Enquiry Intake & Specification Schema

- **Status:** `VERIFIED`
- **Scope:** Technical enquiry intake, requirement items, technical reviews, clarification threads, document metadata associations, RLS policies.
- **Verification Evidence:** `docs/audits/PHASE_2B_VERIFICATION.md` (17 tests passing).

#### `PROD-PHASE-03`: Commercial Foundations & Quotation Core

##### `PROD-PHASE-03.1`: Catalog & Supplier Management

- **Status:** `VERIFIED`
- **Scope:** Product & service catalog, price/rate history, suppliers, contacts, product mappings, supplier quotations, dynamic expiry, composite foreign keys `(organization_id, referenced_id)`.
- **Verification Evidence:** `docs/audits/PHASE_3_STEP_1_VERIFICATION.md`, `PHASE_3_STEP_1_REMEDIATION_REPORT.md` (22 tests passing).

##### `PROD-PHASE-03.2`: Quotation Engine & Deterministic Financials

- **Status:** `VERIFIED`
- **Scope:** Hierarchical quotation BOM line items, deterministic financial calculation engine, proportional unallocated discount allocation, gross margin percentage floor math, immutable revisions (`Rev 0`, `Rev 1`), snapshot branching, cost masking for non-commercial roles.
- **Verification Evidence:** `docs/audits/PHASE_3_STEP_2_VERIFICATION.md`, `PHASE_3_STEP_2_CONDITION_CLOSURE.md` (159 tests passing across 39 suites).

#### `PROD-PHASE-04`: Approval Policy Engine & Multi-Tier Matrix

- **Status:** `APPROVED` _(Plan Approved; Implementation Step 2A.1 FROZEN pending human authorization)_
- **Scope:** Dynamic approval policy rules triggered by gross margin floor (< 15%), total contract value, discount %, and payment terms; multi-tier routing (Sales Manager -> Finance Controller -> Managing Director); immutable approval signatures and audit trails.
- **Governing Plan Document:** [`docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`](phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md)
- **Security Specifications:** [`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md), [`docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`](../audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md).

#### `PROD-PHASE-05`: PDF Generation & Customer Quotation Dispatch

- **Status:** `PROPOSED`
- **Scope:** Edge-compatible PDF proposal generation with branded AZtec templates, itemized technical scope, commercial schedules, automated watermarking (`DRAFT`, `APPROVED`), email dispatch tracking, and public tokenized download links.
- **Target Milestone:** v0.5.0-alpha.

#### `PROD-PHASE-06`: Customer Portal & Quotation Acceptance

- **Status:** `PROPOSED`
- **Scope:** Secure magic-link authenticated customer portal; online quotation inspection, itemized clarification requests, digital acceptance/signature capture, and revision change visualization.
- **Target Milestone:** v0.6.0-beta.

#### `PROD-PHASE-07`: Sales Order Conversion & Order Lifecycle

- **Status:** `PROPOSED`
- **Scope:** One-click conversion of accepted quotes into Sales Orders; customer purchase order (PO) attachment and validation; freezing the quoted BOM into a locked production baseline (`Job Baseline 0`).
- **Target Milestone:** v0.7.0.

#### `PROD-PHASE-08`: Procurement & Purchase Order Management

- **Status:** `PROPOSED`
- **Scope:** Exploding the locked Job BOM into procurement requisitions; supplier buyout grouping; vendor purchase order generation; PO release authorization workflows; goods receipt note (GRN) logging against BOM items.
- **Target Milestone:** v0.8.0.

#### `PROD-PHASE-09`: Engineering Handover & Bill of Materials (BOM) Expansion

- **Status:** `PROPOSED`
- **Scope:** Engineering work packages (Electrical, Mechanical, Software); EPLAN/AutoCAD electrical BOM import; PLC/SCADA I/O point scheduling and tag generation; engineering milestone sign-offs.
- **Target Milestone:** v0.9.0.

#### `PROD-PHASE-10`: Manufacturing / Assembly Tracking

- **Status:** `PROPOSED`
- **Scope:** Panel workshop routing; component staging and mechanical layout; wiring and busbar fabrication checklists; workshop QA inspection forms; milestone progress tracking.
- **Target Milestone:** v0.10.0.

#### `PROD-PHASE-11`: Site Commissioning & Field Acceptance (FAT / SAT)

- **Status:** `PROPOSED`
- **Scope:** Factory Acceptance Testing (FAT) punch lists; dispatch clearance; on-site installation checklists; I/O loop testing logs; Site Acceptance Testing (SAT) digital certificates signed by client.
- **Target Milestone:** v1.0.0.

#### `PROD-PHASE-12`: Invoicing & Billing Integration

- **Status:** `PROPOSED`
- **Scope:** Commercial milestone invoicing (e.g. 20% advance, 60% on delivery, 10% on FAT, 10% on SAT); credit memo management; tax calculation (GST/VAT); bidirectional synchronization with accounting packages.
- **Target Milestone:** v1.1.0.

#### `PROD-PHASE-13`: Service Desk, Ticketing & Warranty Management

- **Status:** `PROPOSED`
- **Scope:** Post-commissioning warranty tracking; customer service ticketing (breakdown, calibration, software bug); service engineer dispatch; parts consumption logs against warranty status.
- **Target Milestone:** v1.2.0.

#### `PROD-PHASE-14`: Annual Maintenance Contract (AMC) Management

- **Status:** `PROPOSED`
- **Scope:** Comprehensive vs non-comprehensive AMC agreements; preventive maintenance visit scheduling; service contract renewal alerts; field engineer mobile visit sign-offs.
- **Target Milestone:** v1.3.0.

#### `PROD-PHASE-15`: Industrial Analytics, Profitability Intelligence & Reporting

- **Status:** `PROPOSED`
- **Scope:** Real-time job profitability analysis (Quoted Margin vs As-Built Actual Margin); engineer utilization rates; supplier pricing variance tracking; sales pipeline conversion analytics.
- **Target Milestone:** v1.4.0.

#### `PROD-PHASE-16`: Enterprise Integrations, SCADA/IoT Telemetry & Extensibility

- **Status:** `PROPOSED`
- **Scope:** Industrial IoT / SCADA machine telemetry integration (MQTT, OPC UA); automated equipment health alerts triggering service tickets; public webhooks and enterprise REST API.
- **Target Milestone:** v2.0.0.

---

## 5. Dedicated Infrastructure & Architecture Workstreams

The runtime edge architecture spike is maintained as an independent infrastructure workstream distinct from product domain phases:

### `INFRA-WORKERS-01`: Cloudflare Workers Express Runtime Compatibility

- **Status:** `IN PROGRESS`
- **Objective:** Evaluate edge execution viability for Express.js modular monolith on Cloudflare Workers with `nodejs_compat` per [ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md).
- **Sub-Task `INFRA-WORKERS-01.1` (Native HTTP Bridge POC):**
  - **Status:** `CLOSED`
  - **Deliverable:** Isolated proof of concept under `spikes/workers-express/`. Mounted authentic pipeline (AuthGuard, TenantContextMiddleware with TX 1, RbacGuard, QuotationController with TX 2, and standardized error middleware). 53/53 tests passing across 6 suites (8 live `workerd` isolate via Wrangler v4.86 + 45 live PostgreSQL integration and bridge tests).
- **Sub-Task `INFRA-WORKERS-01.2` (Staging Connectivity & Benchmarking):**
  - **Status:** `PROPOSED / FROZEN`
  - **Scope:** Benchmark connection pooling strategies (Supabase Supavisor vs Cloudflare Hyperdrive) and connection cleanup adapters in a staging environment.
  - **Boundary:** **Strictly frozen awaiting explicit human authorization.** Zero staging implementation permitted.

---

## 6. Master Initiative & Task Registry

> **AUTHORIZATION SOURCE OF TRUTH:**  
> All human approvals and authorization gates recorded in this registry are formally codified and auditable in the [Human Authorization Register](HUMAN_AUTHORIZATION_REGISTER.md). Work marked `FROZEN` requires formal human authorization recorded in that register before execution.

| Task ID                  | Initiative Name                    | Objective                                                  |   Phase / Stream   |   Status   |  Human Approval  | Priority | Dependencies         | Governing Plan                                                                                         | Related ADR | Verification Evidence                                                                                                        | Last Updated |
| :----------------------- | :--------------------------------- | :--------------------------------------------------------- | :----------------: | :--------: | :--------------: | :------: | :------------------- | :----------------------------------------------------------------------------------------------------- | :---------- | :--------------------------------------------------------------------------------------------------------------------------- | :----------: |
| **`GOV-001`**            | Master Plan & AI Operating Model   | Establish repository-as-truth governance                   |     Governance     | `VERIFIED` |     Approved     |    P0    | None                 | `MASTER_DEVELOPMENT_PLAN.md`                                                                           | ADR-0010    | `REPOSITORY_DOCUMENTATION_AND_PLANNING_AUDIT.md`                                                                             |  2026-11-15  |
| **`GOV-002`**            | Task Lifecycle & Multi-Contributor | Codify 18-step lifecycle, coordination & register          |     Governance     | `VERIFIED` |     Approved     |    P0    | `GOV-001`            | `TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`                                                               | ADR-0010    | All 6 Quality Gates PASS                                                                                                     |  2026-11-15  |
| **`GOV-003`**            | Governance Audit & Final Closure   | Phase inventory, 7 namespaces, evidence mapping & register |     Governance     | `VERIFIED` |     Approved     |    P0    | `GOV-002`            | `PHASE_PLAN_REGISTER.md`                                                                               | ADR-0010    | All 6 Quality Gates PASS                                                                                                     |  2026-11-15  |
| **`DISC-001`**           | Customer Discovery Baseline        | Formulate discovery framework, 6-persona guide, scorecard  |     Discovery      | `VERIFIED` | Approved (Plan)  |    P0    | `PROD-003.2`         | [CUSTOMER_DISCOVERY_STRATEGY.md](../01-requirements/customer-discovery/CUSTOMER_DISCOVERY_STRATEGY.md) | ADR-0010    | Planning framework complete; field research staged (Gate 1)                                                                  |  2026-11-15  |
| **`DISC-002`**           | Discovery Baseline Remediation     | Empirical hypothesis protocols, India INR tiers, scorecard |     Discovery      | `VERIFIED` |  Approved (Doc)  |    P0    | `DISC-001`           | [CUSTOMER_DISCOVERY_STRATEGY.md](../01-requirements/customer-discovery/CUSTOMER_DISCOVERY_STRATEGY.md) | ADR-0010    | [DISC-002_DISCOVERY_BASELINE_REVIEW.md](../audits/DISC-002_DISCOVERY_BASELINE_REVIEW.md)                                     |  2026-11-15  |
| **`DISC-003`**           | Final Discovery Reconciliation     | Reconcile status, revenue bands, falsification, WTP ladder |     Discovery      | `VERIFIED` |  Approved (Doc)  |    P0    | `DISC-002`           | [CUSTOMER_DISCOVERY_STRATEGY.md](../01-requirements/customer-discovery/CUSTOMER_DISCOVERY_STRATEGY.md) | ADR-0010    | [DISC-003_FINAL_DISCOVERY_GOVERNANCE_REVIEW.md](../audits/DISC-003_FINAL_DISCOVERY_GOVERNANCE_REVIEW.md)                     |  2026-11-15  |
| **`DISC-004`**           | Publish Discovery Documentation    | Publish & merge discovery documentation via PR #2          |     Discovery      |  `CLOSED`  |     Approved     |    P0    | `DISC-003`           | [CUSTOMER_DISCOVERY_STRATEGY.md](../01-requirements/customer-discovery/CUSTOMER_DISCOVERY_STRATEGY.md) | ADR-0010    | PR #2 merged into `main` (`12dd137`); CI 4/4 checks green                                                                    |  2026-11-15  |
| **`GOV-007`**            | Project State Sync Protocol        | Mandatory Before/After-Work protocol & live snapshot sync  |     Governance     |  `CLOSED`  |  Approved (Doc)  |    P0    | `GOV-003`            | [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)                                                     | ADR-0010    | PR #3 merged into `main` (`1b23f44`); post-merge CI passed                                                                   |  2026-11-15  |
| **`GOV-008`**            | GOV-007 Reconciliation & PR        | Reconcile status, independent review & publish PR          |     Governance     |  `CLOSED`  |  Approved (PR)   |    P0    | `GOV-007`            | [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)                                                     | ADR-0010    | PR #3 published and independently audited (`APPROVE`)                                                                        |  2026-11-15  |
| **`GOV-009`**            | PR #3 Verification & Merge         | Final 10-gate check, normal merge commit, post-merge CI    |     Governance     |  `CLOSED`  | Approved (Merge) |    P0    | `GOV-008`            | [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)                                                     | ADR-0010    | PR #3 merged via `1b23f44`; all 4 post-merge CI jobs passed                                                                  |  2026-11-15  |
| **`GOV-010`**            | Working Tree Inventory & Audit     | Read-only audit of 36 items; workstream & PR plan mapping  |     Governance     |  `CLOSED`  |  Accepted (Doc)  |    P0    | `GOV-009`            | [GOV-010_LOCAL_WORKING_TREE_INVENTORY.md](../audits/GOV-010_LOCAL_WORKING_TREE_INVENTORY.md)           | ADR-0010    | Formally accepted by Human Lead on 2026-11-15 per GOV-010.1 (`GOV-REPORT-20261115-21`); PR #6 merged into `main` (`285ff21`) |  2026-11-15  |
| **`ARCH-001`**           | Architecture & DevOps Alignment    | Publish approved ADR-0010 architecture & DevOps docs       |    Architecture    |  `CLOSED`  |  Approved (PR)   |    P0    | `ARCH-010`           | [ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)               | ADR-0010    | PR #4 published and independently audited (`APPROVE`)                                                                        |  2026-11-15  |
| **`ARCH-002`**           | PR #4 Verification & Merge         | Final 11-condition verification & merge of PR #4 to `main` |    Architecture    |  `CLOSED`  | Approved (Merge) |    P0    | `ARCH-001`           | [ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)               | ADR-0010    | PR #4 merged via `d35396f`; all 4 post-merge CI jobs passed                                                                  |  2026-11-15  |
| **`GOV-009.3`**          | Post-Merge State Reconciliation    | Reconcile state after PR #4, archive audit reports & PR    |     Governance     |  `CLOSED`  | Approved (Merge) |    P0    | `ARCH-002`           | [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)                                                     | ADR-0010    | PR #5 merged into `main` (`cd92cea`); all 4 post-merge CI jobs passed                                                        |  2026-11-15  |
| **`PROD-001`**           | Identity & Multi-Tenancy Kernel    | Core organization, RLS, auth, RBAC                         |  `PROD-PHASE-01`   | `VERIFIED` |     Approved     |    P0    | `PROD-PHASE-00`      | `PHASE_1_VERIFICATION.md`                                                                              | ADR-0002    | 33 tests passing                                                                                                             |  2026-11-12  |
| **`PROD-002A`**          | CRM Master Data Foundation         | Customers, contacts, leads, follow-ups                     |  `PROD-PHASE-02A`  | `VERIFIED` |     Approved     |    P0    | `PROD-001`           | `PHASE_2A_VERIFICATION.md`                                                                             | ADR-0003    | 20 tests passing                                                                                                             |  2026-11-12  |
| **`PROD-002B`**          | Technical Enquiry Intake           | Industrial RFQ intake & technical review                   |  `PROD-PHASE-02B`  | `VERIFIED` |     Approved     |    P0    | `PROD-002A`          | `PHASE_2B_VERIFICATION.md`                                                                             | ADR-0003    | 17 tests passing                                                                                                             |  2026-11-12  |
| **`PROD-003.1`**         | Catalog & Supplier Pricebooks      | Products, services, vendor pricebooks                      | `PROD-PHASE-03.1`  | `VERIFIED` |     Approved     |    P0    | `PROD-002B`          | `PHASE_3_STEP_1_VERIFICATION.md`                                                                       | ADR-0004    | 39 tests passing (17 catalog + 22 suppliers)                                                                                 |  2026-11-13  |
| **`PROD-003.2`**         | Quotation Engine & Financial Math  | Hierarchical BOM, margin math, revisions                   | `PROD-PHASE-03.2`  | `VERIFIED` |     Approved     |    P0    | `PROD-003.1`         | `PHASE_3_STEP_2_VERIFICATION.md`                                                                       | ADR-0006    | 50 tests passing (cumulative core: 159 tests)                                                                                |  2026-11-14  |
| **`PROD-004`**           | Approval Policy Engine             | Multi-tier margin floor approval matrix                    |  `PROD-PHASE-04`   | `APPROVED` | Approved (Plan)  |    P1    | `PROD-003.2`         | `PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`                                                              | ADR-0006    | 25+ Security Audits PASS (Step 2A.1 FROZEN)                                                                                  |  2026-11-15  |
| **`INFRA-WORKERS-01.1`** | Workers Express Bridge POC         | Native cloudflare:node HTTP server bridge                  | `INFRA-WORKERS-01` |  `CLOSED`  |  Approved (POC)  |    P0    | `ARCH-010`           | `spikes/workers-express/`                                                                              | ADR-0010    | 53 tests passing across 6 suites; PR #7 merged into `main` (`9a26405`)                                                       |  2026-11-15  |
| **`INFRA-WORKERS-01.2`** | Workers Staging Pooler Benchmark   | Staging connection pooling & adapter benchmark             | `INFRA-WORKERS-01` | `PROPOSED` |    **FROZEN**    |    P2    | `INFRA-WORKERS-01.1` | `spikes/workers-express/`                                                                              | ADR-0010    | Awaiting human authorization                                                                                                 |  2026-11-15  |
| **`SEC-001`**            | Supabase RLS Production Audit      | 7-gate adversarial verification for Supabase               |      Security      | `APPROVED` |     Approved     |    P0    | `PROD-001`           | `SUPABASE_RLS_VERIFICATION_PLAN.md`                                                                    | ADR-0010    | Exact SQLSTATE assertions defined                                                                                            |  2026-11-15  |

---

## 7. Standardized Architecture & Technology Roadmap

The Automora architecture is codified in [ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md):

```mermaid
flowchart TD
    Browser["Industrial User / Engineer Browser"] -->|"HTTPS / Edge CDN"| Pages["Cloudflare Pages<br/>(Vite + React + TypeScript SPA)"]
    Pages -->|"REST API / JWT"| Workers["Cloudflare Workers<br/>(Express.js Modular Monolith with nodejs_compat)"]

    subgraph ConnectionStrategy["Connection Strategy (Neutral Evaluation Required)"]
        direction TB
        Supavisor["Option A: Supabase Supavisor<br/>(Transaction Pooler, Port 6543)"]
        Hyperdrive["Option B: Cloudflare Hyperdrive<br/>(Edge Accelerated Connection Proxy)"]
    end

    Workers -.->|"Option A: TCP"| Supavisor
    Workers -.->|"Option B: Edge Proxy"| Hyperdrive

    Supavisor -->|"PostgreSQL Wire Protocol"| DB[("Supabase Managed PostgreSQL 16+<br/>(Kernel RLS Multi-Tenancy)")]
    Hyperdrive -->|"PostgreSQL Wire Protocol"| DB
```

### Standardized Stack Baseline

- **Frontend Tier:** Vite + React + TypeScript (Strict Mode) deployed to **Cloudflare Pages**.
- **Backend Application Tier:** Express.js Modular Monolith in TypeScript targeting **Cloudflare Workers** with `nodejs_compat`.
- **Persistence Tier:** Supabase-managed PostgreSQL 16+ with kernel Row-Level Security (`FORCE ROW LEVEL SECURITY`).
- **Module Encapsulation:** Strict public module boundaries enforced by ESLint (`@/modules/<name>`). Deep imports prohibited.
- **Source File Size Ceiling:** Maximum 250 LOC per source file enforced by `scripts/check-file-sizes.js`.

### Explicitly Unresolved Decisions (Preserved as Neutral)

The following architectural choices are explicitly pending empirical benchmarking and MUST NOT be assumed or hardcoded by any agent:

1. **Supabase Supavisor vs Cloudflare Hyperdrive:**
   - Both options remain under evaluation.
   - Benchmark criteria: Transaction-local `SET LOCAL` context retention, connection reacquisition latency, concurrent pooler scalability, and edge geographic routing.
2. **Production Database Connection Lifecycle & Adapter:**
   - Evaluated during Step 4.1 spike: asynchronous `pg.Client.end()` vs synchronous `PoolClient.release()`.
   - Final adapter pattern for production workers is pending Step 4.2 benchmarking.
3. **Cloudflare Workers Staging Architecture:**
   - Live worker testing vs local workerd simulation in CI pipeline.
4. **Supabase Production PostgreSQL Version & RLS Gate:**
   - Local development uses PostgreSQL 18.6; CI uses PostgreSQL 16; production deployment requires completion of [SUPABASE_RLS_VERIFICATION_PLAN.md](../08-security/SUPABASE_RLS_VERIFICATION_PLAN.md).

---

## 8. Cross-Phase Dependencies & Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer / Client
    actor Sales as Sales Engineer
    actor Approver as Finance / MD Approver
    actor Ops as Operations / Workshop

    Customer->>Sales: 1. Request for Quotation (RFQ)
    Sales->>Sales: 2. Create Enquiry & Hierarchical BOM (Phase 2 & 3)
    Sales->>Sales: 3. Calculate Deterministic Financials (Phase 3.2)
    alt Margin < 15% or Value > Threshold
        Sales->>Approver: 4. Route for Approval (Phase 4)
        Approver->>Approver: 5. Review & Cryptographically Sign
    end
    Sales->>Customer: 6. Dispatch Branded PDF / Portal Link (Phase 5 & 6)
    Customer->>Sales: 7. Digital Acceptance & PO Issued (Phase 6)
    Sales->>Ops: 8. Convert to Sales Order & Freeze Job Baseline (Phase 7)
    Ops->>Ops: 9. Explode BOM into Purchase Requisitions (Phase 8)
    Ops->>Ops: 10. Assemble Panels & Execute FAT (Phase 10 & 11)
    Ops->>Customer: 11. Field Installation, SAT & Warranty Handover (Phase 11 & 13)
```

### Shared Platform Capabilities Across Phases

- **Shared Event Bus:** In-process asynchronous event bus decoupling module communication.
- **Unified Audit Logger:** Cryptographic audit trail recording tenant user, action, payload diff, and timestamp.
- **Tenant Context Helper:** `runInTenantTransaction()` establishing transaction-local RLS variables.
- **Document Storage:** Edge-compatible multi-tenant object storage for drawings, datasheets, and signed PDFs.

---

## 9. Release Milestones & Quality Gates

| Milestone                     | Target Scope | Criteria for Release                                                                         |
| :---------------------------- | :----------- | :------------------------------------------------------------------------------------------- |
| **M0: Foundation**            | Phases 0–1   | Tenancy schema, RLS, auth, RBAC, CI gates green. (`VERIFIED`)                                |
| **M1: Commercial Core (MVP)** | Phases 2–6   | Full CRM -> Technical Enquiry -> BOM -> Margin Math -> Approval Matrix -> PDF -> Acceptance. |
| **M2: Order & Operations**    | Phases 7–10  | Quoted BOM freeze -> Sales Orders -> Procurement POs -> Panel Workshop tracking.             |
| **M3: Field & Lifecycle**     | Phases 11–14 | FAT/SAT testing -> Milestone Invoicing -> Service Ticketing -> AMC Contracts.                |
| **M4: Enterprise Platform**   | Phases 15–16 | Real-time profitability analytics -> SCADA/IoT telemetry -> Enterprise APIs.                 |

### Mandatory Quality Gates for Every Step

Every step within any phase must pass the following automated gates before human review:

1. `pnpm check-size` (100% files $\le 250$ LOC).
2. `pnpm lint` (Zero ESLint errors, zero module boundary violations).
3. `pnpm typecheck` (Zero TypeScript strict mode errors).
4. `pnpm format:check` (100% Prettier compliance).
5. `pnpm test` (100% test suites passing across 4 distinct execution environments: 166 live PostgreSQL integration, 15 pure unit, 8 workerd isolate, 23 HTTP bridge).
6. `pnpm lint:links` (Zero broken markdown links across all documentation).

---

## 10. Continuous Plan Maintenance & Update Governance

### 10.1 The 12 Mandatory Update Triggers

Antigravity must update `MASTER_DEVELOPMENT_PLAN.md` whenever:

1. A new product capability or initiative is proposed.
2. A requirement or scope definition changes.
3. A phase is approved, blocked, or deferred.
4. A cross-module or schema dependency is discovered.
5. An architectural decision (ADR) is ratified, updated, or superseded.
6. Active implementation begins on a feature branch.
7. Implementation of an approved step concludes.
8. Verification tests pass or fail with new evidence.
9. An initiative is blocked by technical or environmental obstacles.
10. An initiative is formally rejected or cancelled by human decision.
11. Release milestone boundaries (M0–M4) or target dates change.
12. An infrastructure spike or benchmarking exercise concludes.

### 10.2 Plan Change History

| Date       | Version | Contributor / Agent | Summary of Changes                                                                                                                                                                                                                        |
| :--------- | :-----: | :------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-15 |  1.0.0  | Antigravity AI      | Initial Master Development Plan authored; reconciled Phases 0–16; codified 20 lifecycle stages.                                                                                                                                           |
| 2026-11-15 |  1.1.0  | Antigravity AI      | Separated `PROD-PHASE-04` from `INFRA-WORKERS-01`; added Master Initiative & Task Registry table; codified 12 mandatory update triggers; linked to `PHASE_PLAN_REGISTER.md`.                                                              |
| 2026-11-15 |  1.2.0  | Antigravity AI      | Reconciled 17 Parent / 19 Discrete Execution Units hierarchy; added `GOV-003`; linked to `HUMAN_AUTHORIZATION_REGISTER.md`.                                                                                                               |
| 2026-11-15 |  1.3.0  | Antigravity AI      | Added `DISC-004` (closed) and `GOV-007` (in progress) to task registry; codified project state synchronization protocol.                                                                                                                  |
| 2026-11-15 |  1.3.1  | Antigravity AI      | Reconciled `GOV-007` to `VERIFIED`; added `GOV-008` (`IN PROGRESS`) for dedicated PR publication; standardized 11 canonical statuses across roadmap.                                                                                      |
| 2026-11-15 |  1.4.0  | Antigravity AI      | Closed `GOV-007`, `GOV-008`, and `GOV-009`; merged PR #3 into `main` (`1b23f44`); post-merge CI passed; state synchronization protocol fully operational.                                                                                 |
| 2026-11-15 |  1.5.0  | Antigravity AI      | Closed `ARCH-001` and `ARCH-002`; merged PR #4 into `main` (`d35396f`); verified 4 post-merge CI checks; added `ARCH-001`, `ARCH-002`, and `GOV-009.3` to task registry; partitioned test metrics across main CI vs spike.                |
| 2026-11-15 |  1.5.1  | Antigravity AI      | Formally closed `GOV-010` following Human Lead acceptance per `GOV-010.1` (`GOV-REPORT-20261115-21`); closed `GOV-009.3` following PR #5 merge into `main` (`cd92cea`); updated task registry and implementation state.                   |
| 2026-11-15 |  1.5.2  | Antigravity AI      | Closed `GOV-010.4` and `GOV-010.5`; merged PR #6 into `main` (`285ff21`); verified 4 post-merge CI checks; GOV-010 human acceptance and closure records published to `main`.                                                              |
| 2026-11-15 |  1.6.0  | Antigravity AI      | Published isolated Cloudflare Workers Express native bridge POC (`spikes/workers-express/`) on dedicated branch `chore/workers-express-poc`; updated `.gitignore` to exclude generated Wrangler cache state; recorded `AUTH-20261115-19`. |
| 2026-11-15 |  1.6.1  | Antigravity AI      | Closed `INFRA-WORKERS-01.1`; merged PR #7 into `main` (`9a26405`); verified 4 post-merge CI checks; isolated Workers spike and scoped `vitest.config.ts` merged to `main`.                                                                |
