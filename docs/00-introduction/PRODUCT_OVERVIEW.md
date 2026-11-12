# Product Overview: Automora

**Product:** Automora  
**Category:** Enterprise B2B SaaS  
**Positioning:** The Operating System for Industrial Businesses  
**Tagline:** Connect. Automate. Operate.

---

## 1. Executive Summary

Automora is an industry-specific Business Operations Automation Platform engineered for industrial automation companies. Unlike horizontal enterprise software (generic CRMs, generic ERPs) that treat projects as static sales items, Automora reflects the complex realities of industrial systems: custom engineering evaluations, dynamic multi-level Bills of Materials (BOMs), volatile component costs, iterative technical revisions, and multi-tier commercial approval thresholds.

Automora digitizes and unites the end-to-end industrial business journey:

```text
Lead Generation → CRM → Enquiries → Technical Evaluation → Quotations →
Approvals → Revisions → Sales Orders → Procurement → Project Execution →
Engineering Documentation → Delivery → Commissioning → Service → AMC
```

---

## 2. Core Industrial Problems Solved

### 2.1 Quotation Margin Erosion

In industrial automation, a quotation is rarely a simple price-list lookup. It involves engineered hardware (PLCs, VFDs, sensors, switchgear), panel fabrication labor, software programming hours, site commissioning travel, and third-party buyouts. Integrators frequently underestimate labor, use outdated component price lists, or offer unapproved customer discounts, resulting in contracts won at negative or razor-thin margins.

**The Automora Solution:** Deterministic cost rollups, automated supplier price book updates, live margin tracking during BOM formulation, and mandatory approval triggers if margins fall below management thresholds.

### 2.2 Uncontrolled Quotation Revisions

Industrial bids undergo numerous revisions as customer requirements shift during technical evaluation. Sales engineers often lose track of which BOM version was sent to the client, leading to ordering obsolete hardware when a purchase order is finally awarded.

**The Automora Solution:** Immutable versioning (`Rev 0`, `Rev 1`, `Rev 2`). Every revision creates a complete, auditable snapshot of BOM items, costs, terms, and approvals.

### 2.3 Bottlenecked Approvals

High-value quotations stall in executive inboxes, causing lost deals. Conversely, urgent quotes are sometimes sent directly to customers without management oversight.

**The Automora Solution:** Automated multi-level approval matrices that evaluate deal value, margin percentage, credit terms, and custom hardware risk in real time, alerting approvers across mobile, email, and web.

### 2.4 Fragmented Operational Silos

Information is scattered across spreadsheets, legacy desktop CAD/BOM tools, personal email threads, and disconnected accounting systems.

**The Automora Solution:** A single source of truth connecting sales, estimation, engineering, procurement, and project execution.

---

## 3. Scope of Initial Product Entry Point

The initial product release focuses on **Sales & Quotation Automation**:

- **Lead Management:** Multi-channel capture, territory assignment, automated follow-ups.
- **Enquiry Management:** Technical specification capture, site constraints, compliance sheets.
- **BOM & Estimation:** Multi-tier item categorizations (Hardware, Panel, Programming, Commissioning).
- **Cost & Margin Calculation:** Real-time margin protection and currency conversion.
- **Quotation Generator:** Dynamic PDF rendering with custom commercial terms, annexures, and datasheets.
- **Multi-Level Approval Matrix:** Role-based approval flows based on risk and margin triggers.
- **Revision Control:** Differential comparison between revisions.
- **Management Dashboards:** Pipeline health, win/loss ratios, estimator productivity, and margin distribution.

---

## 4. Multi-Tenancy & Reference Partner Philosophy

Automora is architected from day one as a **multi-tenant enterprise SaaS platform**.

- **Design Partner:** **AZtec Automation Solutions** is our initial design and reference customer.
- **Architectural Boundary:** The platform incorporates workflows observed at AZtec, but AZtec-specific business rules, terms, or panel layouts must remain configurable tenant metadata rather than hardcoded core domain logic.
