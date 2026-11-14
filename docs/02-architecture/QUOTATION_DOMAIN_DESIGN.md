# Quotation Engine Domain Design: Automora (Phase 3)

## 1. Domain Overview & Scope

The **Quotation Engine** (`src/modules/quotations`) is the commercial core of **Automora** ("The Operating System for Industrial Businesses"). It bridges technical engineering specifications established during technical enquiry review (Phase 2B) and binding contractual agreements (Sales Orders in Phase 6).

Industrial quotations range from rapid equipment distribution sales to complex engineered turnkey systems (e.g., PLC/SCADA migrations, DCS burner management systems, custom control panels, SWAS/CEMS analyzer shelters).

This document establishes the comprehensive domain model, aggregate boundaries, entities, value objects, and lifecycle invariants for the quotation engine, incorporating all required architectural corrections from the Phase 3 adversarial review.

---

## 2. Domain Aggregate Architecture & Class Diagram

```mermaid
classDiagram
    direction TB

    class Quotation {
        +UUID id
        +UUID organizationId
        +String quotationNumber
        +UUID customerId
        +UUID contactId
        +UUID enquiryId
        +UUID leadId
        +UUID currentVersionId
        +Int currentVersionNumber
        +String status
        +DateTime createdAt
        +DateTime updatedAt
        +DateTime deletedAt
    }

    class QuotationVersion {
        +UUID id
        +UUID organizationId
        +UUID quotationId
        +Int versionNumber
        +String status
        +String currency
        +Decimal exchangeRate
        +Decimal exchangeRateBufferPercent
        +String changeReason
        +UUID previousVersionId
        +UUID sourceEnquiryReviewId
        +Decimal baseSubtotal
        +Decimal optionalItemsSubtotal
        +Decimal baseTaxes
        +Decimal optionalItemsTaxes
        +Decimal baseGrandTotal
        +Decimal combinedIndicativeTotal
        +JSON technicalScopeSnapshot
        +JSON commercialTermsSnapshot
        +JSON financialCalculationSnapshot
        +String approvalProofDigest
        +JSON approvalProof
        +UUID createdBy
        +DateTime createdAt
        +UUID approvedBy
        +DateTime approvedAt
    }

    class QuotationLineItem {
        +UUID id
        +UUID organizationId
        +UUID quotationVersionId
        +UUID parentItemId
        +String assemblyPricingMode
        +Int sortOrder
        +String itemGroup
        +String itemType
        +UUID catalogProductId
        +UUID catalogServiceId
        +UUID supplierId
        +UUID supplierQuotationItemId
        +String partNumber
        +String description
        +String technicalTag
        +Decimal quantity
        +String unitOfMeasure
        +Decimal unitCost
        +Decimal unitSellingPrice
        +Decimal markupPercent
        +Decimal grossMarginPercent
        +Decimal lineDiscountPercent
        +String discountEligibility
        +Decimal allocatedProjectDiscount
        +Decimal effectiveSellingPrice
        +String taxCode
        +Decimal taxRatePercent
        +Decimal lineTaxAmount
        +Boolean isTaxExempt
        +String taxExemptionReason
        +Decimal lineTotalSellingPrice
        +Decimal lineTotalCost
        +Boolean isOptional
        +Boolean isClientSelected
    }

    class CatalogProduct {
        +UUID id
        +UUID organizationId
        +String sku
        +String name
        +String category
        +String manufacturer
        +String modelSeries
        +String partNumber
        +Text technicalDescription
        +String unitOfMeasure
        +Decimal standardListPrice
        +String currency
        +JSON specifications
        +Boolean isActive
    }

    class CatalogService {
        +UUID id
        +UUID organizationId
        +String serviceCode
        +String name
        +String serviceType
        +Text description
        +String unitOfMeasure
        +Decimal standardHourlyRate
        +String currency
        +Boolean isActive
    }

    class Supplier {
        +UUID id
        +UUID organizationId
        +String name
        +String code
        +String supplierType
        +String taxId
        +String currency
        +String paymentTerms
        +String status
    }

    class SupplierQuotation {
        +UUID id
        +UUID organizationId
        +UUID supplierId
        +String referenceNumber
        +Date validUntil
        +String currency
        +String commercialTerms
        +String storageReference
    }

    class SupplierQuotationItem {
        +UUID id
        +UUID supplierQuotationId
        +UUID catalogProductId
        +String supplierPartNumber
        +Decimal quantity
        +Decimal unitCost
        +Decimal discountPercent
        +Decimal netUnitCost
        +Int leadTimeDays
    }

    class QuotationDocument {
        +UUID id
        +UUID organizationId
        +UUID quotationVersionId
        +String documentType
        +Int versionNumber
        +String templateId
        +String storageReference
        +String sha256Checksum
        +BigInt fileSizeBytes
        +DateTime generatedAt
    }

    Quotation "1" *-- "1..*" QuotationVersion : branches
    QuotationVersion "1" *-- "1..*" QuotationLineItem : contains
    QuotationVersion "1" *-- "0..*" QuotationDocument : generates
    QuotationLineItem "0..1" --> "1" CatalogProduct : references
    QuotationLineItem "0..1" --> "1" CatalogService : references
    QuotationLineItem "0..1" --> "1" Supplier : sourced from
    Supplier "1" *-- "0..*" SupplierQuotation : issues
    SupplierQuotation "1" *-- "1..*" SupplierQuotationItem : contains
    QuotationLineItem "0..1" --> "0..1" SupplierQuotationItem : verified by
```

