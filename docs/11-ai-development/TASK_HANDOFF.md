# AI Session Task Handoff Guide: Automora

> **CANONICAL TEMPLATE REFERENCE:**  
> The authoritative schema for AI agent session handoffs is maintained at:  
> [`docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`](templates/AGENT_HANDOFF_TEMPLATE.md)  
> All agents and contributors transferring task context must use that template.

---

## Instructions for AI Agents & Contributors

At the conclusion of every AI agent working session or when transferring ownership of a task between agents or contributors:

1. **Mandatory State Reading Before Work:** Every incoming agent must read [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) first, establish its Before-Work baseline, and verify human authorization in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md).
2. **Complete the Handoff Template:** Copy [AGENT_HANDOFF_TEMPLATE.md](templates/AGENT_HANDOFF_TEMPLATE.md) and fill out both mandatory parts:
   - **Part A: Mandatory Before-Work Baseline:**
     - Task ID and scope boundaries.
     - Current project-state snapshot reference ([IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)).
     - Relevant phase and step ID.
     - Authorized scope and `AUTH` ID reference.
     - Existing repository state (branch, head commit, working tree).
     - Dependencies, frozen tasks, and active restrictions.
   - **Part B: Mandatory After-Work Reconciliation:**
     - Files changed and created (paths, actions, line counts).
     - Actual implementation status (using the 11 canonical statuses).
     - Automated verification commands and real executed results (all 6 quality gates).
     - Independent review result (Role 10 clean-context audit).
     - Remaining work and active blockers.
     - Documentation updates performed.
     - Updated project-state confirmation ([IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md)).
     - Next recommended action and human authorization requirement.
3. **Mandatory Project State Reconciliation:** **A task cannot be transferred as complete or marked CLOSED until [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) is reconciled.**
4. **No Phantom State:** Every handoff must report exact test results, file line counts, and real Git references.
