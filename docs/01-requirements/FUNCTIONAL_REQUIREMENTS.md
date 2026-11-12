# Functional Requirements: Automora

## 1. CRM & Lead Management (Module: `crm`)

- **FR-CRM-01: Omnichannel Lead Ingestion:** Ingest leads manually, via CSV import, or via incoming webhooks from website contact forms and marketing landing pages.
- **FR-CRM-02: Lead Deduplication:** Flag duplicate leads based on email address, domain, or phone number within the tenant organization.
- **FR-CRM-03: Lead Assignment:** Assign leads to sales engineers based on territory, industry sector, or round-robin rules.
- **FR-CRM-04: Follow-up Scheduling:** Schedule follow-up tasks and send automated reminder notifications (in-app, email) to sales engineers.
- **FR-CRM-05: Lead Conversion:** Convert qualified leads into Customer Accounts, Contacts, and Opportunities with a single click.

---

## 2. Enquiry Management (Module: `enquiries`)

- **FR-ENQ-01: Technical Specification Logging:** Capture customer engineering parameters (e.g., target PLC platform, I/O count, supply voltage, communication protocols).
- **FR-ENQ-02: Document Attachments:** Attach RFQ tender documents, customer single-line diagrams (SLD), and technical specifications with virus scanning.
- **FR-ENQ-03: Estimation Assignment:** Route enquiries to specific estimation engineers with assigned turnaround due dates.

---

## 3. BOM & Quotation Engine (Module: `quotations`)

- **FR-QUO-01: Component Master Lookup:** Search a shared component catalogue (Siemens, Schneider, ABB, Phoenix Contact, Rittal, etc.) with current list prices and standard discount factors.
- **FR-QUO-02: Custom Line Items:** Support ad-hoc and custom buyout items not present in the master catalogue with manual cost entry.
- **FR-QUO-03: Cost Rollup Engine:** Automatically compute:
  - Total Hardware Cost
  - Fabrication & Labor Cost
  - Engineering & Programming Cost
  - Commissioning & Travel Cost
  - Landed Cost (including freight and custom duties)
- **FR-QUO-04: Margin Calculation:** Calculate selling price, markup percentage, and gross margin percentage dynamically.
- **FR-QUO-05: PDF Generation:** Render branded, professional engineering quotation PDFs with cover letters, itemized schedules, scope exclusions, commercial terms, and annexures.
- **FR-QUO-06: Revision Branching:** Clone an existing quotation into a new revision (`Rev 0` → `Rev 1`), preserving audit history of what changed.

---

## 4. Multi-Level Approval Workflow (Module: `approvals`)

- **FR-APP-01: Policy Engine:** Trigger approval requirements based on:
  - Gross Margin threshold (e.g. `< 22%` requires Sales Head; `< 15%` requires Managing Director).
  - Total Quotation Value (e.g. `> $50,000` requires Executive approval).
  - Non-standard payment/credit terms (e.g. `> 60 days credit` requires Finance approval).
- **FR-APP-02: Action Execution:** Authorized approvers can **Approve**, **Reject with Comments**, or **Request Revision**.
- **FR-APP-03: Audit Trail:** Record timestamped, immutable logs of who requested, who approved, and the exact quotation version evaluated.

---

## 5. Sales Order Handoff (Module: `orders`)

- **FR-ORD-01: Purchase Order Intake:** Record customer PO number, PO date, order value, and attach the signed PO document.
- **FR-ORD-02: Order Reconciliation:** Validate that PO value matches the approved quotation revision total within an allowed variance tolerance.
- **FR-ORD-03: Project Initialization:** Trigger downstream notifications to engineering and procurement teams to initialize project execution.
