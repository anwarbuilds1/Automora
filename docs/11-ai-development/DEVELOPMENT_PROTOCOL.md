# AI Agent Development Protocol: Automora

Every AI coding agent operating in the Automora repository must follow this non-negotiable protocol for every task, aligned with the [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), the [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), the [Task Lifecycle Specification](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md), and the [Multi-Contributor Coordination Protocol](MULTI_CONTRIBUTOR_COORDINATION.md).

---

## 1. Mandatory Start-of-Task Protocol (The 11 Pre-Flight Checks)

Before inspecting code to plan edits or writing code, Antigravity and assigned AI agents MUST execute this sequence:

1. **Inspect Git Status:** Run `git status` to confirm a clean working tree and assert you are on an isolated branch (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`). Direct work on `main` is strictly prohibited.
2. **Read Master Plan:** Read [MASTER_DEVELOPMENT_PLAN.md](MASTER_DEVELOPMENT_PLAN.md) to understand overall product phase goals, current milestone, and active priorities.
3. **Read Implementation State:** Read [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) to ground in the current repository baseline and active frozen states.
4. **Locate Task ID:** Verify the initiative has an assigned Task ID (`PROD-XXX`, `INFRA-XXX`, `ARCH-XXX`, `SEC-XXX`, `GOV-XXX`) in the Master Task Registry. If unassigned, stop and register it.
5. **Read Governing Phase Plan:** Locate the phase plan in [PHASE_PLAN_REGISTER.md](PHASE_PLAN_REGISTER.md) and read the phase specification under `phases/` (e.g. `PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`).
6. **Read or Author Step Execution Plan:** Inspect or author the specific step plan using the [Step Execution Plan Template](templates/STEP_EXECUTION_PLAN_TEMPLATE.md).
7. **Read Governing ADRs:** Read all applicable ADRs in `docs/10-decisions/adr/` for binding architectural contracts.
8. **Confirm Task Authorization:** Assert that the task has been formally authorized by a human lead. If authorization is absent, stop and await explicit human approval.
9. **Identify Permitted vs Prohibited Files:** Enforce encapsulation boundaries. Never touch files outside the declared module boundary (`src/modules/<name>/`).
10. **Confirm Dependencies & Invariants:** Verify that preceding steps are `VERIFIED` and all automated quality gates are green.
11. **Assert Zero Conflicting Active Tasks:** Verify no other agent or human contributor is actively modifying the same module or architectural contracts.

---

## 2. Mandatory End-of-Task Protocol (The 13 Post-Flight Checks)

Antigravity and assigned AI agents MUST execute this sequence before declaring any task complete:

1. **Inspect Complete Diff:** Run `git diff` and verify that only authorized files were created or modified.
2. **Run Quality Gates:** Execute `pnpm check-size` (100% files $\le 250$ LOC), `pnpm lint` (0 ESLint errors/boundary violations), `pnpm typecheck` (`tsc --noEmit` clean exit), `pnpm format:check`.
3. **Run Automated Test Suite:** Execute `pnpm test` asserting 100% of unit and integration tests pass against live PostgreSQL.
4. **Validate Documentation Links:** Execute `pnpm lint:links` (zero broken relative markdown links permitted).
5. **Record Test Results & Evidence:** Log exact counts of passed tests, test suites, and verified scenarios in the step plan or PR description.
6. **Record Limitations & Failure Modes:** Explicitly document any unresolved edge cases, known risks, or environment constraints.
7. **Obtain Independent Review:** Submit the PR and diff for review by the Independent Reviewer Agent (Role 10) using a clean context window.
8. **Update Step Execution Plan:** Mark step as `VERIFIED` with test evidence links.
9. **Update Phase Plan:** Update status and checklist in the governing phase plan under `phases/`.
10. **Update Master Plan:** Update `MASTER_DEVELOPMENT_PLAN.md` if roadmap, scope, milestones, or dependencies are affected per the 12 update triggers.
11. **Update Implementation State:** Reconcile [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) with latest counts and status.
12. **Author Agent Handoff / PR Description:** Fill out the [Agent Handoff Template](templates/AGENT_HANDOFF_TEMPLATE.md) or the 11-section PR template.
13. **Stop at Authorization Boundary:** Halt and await explicit human acceptance (`ACCEPTED`). **A task is not CLOSED until all records are reconciled and accepted by human review.**
