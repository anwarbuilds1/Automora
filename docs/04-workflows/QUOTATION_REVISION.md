# Quotation Revision Workflow: Automora

## 1. Quotation Revision Workflow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Sales as Sales Engineer
    participant System as Quotation Engine
    participant DB as PostgreSQL Database
    participant Approvals as Approval Engine
    actor Approver as Commercial Approver

    Sales->>System: Request "Create New Revision" on Quote AZ-Q-2026-0042 (Current: Rev 0)
    System->>DB: Assert Rev 0 is in 'SENT' status
    System->>DB: Mark Rev 0 as 'REVISED' (Permanently Immutable)
    System->>DB: Deep Clone Rev 0 BOM Items, Scope & Terms into Rev 1 (Status: 'DRAFT')
    DB-->>System: New Revision Created: Rev 1
    System-->>Sales: Open Rev 1 in Quotation Editor
    Sales->>System: Update Component Quantities & Apply 5% Additional Discount
    System->>System: Recalculate Margin (New Margin: 18.2%, below 20% threshold)
    Sales->>System: Submit Rev 1 for Approval
    System->>Approvals: Trigger Approval Matrix for Rev 1
    Approvals->>Approver: Notify Approver with Revision Diff (Rev 0 vs Rev 1)
    Approver->>Approvals: Review Diff & Approve Rev 1
    Approvals->>System: Mark Rev 1 as 'APPROVED'
    System-->>Sales: Rev 1 Approved; Client PDF Ready for Dispatch
```

---

## 2. Deep-Cloning & Lineage Rules

When `createRevision(quotationId)` is invoked:

1. **Identifier Preservation:** The root `quoteNumber` (e.g. `AZ-Q-2026-0042`) remains constant.
2. **Revision Number Increment:** `revisionNumber = previousRevisionNumber + 1`.
3. **Item Cloning:** All `QuotationItem` records are deep-cloned with new unique IDs, referencing the new `revision_id`.
4. **Approval State Reset:** All approval statuses reset to `PENDING`. Previous approvals for `Rev 0` do **not** carry over automatically, because commercial pricing or technical scope has changed.
5. **Diff Generation:** Automora computes a real-time diff between revisions:
   - Added BOM items.
   - Removed BOM items.
   - Unit price / cost variance.
   - Overall margin change ($\Delta \text{ Margin } \%$).
