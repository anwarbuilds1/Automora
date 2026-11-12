# Order-to-Project Workflow: Automora

## 1. Order-to-Project Workflow Diagram

```mermaid
flowchart TD
    A["Customer Issues Purchase Order (PO)"] --> B["Sales Engineer Uploads PO Document"]
    B --> C["Select Winning Quotation Revision"]
    C --> D{"Reconciliation Check:<br/>PO Value == Quote Revision Total?"}

    D -- "Mismatch > Allowed Variance" --> E["Flag Discrepancy & Halt Order Processing"]
    E --> F["Sales & Client Resolve Discrepancy (Issue Revised PO / Rev Quote)"]
    F --> C

    D -- "Matches (or within tolerance)" --> G["Confirm Sales Order"]
    G --> H["Freeze Baseline Bill of Materials (BOM)"]

    H --> I["Trigger Engineering Handover"]
    H --> J["Generate Procurement Purchase Requisitions"]
    H --> K["Create Project Execution Container"]

    I --> L["Electrical GA/SLD Drawings & Software Specs"]
    J --> M["Vendor Purchase Orders for Long-Lead Items"]
    K --> N["Manufacturing Shopfloor Assembly & Commissioning"]
```

---

## 2. Order Reconciliation Checks

Before a Sales Order is confirmed in Automora, the system enforces automated checks:

1. **Quotation Revision Lock:** The linked Quotation Revision must be in `APPROVED` or `SENT` status.
2. **Commercial Value Matching:** The PO amount must match the quoted grand total (including applicable taxes and freight) within the organization's configured variance limit (default: `0.00%`).
3. **Payment Terms Alignment:** Credit days on the PO must match the approved commercial terms.

---

## 3. Engineering & Procurement Handoff

Upon Sales Order confirmation:

- **Baseline BOM Frozen:** The quotation BOM becomes the `Baseline BOM (Rev 0)` of the execution project. Subsequent site changes require formal engineering change orders (ECO).
- **Long-Lead Requisitions:** High-lead-time components (e.g. specialized VFDs, custom busbar enclosures) are flagged immediately for procurement action.
- **Downstream Notifications:** Automatic alerts sent to the assigned Project Manager and Electrical Engineering Lead.