---

## 3. Core Bounded Concepts

### 3.1 Product Catalogue (`CatalogProduct`)

Represents tangible hardware, instruments, panel components, and consumables:

- **Scope:** Tenant-scoped with manufacturer indexing (Siemens, Rockwell/Allen-Bradley, Schneider, Endress+Hauser, ABB, Rittal, Phoenix Contact).
- **Attributes:**
  - `sku`: Internal organization item code.
  - `manufacturer` & `modelSeries`: OEM brand and product line.
  - `partNumber`: Exact manufacturer order code.
  - `category`: Classification (`PLC_CPU`, `IO_MODULE`, `POWER_SUPPLY`, `INSTRUMENT_FLOW`, `INSTRUMENT_PRESSURE`, `CONTROL_VALVE`, `ENCLOSURE`, `NETWORK_SWITCH`, `CABLE`, `ACCESSORY`).
  - `specifications`: Dynamic technical attributes stored in JSONB (I/O channels, voltage ratings, ATEX zone ratings, enclosure IP rating).
  - `standardListPrice`: Baseline catalog price.
  - `unitOfMeasure`: `EA`, `MTR`, `SET`, `LOT`, `KG`.

### 3.2 Service Catalogue (`CatalogService`)

Standardized engineering, fabrication, and field services:

- **Service Types:**
  - `ENGINEERING`: PLC programming, SCADA screen graphics, DCS control loop configuration.
  - `DESIGN`: Electrical CAD schematics (EPLAN), panel layout drawings, P&ID drafting.
  - `FABRICATION`: Panel metal fabrication, busbar shaping, interior component mounting, wiring.
  - `TESTING_FAT_SAT`: Factory Acceptance Testing (FAT) in shop, Site Acceptance Testing (SAT) on site.
  - `INSTALLATION`: Field cable tray laying, junction box mounting, sensor glanding and termination.
  - `COMMISSIONING`: Loop checking, instrument zero/span calibration, cold/hot startup support.
  - `TRAINING`: Operations and maintenance classroom and hands-on site training.
  - `MAINTENANCE_AMC`: Annual Maintenance Contract preventive visits and breakdown support.
