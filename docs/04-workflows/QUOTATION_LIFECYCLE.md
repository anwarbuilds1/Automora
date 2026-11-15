# Quotation Lifecycle & State Machine: Automora

## 1. Quotation Lifecycle Diagram

```mermaid
stateDiagram-v2
    [*] --> Draft: Created from Enquiry (Rev 0)
    Draft --> UnderReview: Submitted for Commercial Approval
    UnderReview --> Approved: All Required Approvers Sign Off
    UnderReview --> Rejected: Approver Rejects / Requests Revision (Terminal for Rev)
    Rejected --> Revised: User Branches New Revision
    Revised --> Draft: New Revision Initialized (Rev N+1)
    Approved --> Sent: Dispatched to Client (PDF Generated)
    Sent --> Won: Purchase Order Received
    Sent --> Lost: Client Awarded Elsewhere / Cancelled
    Sent --> Revised: Client Demands Changes (Creates Rev N+1)
    Revised --> Draft: New Revision Initialized
    Won --> [*]
    Lost --> [*]
```

---

## 2. Quotation States & Transition Constraints

| State              | Allowed Operations                                                | Transition Preconditions                                        |
| :----------------- | :---------------------------------------------------------------- | :-------------------------------------------------------------- |
| **`DRAFT`**        | Edit BOM, adjust markup, add line items, modify commercial terms. | Must have at least one line item and positive calculated cost.  |
| **`UNDER_REVIEW`** | Read-only. Approvers can approve, reject, or comment.             | Margin calculation must be verified; locked against editing.    |
| **`APPROVED`**     | Read-only. Ready for client PDF dispatch.                         | All required tiers in the approval matrix must be signed off.   |
| **`REJECTED`**     | Read-only. Terminal for this revision number.                     | One or more required approvers rejected or requested revisions. |
| **`SENT`**         | Client viewing, follow-up logging, revision creation.             | Immutable. Cannot alter items or prices.                        |
| **`REVISED`**      | Terminal for this revision number.                                | Automatically branches into a new active revision (`Rev + 1`).  |
| **`WON`**          | Locked. Ready for Sales Order conversion.                         | Verified against signed customer purchase order (PO).           |
| **`LOST`**         | Locked. Archived for pipeline analytics.                          | Mandatory loss reason (Price, Delivery Time, Brand Preference). |

---

## 3. Commercial Invariant Guarantees

1. **No Dispatch Without Approval:** If an approval policy is active and the quote is in `DRAFT` or `UNDER_REVIEW`, the PDF download for client dispatch is disabled and watermarked "DRAFT - NOT FOR COMMERCIAL RELEASE".
2. **Revision Locking:** Once a quote transitions to `SENT`, any further editing must be done on a newly generated revision (`Rev 1`, `Rev 2`).
