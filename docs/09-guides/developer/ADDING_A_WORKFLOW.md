# Developer Guide: Adding a Workflow / State Machine

## 1. Principles of Workflow Implementation

In Automora, workflows (such as Quotation Approval or Order Conversion) are implemented as deterministic finite state machines.

---

## 2. Steps to Add a Workflow

1. **Model the State Machine in Markdown:**
   - Draw the Mermaid state diagram in `docs/04-workflows/<WORKFLOW_NAME>.md`.
2. **Define State Enum & Valid Transitions:**
   - Create a typed state transition map in the domain entity:
     ```ts
     export type QuotationState = 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'SENT' | 'REVISED';

     const VALID_TRANSITIONS: Record<QuotationState, QuotationState[]> = {
       DRAFT: ['UNDER_REVIEW'],
       UNDER_REVIEW: ['APPROVED', 'DRAFT'],
       APPROVED: ['SENT'],
       SENT: ['REVISED', 'WON', 'LOST'],
       REVISED: ['DRAFT'],
     };
     ```
3. **Guard Transitions with Invariants:**
   - Reject invalid transitions with a typed `DomainError('INVALID_STATE_TRANSITION')`.
4. **Publish Transition Events:**
   - On successful transition, emit a domain event to the event bus.
5. **Add Comprehensive Unit Tests:**
   - Test every valid and invalid transition branch.
