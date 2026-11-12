# Domain Model & Core Entities: Automora

## 1. Domain Entities & Aggregate Roots

The domain model is divided into distinct bounded contexts. Each context owns specific aggregate roots, entities, and value objects.

```mermaid
classDiagram
    class Organization {
        +UUID id
        +String name
        +String slug
        +String currency
        +Decimal minMarginThreshold
    }

    class Lead {
        +UUID id
        +UUID organizationId
        +String companyName
        +String status
        +Decimal estimatedValue
    }

    class Enquiry {
        +UUID id
        +UUID organizationId
        +UUID leadId
        +String title
        +JSON specifications
    }

    class Quotation {
        +UUID id
        +UUID organizationId
        +UUID enquiryId
        +String quoteNumber
        +Int currentRevisionNumber
        +String status
    }

    class QuotationRevision {
        +UUID id
        +UUID quotationId
        +Int revisionNumber
        +Decimal totalHardwareCost
        +Decimal totalLaborCost
        +Decimal sellingPrice
        +Decimal grossMarginPercent
        +String approvalStatus
    }

    class QuotationItem {
        +UUID id
        +UUID revisionId
        +String itemType
        +String partNumber
        +String description
        +Int quantity
        +Decimal unitCost
        +Decimal unitPrice
    }

    class ApprovalRequest {
        +UUID id
        +UUID revisionId
        +String requiredTier
        +UUID approverUserId
        +String status
        +DateTime approvedAt
    }

    Organization "1" --> "*" Lead
    Lead "1" --> "*" Enquiry
    Enquiry "1" --> "*" Quotation
    Quotation "1" --> "*" QuotationRevision
    QuotationRevision "1" --> "*" QuotationItem
    QuotationRevision "1" --> "*" ApprovalRequest
```

---

## 2. Bounded Context Breakdown

### 2.1 Identity & Organization Context

- **Organization:** The subscribing tenant company (e.g. AZtec Automation Solutions).
- **User:** An individual operating under an assigned role (e.g. `SALES_ENGINEER`, `ESTIMATION_ENGINEER`).
- **Branch / Facility:** Physical office or manufacturing plant owned by the organization.

### 2.2 CRM & Enquiry Context

- **Lead:** A prospective customer or opportunity.
- **CustomerAccount:** A verified commercial entity with tax ID, credit terms, and billing address.
- **Enquiry:** A technical RFQ containing industrial specifications, site environmental constraints, and required delivery timelines.

### 2.3 Quotation & BOM Context

- **Quotation (Aggregate Root):** Represents the commercial container for a bidding opportunity with a permanent identifier (`quoteNumber`, e.g. `AZ-Q-2026-0042`).
- **QuotationRevision (Entity):** An immutable versioned state of the quote (`Rev 0`, `Rev 1`). Contains all financial rollups, payment terms, and validity dates.
- **QuotationItem (Entity):** Line items representing hardware components, panel enclosures, PLC modules, engineering labor hours, or testing fees.

### 2.4 Approval Context

- **ApprovalPolicy:** Tenant-configured rules defining who must sign off based on margin % and total value.
- **ApprovalRequest:** An active or historical approval transaction tied to a specific `QuotationRevision`.
