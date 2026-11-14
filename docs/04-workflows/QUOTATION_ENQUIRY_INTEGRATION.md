# Quotation & Enquiry Integration Specification: Automora (Phase 3)

## 1. Context & The Hand-off Boundary

In the Automora modular monolith architecture:

- **Phase 2A (`crm`):** Manages customer accounts, contacts, and early-stage sales leads.
- **Phase 2B (`enquiries`):** Manages technical RFQ intake, engineering specification structuring, feasibility evaluation, and technical clarification loops.
- **Phase 3 (`quotations`):** Converts technically accepted RFQ specifications into accurate, costed, and approved commercial proposals.

The hand-off from Enquiry to Quotation occurs when an enquiry reaches the **`QUOTATION_READY`** milestone.

---

## 2. Hand-off Preconditions & Invariant Checks

The quotation creation service evaluates four mandatory domain invariants before initializing a quotation:

```mermaid
flowchart TD
    REQ["Request: createQuotationFromEnquiry(enquiryId)"] --> FETCH["Fetch Enquiry via EnquiryModule.enquiryService.getEnquiry()"]

    FETCH --> C0{"customer.status === 'ACTIVE'?"}
    C0 -- "No" --> ERR0["DomainError: 'Cannot quote for INACTIVE or BLOCKED customer.'"]

    C0 -- "Yes" --> C1{"enquiry.status === 'QUOTATION_READY'?"}
    C1 -- "No" --> ERR1["DomainError: 'Cannot quote an enquiry that is not QUOTATION_READY.'"]

    C1 -- "Yes" --> FETCH_REV["Fetch Latest Review via EnquiryModule.reviewService"]
    FETCH_REV --> C2{"review.outcome === 'ACCEPTED'?"}
    C2 -- "No" --> ERR2["DomainError: 'Technical review must be ACCEPTED prior to quotation.'"]

    C2 -- "Yes" --> FETCH_SPECS["Fetch Requirements via EnquiryModule.requirementService"]
    FETCH_SPECS --> C3{"Are any mandatory requirements in 'NOT_FEASIBLE'?"}
    C3 -- "Yes" --> ERR3["DomainError: 'Unresolved infeasible requirements block quotation.'"]

    C3 -- "No" --> INIT["Initialize Quotation Aggregate & Rev 0 in Atomic Transaction"]
```

1. **Customer Active Verification:** The customer account in CRM must have `status === 'ACTIVE'`. Inactive or credit-blocked accounts cannot be quoted.
2. **State Assertion:** The enquiry must be in `QUOTATION_READY` status. An enquiry in `RECEIVED`, `UNDER_REVIEW`, or `CLARIFICATION_REQUIRED` is strictly blocked.
3. **Review Clearance:** The latest `TechnicalReview` must be in `ACCEPTED` outcome.
4. **Requirement Validation:** Zero mandatory requirements can remain in `NOT_FEASIBLE` status without an approved deviation.

---

## 3. Cardinality: Support for Multiple Quotations per Enquiry

In industrial automation, system integrators frequently prepare **multiple alternative quotation proposals** for a single technical enquiry:

- **Proposal A:** Premium Tier (e.g. Siemens S7-1500 with redundant CPUs and fieldbus I/O).
- **Proposal B:** Value Tier (e.g. Siemens S7-1200 or Schneider Modicon M241 with hardwired I/O).

Therefore, the relationship between `TechnicalEnquiry` and `Quotation` is strictly **One-to-Many (`1 -> *`)**:

- An enquiry can spawn multiple independent quotation aggregates (`Quotation`), each maintaining its own revision sequence (`Rev 0`, `Rev 1`).
- Each quotation aggregate carries its unique `quotationNumber` and commercial terms.

---

## 4. Data Preservation without Duplication

To maintain database normalization and prevent data divergence between CRM, Enquiries, and Quotations:

| Domain Concept                 | Storage Strategy in Quotations                                               | Data Integrity Guarantee                                                                                     |
| :----------------------------- | :--------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **Customer**                   | Stored as `customer_id UUID` foreign key referencing `customers(id)`.        | Normalized. Changes to customer billing address in CRM reflect across platform.                              |
| **Contact**                    | Stored as `contact_id UUID` foreign key referencing `customer_contacts(id)`. | Normalized. Points to the designated RFQ recipient in CRM.                                                   |
| **Lead Reference**             | Stored as `lead_id UUID` foreign key referencing `leads(id)`.                | Enables end-to-end pipeline attribution: Lead $\rightarrow$ Enquiry $\rightarrow$ Quote $\rightarrow$ Order. |
| **Source Enquiry**             | Stored as `enquiry_id UUID` foreign key referencing `enquiries(id)`.         | Links quotation permanently to the originating engineering evaluation.                                       |
| **Technical Requirements**     | **Deep Snapshot** into `technical_scope_snapshot` in `QuotationVersion`.     | **Frozen Baseline.** Preserves the exact parameters quoted even if the live enquiry is later edited.         |
| **Drawings & RFQ Attachments** | Referenced via `storage_reference` pointers to `enquiry_documents`.          | **Zero Duplication.** PDF single-line diagrams (SLDs) and P&IDs are not re-uploaded.                         |

---

## 5. Technical Scope Snapshot & Enquiry Drift Handling

When `Rev 0` is initialized from an enquiry, the engine reads all `EnquiryRequirement` records and compiles an immutable JSONB snapshot stored in `QuotationVersion.technical_scope_snapshot`:

```json
{
  "sourceEnquiryId": "7b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "sourceEnquiryNumber": "ENQ-2026-0089",
  "sourceEnquiryUpdatedAt": "2026-11-12T19:45:00.000Z",
  "technicalReviewId": "8c2deb4d-4b7d-4bad-9bdd-3b0d7b3dcb7e",
  "applicationType": "SCADA_MIGRATION",
  "plantSiteInfo": {
    "plantName": "Detroit Assembly Plant",
    "ambientTemperature": "35C max",
    "hazardousAreaZone": "Zone 2",
    "powerSupply": "24V DC / 120V AC"
  },
  "specifications": [
    {
      "requirementId": "e3b0c442-98fc-1c14-9afbf4c8996fb924",
      "title": "PLC IO Count",
      "technicalParameter": "Digital Inputs / Outputs",
      "requiredValue": "256 DI, 128 DO",
      "unit": "channels",
      "isMandatory": true,
      "feasibilityStatus": "FEASIBLE"
    }
  ],
  "inclusions": [
    "PLC CPU, Power Supply and IO modules per schedule",
    "EPLAN schematic generation and panel wiring",
    "FAT at integrator facility prior to dispatch"
  ],
  "exclusions": [
    "Field cable tray installation and plant civil works",
    "Primary 415V AC incoming feeder cabling"
  ]
}
```

### 5.1 Subsequent Enquiry Modification (Drift Management)

If the customer subsequently updates the technical enquiry (e.g., adding 32 analog inputs):

1. **Existing Quotations Remain Untouched:** Existing quotation versions are immutable snapshots and do not silently mutate.
2. **Advisory Drift Detection:** When an estimation engineer opens a quotation draft whose source enquiry has a more recent `updated_at` timestamp than `sourceEnquiryUpdatedAt`, the system displays an advisory alert:
   > _"Source enquiry was modified on [date] after this quotation was initialized. Technical scope diff detected. Would you like to review changes or resynchronize scope into a new revision?"_
3. **Controlled Scope Resync:** Resynchronizing scope into a quotation requires branching a new revision (`Rev N+1`), preserving complete audit traceability.
