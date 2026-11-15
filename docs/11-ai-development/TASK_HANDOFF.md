# AI Session Task Handoff Guide: Automora

> **CANONICAL TEMPLATE REFERENCE:**  
> The authoritative 10-section schema for AI agent session handoffs is maintained at:  
> [`docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`](templates/AGENT_HANDOFF_TEMPLATE.md)  
> All agents and contributors transferring task context must use that template.

---

## Instructions for Outgoing Agents

At the conclusion of every AI agent working session or when transferring ownership of a task between agents or contributors:

1. **Copy the Template:** Copy `docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`.
2. **Complete All 10 Sections:**
   - Section 1: Session & Task Metadata (Task ID, status, branch, dates).
   - Section 2: Objective Completed in this Session.
   - Section 3: Current Working Tree & Git Status.
   - Section 4: Test & Verification State (All 6 quality gates).
   - Section 5: Inventory of Created & Modified Files.
   - Section 6: Blockers, Obstacles & Incomplete Items.
   - Section 7: Domain Invariants, Architectural Rules & Active Constraints.
   - Section 8: Immediate Actionable Next Steps.
   - Section 9: Critical Warnings, Traps & Anti-patterns to Avoid.
   - Section 10: Verification Hash & Sign-off.
3. **No Phantom State:** Every handoff must report exact test results and file line counts.