- **Attributes:** `serviceCode`, `unitOfMeasure` (`HOUR`, `DAY`, `MAN_MONTH`, `PANEL`, `TAG`), `standardHourlyRate`, `currency`.

### 3.3 Supplier Management & Special Price Agreements (SPA)

In industrial bidding, major OEM components are rarely quoted at list price. System integrators obtain project-specific **Supplier Quotations** (Special Price Agreements) with strict time validity:

- **`Supplier`:** Vendor account (`OEM_MANUFACTURER`, `AUTHORIZED_DISTRIBUTOR`, `PANEL_SHOP`, `FABRICATOR`, `LOGISTICS_PROVIDER`).
- **`SupplierProductMapping`:** Default supplier discount schedules and standard vendor lead times.
- **`SupplierQuotation` & `SupplierQuotationItem`:** Project-specific buyout quotation tracking:
  - `validUntil`: Validity date. If a customer delays bid acceptance past this date, supplier cost escalation risk is automatically highlighted.
  - `netUnitCost`: Verified net purchase cost after project discounts.
  - `leadTimeDays`: Factory delivery lead time essential for project scheduling.

### 3.4 Bill of Materials (BOM) & Assembly Pricing Semantics

The BOM is organized into logical functional groups matching industrial proposal structures:

- **Subsystem Groups:**
  - Control Panels (e.g. "Main PLC Panel - MCP-01", "Remote I/O Panel - RIO-02")
  - Field Instrumentation (e.g. "Level & Flow Transmitters")
  - Software & Compute (e.g. "SCADA Server, Historian, Client Workstations")
  - Engineering & Field Services (e.g. "Application Programming & Commissioning")
  - Freight, Packaging & Documentation (e.g. "Export Crating & Sea Freight")

- **Nested Assembly Pricing Modes (`assemblyPricingMode`):**
  1. **`ROLLED_UP`:** The parent item is a virtual subsystem header (e.g., "Custom PLC Panel Assembly"). Its total cost and selling price are computed strictly as the sum of its active child components ($\sum \text{children}$). Modifying a child item's cost or margin automatically bubbles up to the parent header. In client proposals, line items can be presented rolled into the header price or itemized, per proposal configuration.
  2. **`FIXED_KIT`:** The parent item has an explicitly fixed commercial contract selling price and cost sheet. Child components are attached for internal fabrication instructions, panel shop wiring schedules, or detailed scope of supply descriptions, but child selling prices are suppressed ($\$0$ on the commercial schedule) and **never** roll up to inflate the contract total.
  3. **`NONE`:** Standard standalone line item without child hierarchy.

- **Fractional Quantities:** Defined as `NUMERIC(12, 3)` in PostgreSQL, fully supporting precision units such as `12.500 MTR` of shielded cable or `4.250 KG` of copper busbar.

### 3.5 Optional & Alternative Line Items (`isOptional`)

In industrial proposals, integrators frequently present optional add-ons (e.g., "Add redundant hot-standby CPU + \$4,200" or "Add 2-year extended warranty + \$1,800"):

- **Segregation from Base Totals:** Items with `isOptional = true` are **strictly excluded** from base contract subtotals ($S_{subtotal, base}$), base taxes ($T_{tax, base}$), and base grand totals ($G_{total, base}$).
- **Independent Financial Calculus:** Every optional item retains its own landed unit cost, selling price, gross margin %, and line tax computation.
- **Rollup Summaries:** The version maintains separate rollups:
  - `baseSubtotal`
  - `optionalItemsSubtotal`
  - `baseTaxes`
  - `optionalItemsTaxes`
  - `baseGrandTotal` (the legally binding offer)
  - `combinedIndicativeTotal` ($G_{total, base} + G_{total, opt}$)
- **Approval Policy Evaluation:** Tenant approval policies can be configured to evaluate margin compliance on:
  - Base quotation only (default).
  - Each optional item individually (mandating that no optional item dips below the margin floor).
  - Combined indicative margin.

