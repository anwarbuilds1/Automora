# Enquiry-to-Quotation Workflow: Automora

## 1. Enquiry-to-Quotation Workflow Diagram

```mermaid
flowchart TD
    A["Customer Submits RFQ / Tender"] --> B["Sales Engineer Logs Technical Enquiry"]
    B --> C["Attach Tender Specs & Schematics"]
    C --> D{"Feasibility & Capability Review"}
    D -- "Out of Scope / Risk Too High" --> E["Decline Enquiry with Reason"]
    D -- "Approved for Bidding" --> F["Assign to Estimation Engineer"]
    F --> G["Technical Evaluation & Sizing"]
    G --> H["Build Bill of Materials (BOM)"]
    H --> I["Request Supplier Component Pricing"]
    I --> J["Roll Up Direct Costs & Labor"]
    J --> K["Generate Draft Quotation (Rev 0)"]
    K --> L["Handover to Sales for Commercial Review"]
```

---

## 2. Technical Evaluation Parameters

During the Enquiry stage, the Estimation Engineer captures structured industrial parameters:

1. **Control Architecture:** Target PLC make/model (e.g. Siemens S7-1500, Allen-Bradley ControlLogix).
2. **I/O Schedule:** Count of Digital Inputs (DI), Digital Outputs (DO), Analog Inputs (AI), and Analog Outputs (AO).
3. **Panel Specifications:** Enclosure material (Mild Steel, SS304, SS316), IP rating (IP54, IP65), busbar fault rating (e.g. 50kA for 1 sec).
4. **Site Conditions:** Ambient temperature, hazardous area classification (Zone 1, Zone 2), supply voltage (415V AC, 24V DC).
5. **Project Deadlines:** Tender submission date, expected commissioning date.

---

## 3. Transition to Quotation

Once technical sizing is validated, the estimation engineer clicks **"Initiate Quotation"**:

- Generates a unique tracking number (`AZ-Q-2026-XXXX`).
- Initializes `Rev 0` with all captured BOM hardware, software licenses, and engineering labor items.
- Sets initial status to `DRAFT`.
