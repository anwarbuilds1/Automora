# Industry Domain: Industrial Automation Operations

## 1. Domain Characteristics

The industrial automation sector is defined by high-mix, low-volume engineering solutions. Companies in this space do not sell packaged off-the-shelf goods; they deliver tailored cyber-physical systems that govern machinery, factory floors, chemical refineries, water treatment facilities, and power distribution plants.

---

## 2. Key Industry Segments

### 2.1 Industrial Automation System Integrators

- **Core Activity:** Design, program, wire, and commission control systems integrating hardware from automation vendors (e.g., Siemens, Rockwell/Allen-Bradley, Schneider Electric, ABB, Mitsubishi, Omron).
- **Deliverables:** PLC/SCADA software architectures, control panels, field device wiring, telemetry, and on-site integration.
- **Key Pain Point:** Estimating engineering hours and programmer burn-rate accurately alongside hardware costs.

### 2.2 Process Instrumentation Suppliers & Distributors

- **Core Activity:** Supply field instruments measuring physical variables (temperature, pressure, flow, level, analytical chemistry).
- **Deliverables:** Instrument sizing sheets, calibration certificates, explosion-proof/hazardous area compliance documentation.
- **Key Pain Point:** High volume of complex tender RFQs with tight submission deadlines and dynamic supplier discounts.

### 2.3 Electrical Control Panel Builders & Manufacturers

- **Core Activity:** Fabricate physical sheet-metal enclosures housing electrical switchgear, busbars, power distribution, motor starters, and PLCs.
- **Deliverables:** General Arrangement (GA) drawings, Single Line Diagrams (SLD), Factory Acceptance Test (FAT) reports, compliance certificates (UL 508A, IEC 61439).
- **Key Pain Point:** Fluctuating sheet metal, copper busbar, and component commodity prices impacting quotation margins.

### 2.4 Industrial Maintenance, Commissioning & AMC Providers

- **Core Activity:** Provide emergency plant troubleshooting, routine preventive maintenance, calibration, and Annual Maintenance Contracts (AMC).
- **Deliverables:** Service job cards, maintenance reports, replacement part logs, SLA compliance records.
- **Key Pain Point:** Tracking expiry dates, renewal schedules, and field service technician dispatch.

---

## 3. The Industrial Commercial Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Industrial Client (End User / EPC)
    participant Sales as Integrator Sales Engineer
    participant Estimation as Estimation / Tech Team
    participant Approver as Commercial / Tech Approver
    participant Supplier as Component Vendor / OEM

    Customer->>Sales: Tender / Technical Enquiry (RFQ)
    Sales->>Estimation: Technical Evaluation & Spec Handover
    Estimation->>Supplier: Request Component Pricing & Lead Times
    Supplier-->>Estimation: Vendor Quotations & Discount Schedules
    Estimation->>Estimation: Build BOM & Roll Up Direct Costs
    Estimation->>Sales: Draft Quotation with Margin Targets
    Sales->>Approver: Submit for Commercial Approval
    Approver-->>Sales: Approve / Adjust Margins
    Sales->>Customer: Official Quotation (Rev 0)
    Customer-->>Sales: Negotiation & Technical Changes Requested
    Sales->>Estimation: Create Rev 1 with Modified BOM
    Estimation->>Approver: Re-approval Gate
    Approver-->>Sales: Re-approved
    Sales->>Customer: Revised Quotation (Rev 1)
    Customer->>Sales: Purchase Order (PO)
    Sales->>Sales: Convert to Confirmed Sales Order
```

---

## 4. Regulatory, Compliance & Technical Standards

Automora is designed with awareness of critical industrial standards:

- **IEC 61131:** Programmable controllers programming languages.
- **IEC 61439:** Low-voltage switchgear and controlgear assemblies.
- **UL 508A:** Standard for industrial control panels.
- **ISA-88 / ISA-95:** Batch control and enterprise-control system integration.
- **ATEX / IECEx:** Equipment for explosive atmospheres.
- **ISO 9001:** Quality management systems requiring auditable quotation and design records.
