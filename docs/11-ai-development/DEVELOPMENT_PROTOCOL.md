# AI Agent Development Protocol: Automora

Every AI coding agent operating in the Automora repository must follow this non-negotiable protocol for every task, aligned with the [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), the [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), the [Task Lifecycle Specification](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md), the [Human Authorization Register](HUMAN_AUTHORIZATION_REGISTER.md), and [AGENTS.md](../../AGENTS.md).

---

## 1. Mandatory BEFORE-WORK Protocol (The 9 Pre-Flight Checks)

Before starting ANY task—including reading source code to plan edits, authoring execution plans, or modifying files—every AI agent (the Antigravity coordinator and all 10 specialized agent roles) MUST execute this exact sequence:

1. **Read `IMPLEMENTATION_STATE.md` First:** Ground in [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) as the repository's sole canonical live project-status document. Verify current phase, active task, latest completed task, and frozen boundaries.
2. **Read `AGENTS.md` and `DEVELOPMENT_PROTOCOL.md`:** Review the core governance rules, the 15 mandatory instructions, quality gates, and operating protocols in [AGENTS.md](../../AGENTS.md) and this document.
3. **Read Relevant Master Plan & Phase Execution Plan:** Consult [MASTER_DEVELOPMENT_PLAN.md](MASTER_DEVELOPMENT_PLAN.md) and the governing phase plan registered in [PHASE_PLAN_REGISTER.md](PHASE_PLAN_REGISTER.md) (under `phases/`) for architectural context and milestone objectives.
4. **Read Relevant Architecture Decisions (ADRs) & Technical Docs:** Review binding ADRs in `docs/10-decisions/adr/` and domain specifications to understand design invariants and edge runtime constraints.
5. **Inspect Repository & Git Working-Tree State:** Execute `git status`, verify the current branch, and inspect uncommitted or untracked changes. Assert you are on an authorized working branch (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`). Direct work on `main` is strictly prohibited.
6. **Identify Task ID & Authorized Scope:** Confirm the initiative has a stable Task ID (`PROD-XXX`, `INFRA-XXX`, `ARCH-XXX`, `SEC-XXX`, `GOV-XXX`, `DISC-XXX`) in [MASTER_DEVELOPMENT_PLAN.md](MASTER_DEVELOPMENT_PLAN.md). Define strict file and capability boundaries.
7. **Confirm Permitted Human Authorization:** Verify in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md) that an explicit, active `AUTH` entry permits the requested work. **An agent MUST NOT start implementation if authorization is absent, ambiguous, or conflicts with an existing restriction.**
8. **Identify Dependencies, Frozen Tasks & Existing Modifications:** Verify that prerequisite tasks are `VERIFIED`/`CLOSED`, verify no target task or dependency is marked `FROZEN`, and confirm that existing working-tree changes will not be trampled.
9. **Report Any Contradiction Before Proceeding:** If any discrepancy exists between repository reality, Git state, and planning documentation, halt and document the contradiction before modifying code or plans.

---

## 2. Mandatory AFTER-WORK Protocol (The 11 Post-Flight Checks)

Every task must conclude with comprehensive verification and canonical project-state reconciliation. Before declaring any task complete or submitting for review, the coordinating agent MUST execute this exact sequence:

1. **Inspect Actual File Changes:** Run `git diff` and `git status --short`. Confirm that only authorized files within the declared task scope were modified or created.
2. **Verify Against Authorized Scope:** Audit implementation or documentation against the specific scope authorized in the human authorization register. Verify zero scope creep and zero unrequested architectural changes.
3. **Run Relevant Verification Commands:** Execute all required automated quality gates:
   - `pnpm check-size` (100% source files strictly $\le 250$ LOC).
   - `pnpm lint` (zero ESLint errors, warnings, or module boundary violations).
   - `pnpm typecheck` (`tsc --noEmit` exits with 0 errors in strict mode).
   - `pnpm format:check` (100% Prettier compliance).
   - `pnpm lint:links` (zero broken relative markdown links or anchors).
   - `pnpm test` (100% unit and integration tests passing against live PostgreSQL).
4. **Record Actual Test Results:** Log real execution metrics (exact test suites, passed tests, execution environments), never expected, cached, or fabricated results.
5. **Update `IMPLEMENTATION_STATE.md`:** Reconcile all 9 sections of [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) (current execution status, test counts, repository status, next actions).
6. **Update `MASTER_DEVELOPMENT_PLAN.md`:** Update task registry entries, progress summaries, and milestone projections in [MASTER_DEVELOPMENT_PLAN.md](MASTER_DEVELOPMENT_PLAN.md) whenever task progress or plans change.
7. **Update `HUMAN_AUTHORIZATION_REGISTER.md`:** Record new authorization events, completions, or validity transitions in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md).
8. **Update Task Handoff & Phase Plans:** Update the governing phase plan under `phases/` and author an agent handoff using [AGENT_HANDOFF_TEMPLATE.md](templates/AGENT_HANDOFF_TEMPLATE.md).
9. **Record Blockers, Deferred Items & Unresolved Decisions:** Explicitly document any unresolved edge cases, deferred features, or preserved neutral decisions (e.g. Supavisor vs Hyperdrive).
10. **Record Next Recommended Action & Authorization Requirement:** Clearly state the recommended subsequent action and identify whether it requires human authorization before execution.
11. **Independent Reviewer Verification:** Submit the diff and documentation to the _Independent Code & Plan Reviewer Agent_ (Role 10) in a clean context window to verify that status documentation matches repository reality.

> [!CAUTION]
> **State Reconciliation Invariant:**  
> **A task cannot be declared CLOSED until project-state reconciliation is complete.**  
> If a task fails or is interrupted, the agent must update `IMPLEMENTATION_STATE.md` to reflect the actual partial progress. Never leave a previous status misleadingly marked as current.

---

## 3. Mandatory Canonical Status Vocabulary

All tasks, phases, and initiatives across all Automora governance manifests must strictly use the following 11 canonical statuses. Do not collapse approval, authorization, implementation, verification, and closure into a single ambiguous status:

| Status                          | Exact Definition & Entry Condition                                                                                                                           |      Authorized Role       |
| :------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------: |
| **`PROPOSED`**                  | Suggested and formulated; not yet approved by human leadership.                                                                                              |     Human or AI Agent      |
| **`APPROVED`**                  | Scope, design, or phase plan formally approved by human lead; **implementation is not automatically authorized**.                                            | **Human Authorizer ONLY**  |
| **`AUTHORIZED`**                | Explicitly permitted to execute implementation or research via an active `AUTH` entry in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md). | **Human Authorizer ONLY**  |
| **`IN PROGRESS`**               | Active implementation, research, or documentation modifications underway on an isolated branch.                                                              |     Assigned AI Agent      |
| **`IMPLEMENTED`**               | Code or documentation written, committed to branch, and adhering to architectural boundaries.                                                                |     Assigned AI Agent      |
| **`VERIFIED`**                  | All required verification evidence exists; automated quality gates, live tests, and independent review pass.                                                 |   AI QA / Reviewer Agent   |
| **`CLOSED`**                    | Verification, documentation reconciliation, and required reviews are fully complete; PR merged; state synchronized.                                          | Implementation Coordinator |
| **`BLOCKED`**                   | Cannot proceed due to an unmet dependency, technical impediment, or failing invariant.                                                                       |     Human or AI Agent      |
| **`DEFERRED`**                  | Intentionally postponed to a subsequent release milestone or phase.                                                                                          | **Human Authorizer ONLY**  |
| **`FROZEN`**                    | Explicitly prohibited from proceeding until formal human review and authorization are granted.                                                               | **Human Authorizer ONLY**  |
| **`AWAITING HUMAN ACCEPTANCE`** | Technical work and verification are complete, but final formal human acceptance is outstanding.                                                              | Implementation Coordinator |
