# Minimum Viable Product (MVP) Scope

The Automora MVP focuses strictly on **Sales & Quotation Automation for Industrial Automation Companies**.

---

## 1. Features in MVP Scope

```mermaid
flowchart TD
    ROOT["Automora MVP Scope"]

    ROOT --> ORG["Organization & Auth"]
    ORG --> ORG1["Multi-tenant Onboarding"]
    ORG --> ORG2["JWT Session Management"]
    ORG --> ORG3["RBAC Roles"]

    ROOT --> CRM["CRM & Enquiry"]
    CRM --> CRM1["Lead Capture & Deduplication"]
    CRM --> CRM2["Follow-up Scheduling"]
    CRM --> CRM3["Enquiry Technical Specs"]

    ROOT --> BOM["BOM & Cost Estimation"]
    BOM --> BOM1["Catalog Lookup"]
    BOM --> BOM2["Direct Cost Rollup"]
    BOM --> BOM3["Dynamic Margin Computation"]

    ROOT --> QUO["Quotation Engine"]
    QUO --> QUO1["Immutable Revisioning"]
    QUO --> QUO2["Multi-Level Approval Matrix"]
    QUO --> QUO3["PDF Proposal Generation"]
```

### 1.1 Tenant & Identity Foundation

- Multi-tenant organization setup with branch support.
- User management and invitation system with predefined RBAC roles.
- Secure authentication with session management and password hashing.

### 1.2 CRM & Enquiry Module

- Centralized Lead register with status pipeline (New, Contacted, Qualified, Disqualified).
- Automated follow-up task creation with notifications.
- Enquiry capture with engineering parameters (PLC type, I/O count, site constraints).

### 1.3 Estimation & BOM Engine

- Component master database with list prices and discount factors.
- Hierarchical BOM builder (Hardware, Software, Panel Wiring, Testing, Buyouts).
- Real-time costing engine (Direct Material Cost + Labor Hours + Overheads).
- Gross Margin % and Selling Price calculation.

### 1.4 Quotation Management & Revisions

- Quotation state machine (`Draft`, `Under Review`, `Approved`, `Sent`, `Revised`, `Won`, `Lost`).
- Strict revision cloning (`Rev 0` → `Rev 1` → `Rev 2`) with diff visualization.
- Automated approval routing based on tenant-configurable policy thresholds (e.g., margin `< 20%` or quotation value `> $25,000`).
- Server-side PDF quotation generator with customizable company headers, itemized schedules, and terms.

---

## 2. Explicitly Excluded from MVP (Post-MVP)

The following capabilities are deferred to subsequent releases:

- Automated supplier electronic EDI RFQs.
- Shopfloor IoT assembly station monitoring.
- AI-based autonomous BOM extraction from CAD drawings.
- Field service technician mobile application for on-site commissioning.
- Native bi-directional SAP/Oracle ERP synchronizers (simple CSV/REST export provided in MVP).
