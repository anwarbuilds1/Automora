# ADR-0006: Quotation Revision Immutability & Approval Invariants

## Status

**Accepted**

## Date

2026-11-12

## Context

In industrial automation bidding, quotations represent legally binding commercial commitments with substantial financial liabilities. Permitting in-place mutations of approved or sent quotations leads to disputes, loss of audit trails, and unauthorized margin discounts.

## Decision

We enforce absolute **Quotation Revision Immutability**:

1. **Immutable Snapshots:** Once a quotation revision transitions to `APPROVED` or `SENT`, it is permanently locked against item, price, or terms updates.
2. **Revision Branching:** Any customer-requested change requires creating a new revision (`rev_number + 1`), deep-cloning all line items, and transitioning the new revision through fresh approval policies.
3. **Approval Gating:** Low-margin or high-value quotations cannot be released or converted into Sales Orders without cryptographically verified approval signatures.

## Alternatives Considered

1. **Mutable Quotations with Change Logs:** Rejected. In-place edits frequently bypass approval workflows and create race conditions between client review and salesperson edits.

## Consequences

- **Positive:** Total commercial integrity, legally defensible audit records, complete protection against margin erosion.
- **Negative / Risks:** Slightly higher database storage footprint due to revision cloning (mitigated by PostgreSQL compression and standard retention policies).

## References

- [QUOTATION_REVISION.md](file:///home/anwar/Workspace/personal/automora/docs/04-workflows/QUOTATION_REVISION.md)
- [APPROVAL_WORKFLOW.md](file:///home/anwar/Workspace/personal/automora/docs/04-workflows/APPROVAL_WORKFLOW.md)
