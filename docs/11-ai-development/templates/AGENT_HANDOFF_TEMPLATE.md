# AI Agent Session Handoff Template: Automora

> **USAGE INSTRUCTIONS FOR AI CODING AGENTS & HUMAN CONTRIBUTORS:**  
> Use this template at the conclusion of every AI agent working session or when transferring ownership of a task between agents or between humans and agents.  
> Both the **Before-Work Baseline** and **After-Work Reconciliation** sections are mandatory. This document guarantees deterministic, auditable task transitions without reliance on conversational memory.

---

# AI Session Handoff: [Task ID / Title]

## Part A: Mandatory Before-Work Baseline

### 1. Task Identification & Context

- **Task ID:** `[PROD-XXX.Y | INFRA-XXX.Y | ARCH-XXX | SEC-XXX | GOV-XXX | DISC-XXX]` _(Stable Task ID)_
- **Governing Phase ID:** `PROD-PHASE-[XX]` _(Phase ID from the 17 parent phases / 19 discrete units)_
- **Target Step ID:** `[e.g. Step 2A.1 / Subtask 01.1]`
- **Current Project-State Snapshot Reference:** Grounded in [IMPLEMENTATION_STATE.md](../IMPLEMENTATION_STATE.md) (Synchronized as of `[Date/Commit]`).
- **Initiative Title:** `[Initiative Name]`

### 2. Authorized Scope & Governance Boundaries

- **Human Authorization Reference:** `[AUTH-YYYYMMDD-XX]` from [HUMAN_AUTHORIZATION_REGISTER.md](../HUMAN_AUTHORIZATION_REGISTER.md)
- **Authorized Scope Description:** `[Explicit functional and technical scope authorized by human lead]`
- **Strict Scope Boundaries & Prohibitions:** `[Explicit non-goals, frozen boundaries, forbidden file paths]`

### 3. Baseline Repository & Working Tree State

- **Active Git Branch:** `[e.g. feat/phase-4-approval-matrix | docs/gov-007-state-sync]`
- **Head Commit Hash:** `[git rev-parse HEAD]`
- **Working Tree Cleanliness:** `[Clean | List of pre-existing unstaged modifications to preserve]`
- **Active Dependencies & Invariants:** Preceding steps verified; zero dependencies marked `FROZEN`.

---

## Part B: Mandatory After-Work Reconciliation

### 4. Implementation Inventory & File Mutations

- **Actual Implementation Status:** `[PROPOSED | APPROVED | AUTHORIZED | IN PROGRESS | IMPLEMENTED | VERIFIED | CLOSED | BLOCKED | DEFERRED | FROZEN | AWAITING HUMAN ACCEPTANCE]`

| File Path         | Action (`Created` / `Modified`) | Line Count | Purpose & Description of Changes |
| :---------------- | :-----------------------------: | :--------: | :------------------------------- |
| `src/modules/...` |             Created             |  [X] LOC   | [Description]                    |
| `src/modules/...` |            Modified             |  [X] LOC   | [Description]                    |
| `docs/...`        |             Updated             | [X] lines  | [Description]                    |

### 5. Automated Verification & Quality Gates

Summary of automated quality gate execution against the modified working tree (real executed results only):

| Quality Gate             | Tool / Command      |     Result      | Exact Execution Details                                              |
| :----------------------- | :------------------ | :-------------: | :------------------------------------------------------------------- |
| **File Size Governance** | `pnpm check-size`   | `[PASS / FAIL]` | Max LOC: [X] lines in [file.ts]; 0 violations > 250 LOC              |
| **Code Linting**         | `pnpm lint`         | `[PASS / FAIL]` | Zero ESLint warnings/errors; module boundaries verified              |
| **Strict Type Checking** | `pnpm typecheck`    | `[PASS / FAIL]` | `tsc --noEmit` clean exit; zero type errors                          |
| **Code Formatting**      | `pnpm format:check` | `[PASS / FAIL]` | 100% compliant with Prettier config                                  |
| **Automated Tests**      | `pnpm test`         | `[PASS / FAIL]` | [X]/[X] tests passing across [Y] test suites against live PostgreSQL |
| **Documentation Links**  | `pnpm lint:links`   | `[PASS / FAIL]` | All markdown links and anchors validated (0 broken)                  |

### 6. Independent Review Result

- **Independent Reviewer Role:** Role 10 (Independent Code & Plan Reviewer Agent)
- **Context Status:** Clean context window; adversarial review conducted.
- **Review Verdict:** `[APPROVE / REJECT / CONDITIONAL]`
- **Audit Reference:** `[Link to review report or PR comment]`

### 7. Remaining Work, Blockers & Unresolved Decisions

- **Remaining Work in Task:** `[None (Complete) | Specific unfinished items]`
- **Active Blockers & Dependencies:** `[List blockers or external human dependencies]`
- **Preserved Unresolved Decisions:** `[e.g. Supavisor vs Hyperdrive neutral status]`

### 8. Documentation Updates & Project-State Reconciliation

- **`IMPLEMENTATION_STATE.md` Updated:** `[YES / NO]` — All 9 sections reconciled with latest counts and status.
- **`MASTER_DEVELOPMENT_PLAN.md` Updated:** `[YES / NO / N/A]` — Registry updated if progress/plans changed.
- **`HUMAN_AUTHORIZATION_REGISTER.md` Updated:** `[YES / NO / N/A]` — Recorded if authorization event occurred.
- **Phase Execution Plan Updated:** `[YES / NO / N/A]` — Checklist and status updated in governing phase plan.

### 9. Next Action & Human Authorization Requirement

- **Immediate Recommended Next Action:** `[Specific description of next step]`
- **Human Authorization Requirement:** `[REQUIRES HUMAN AUTHORIZATION | ALREADY AUTHORIZED UNDER AUTH-XXXX]`

---

## Part C: Sign-off & Handoff Metadata

- **Outgoing Agent / Contributor:** `[e.g. Antigravity AI / Backend Application Agent]`
- **Incoming Agent / Contributor:** `[e.g. Independent Reviewer Agent / Human Lead]`
- **Handoff Timestamp:** `[YYYY-MM-DDTHH:MM:SSZ]`
- **Task Lifecycle State:** `[AWAITING HUMAN ACCEPTANCE | VERIFIED | CLOSED]`