### 3.6 Cost Sheet & Landed Cost Breakdown

Every quotation version commits an immutable cost breakdown snapshot:

1. **Direct Material Cost ($C\_{mat}$):** Net purchase cost of all hardware components.
2. **Inbound Logistics & Customs ($C\_{log}$):** Freight, customs duty, port clearance, transit insurance.
3. **Direct Fabrication & Labor Cost ($C\_{fab}$):** Panel building hours $\times$ shop labor rate.
4. **Direct Engineering Cost ($C\_{eng}$):** Software development hours $\times$ engineering rate.
5. **Site & Field Service Cost ($C\_{site}$):** Commissioning man-days, travel, lodging, daily allowances.
6. **Factory Overhead Allocation ($C\_{oh}$):** Tenant-configured overhead burden percentage or labor burden.
7. **Warranty & Defect Provision ($C\_{war}$):** Contributed reserve for warranty period repairs (e.g. 1.5%).
8. **Cost of Financing ($C\_{fin}$):** Working capital cost if customer demands extended credit terms (e.g. 90 days).
9. **Contingency Reserve ($C\_{con}$):** Engineering risk reserve for novel or complex processes.

$$\text{Total Landed Cost } (C_{total}) = C_{mat} + C_{log} + C_{fab} + C_{eng} + C_{site} + C_{oh} + C_{war} + C_{fin} + C_{con}$$

### 3.7 Quotation (Aggregate Root) vs Quotation Version

- **`Quotation`:** The persistent commercial contract relationship. Retains permanent identity `quotationNumber` (e.g. `AZ-Q-2026-0042`). Maintains pointers to the customer, contact, source enquiry, and current active version.
- **`QuotationVersion`:** The immutable version snapshot (`versionNumber = 0, 1, 2, \dots`). Contains frozen copies of the item schedule, cost sheet, commercial terms, and approval records.

---

## 4. Entity State Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Created from Enquiry or Catalog
    DRAFT --> UNDER_REVIEW: Submitted to Approval Contract
    DRAFT --> CANCELLED: Abandoned by Sales

    UNDER_REVIEW --> APPROVED: Signed ApprovalProof Received
    UNDER_REVIEW --> REJECTED: Rejected by Approver (Return to DRAFT)

    APPROVED --> SENT: Dispatched to Customer (PDF Signed)
    APPROVED --> DRAFT: Unsent Recall by Author (Resets ApprovalProof)

    SENT --> REVISED: Customer Requests Changes (Spawns Rev N+1)
    SENT --> WON: Customer PO Received & Reconciled
    SENT --> LOST: Awarded Elsewhere / Cancelled by Client

    REVISED --> [*]: Version Locked as Historical Record
    WON --> [*]: Handed off to Sales Order (Phase 6)
    LOST --> [*]: Archived with Loss Reason
    CANCELLED --> [*]
```

### Invariant Rules Across States:

1. **Draft Mutation Only:** Item additions, quantity changes, cost adjustments, and margin overrides are permitted **strictly** in `DRAFT` status.
2. **Review Freeze:** The moment a version moves to `UNDER_REVIEW`, all write operations on items and terms are rejected by the domain kernel.
3. **Sent & Approved Immutability:** Once a version is marked `APPROVED`, `SENT`, `SUPERSEDED`, `WON`, or `LOST`, it cannot be altered. Changes require branching (`rev_number + 1`).
4. **Approval Proof Binding:** Approvals bind directly to the unique `QuotationVersion.id` and its cryptographically signed `ApprovalProof`. Modifying data after approval invalidates the signature and causes pre-dispatch verification to fail.
5. **Concurrency Protection:** Revision branching executes under a row-level pessimistic lock (`SELECT id FROM quotations WHERE id = $1 FOR UPDATE`) and a database unique constraint `UNIQUE (quotation_id, version_number)`.
