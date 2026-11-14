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
        +JSON settings
    }

    class Customer {
        +UUID id
        +UUID organizationId
        +String name
        +String code
        +String customerType
        +String industry
        +String status
    }

    class Contact {
        +UUID id
        +UUID customerId
        +String firstName
        +String lastName
        +String email
        +Boolean isPrimary
    }

    class Lead {
        +UUID id
        +UUID organizationId
        +UUID customerId
        +String title
        +String status
        +Decimal estimatedValue
        +String lostReason
    }

    class TechnicalEnquiry {
        +UUID id
        +UUID organizationId
        +String enquiryNumber
        +UUID customerId
        +UUID contactId
        +UUID leadId
        +String title
        +String applicationType
        +JSON plantSiteInfo
        +String priority
        +String status
        +String rejectionReason
    }

    class EnquiryRequirement {
        +UUID id
        +UUID enquiryId
        +String title
        +String technicalParameter
        +String requiredValue
        +String unit
        +String dataType
        +Boolean isMandatory
        +String status
    }

    class TechnicalReview {
        +UUID id
        +UUID enquiryId
        +UUID reviewerId
        +String reviewStatus
        +String feasibilityAssessment
        +String outcome
        +String technicalObservations
    }

    class EnquiryClarification {
        +UUID id
        +UUID enquiryId
        +UUID requirementId
        +String question
        +String customerResponse
        +String status
    }

    class EnquiryDocument {
        +UUID id
        +UUID enquiryId
        +String documentName
        +String documentType
        +String storageReference
        +String mimeType
        +BigInt fileSizeBytes
    }

    Organization "1" --> "*" Customer
    Customer "1" --> "*" Contact
    Organization "1" --> "*" Lead
    Lead "0..1" --> "*" TechnicalEnquiry
    Customer "1" --> "*" TechnicalEnquiry
    TechnicalEnquiry "1" --> "*" EnquiryRequirement
    TechnicalEnquiry "1" --> "*" TechnicalReview
    TechnicalEnquiry "1" --> "*" EnquiryClarification
    TechnicalEnquiry "1" --> "*" EnquiryDocument
```

---

## 2. Bounded Context Breakdown

### 2.1 Identity & Organization Context

- **Organization:** The subscribing tenant company (e.g. AZtec Automation Solutions).
- **User:** An individual operating under an assigned global identity.
- **OrganizationMembership:** The binding between a user and an organization with status (`ACTIVE`, `INVITED`, `SUSPENDED`).
- **Role & Permission:** System role or custom tenant role mapping to granular system capabilities.

### 2.2 CRM Context

- **Customer:** A commercial account (OEM, End User, System Integrator, Distributor) with legal business name, optional tenant-scoped code, tax identifiers (GSTIN, PAN), billing/shipping addresses, and status (`ACTIVE`, `INACTIVE`, `BLOCKED`, `ARCHIVED`).
- **Contact:** An individual contact associated with a customer account (`firstName`, `lastName`, `designation`, `department`, `email`, `phone`, `isPrimary`). Exactly one primary contact per customer is maintained automatically.
- **Lead (Aggregate Root):** An industrial sales opportunity with `title`, `source`, `priority`, `status`, optional customer/contact binding, `estimatedValue`, `currency`, and `assignedTo` (active employee membership). Follows a strict state machine: `NEW -> CONTACTED -> NURTURING -> QUALIFIED -> CONVERTED / DISQUALIFIED`. Disqualification strictly requires non-empty `lostReason`.
- **FollowUp:** Scheduled sales outreach task (`CALL`, `EMAIL`, `IN_PERSON_MEETING`, `ONLINE_MEETING`, `SITE_VISIT`) with assigned employee, outcome recording, and status (`PENDING`, `COMPLETED`, `CANCELLED`, `OVERDUE`).
- **CrmActivity:** Immutable chronological audit event tracking changes across customers, contacts, leads, and follow-ups.

### 2.3 Technical Enquiry Context (Phase 2B)

- **TechnicalEnquiry (Aggregate Root):** Formal industrial enquiry/RFQ from receipt through technical evaluation to quotation readiness.
  - Lifecycle: `RECEIVED -> UNDER_REVIEW -> CLARIFICATION_REQUIRED -> TECHNICALLY_ACCEPTED / TECHNICALLY_REJECTED -> ON_HOLD -> QUOTATION_READY -> CLOSED`.
  - Invariants: Cannot become `QUOTATION_READY` without an accepted technical review; `TECHNICALLY_REJECTED` strictly requires non-empty `rejectionReason`.
- **EnquiryRequirement (Entity):** Structured engineering specifications (I/O counts, fieldbus protocols, ambient temperature limits, hazardous zone ATEX ratings, sil levels).
- **TechnicalReview (Entity):** Feasibility evaluation performed by an assigned technical review engineer (`FEASIBLE`, `FEASIBLE_WITH_DEVIATIONS`, `NOT_FEASIBLE`) yielding an outcome (`ACCEPTED`, `REJECTED`, `CLARIFICATION_REQUIRED`).
- **EnquiryClarification (Entity):** Engineering clarification thread raised to customer or sales team (`OPEN -> IN_PROGRESS -> RESOLVED / WAIVED`).
- **EnquiryDocument (Entity):** RFQ document metadata pointing to cloud object storage (`storageReference`) leaving PostgreSQL free of raw binary blobs.
- **EnquiryActivity (Entity):** Immutable chronological timeline recording technical reviews, clarification events, and status changes.

### 2.4 Quotation & BOM Context (Phase 3)

- **Quotation (Aggregate Root):** Commercial container for a bidding opportunity with a permanent identifier (`quoteNumber`, e.g. `AZ-Q-2026-0042`). Requires an accepted `QUOTATION_READY` enquiry.
- **QuotationRevision (Entity):** An immutable versioned state of the quote (`Rev 0`, `Rev 1`). Contains all financial rollups, payment terms, and validity dates.
- **QuotationItem (Entity):** Line items representing hardware components, panel enclosures, PLC modules, engineering labor hours, or testing fees.

### 2.5 Approval Context (Phase 4)

- **ApprovalPolicy:** Tenant-configured rules defining who must sign off based on margin % and total value.
- **ApprovalRequest:** An active or historical approval transaction tied to a specific `QuotationRevision`.
