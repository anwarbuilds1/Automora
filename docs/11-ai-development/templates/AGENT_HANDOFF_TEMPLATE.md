# AI Agent Session Handoff Template: Automora

> **USAGE INSTRUCTIONS FOR AI CODING AGENTS & HUMAN CONTRIBUTORS:**  
> Use this template at the conclusion of every AI agent working session or when transferring ownership of a task between agents or between humans and agents.  
> All 10 sections are mandatory. This document ensures continuous, deterministic progress without conversational context loss.

---

# AI Session Handoff: [Task ID / Title]

## 1. Session & Task Metadata

- **Handoff ID:** `HANDOFF-[YYYYMMDD]-[TASK-ID]`
- **Timestamp:** `[YYYY-MM-DDTHH:MM:SSZ]`
- **Task ID:** `[PROD-XXX.Y | INFRA-XXX.Y | ARCH-XXX | SEC-XXX | GOV-XXX]` _(Stable Task ID)_
- **Governing Phase ID:** `PROD-PHASE-[XX]` _(Phase ID from the 17 parent phases)_
- **Outgoing Agent / Contributor:** [e.g. Antigravity AI / Backend Application Agent]
- **Incoming Agent / Role:** [e.g. Independent Code & Plan Reviewer Agent / Human Lead]
- **Current Task Lifecycle Status:** `[PROPOSED | UNDER REVIEW | APPROVED | IN PROGRESS | IMPLEMENTED | VERIFIED | ACCEPTED | BLOCKED | DEFERRED | REJECTED | CANCELLED]`
- **Active Git Branch:** `[e.g. feat/phase-4-approval-matrix]`

---

## 2. Objective Completed in this Session

[Provide a concise 2–3 paragraph summary of what was accomplished during this session, the problem solved, and the architectural significance.]

---

## 3. Current Working Tree & Git Status

- **Working Branch:** `[branch-name]`
- **Uncommitted Modifications:**
  - `path/to/modified-file.ts` (modified)
- **Untracked New Files:**
  - `path/to/new-file.ts` (untracked)
- **Staged Changes:** `[none | list of staged files]`
- **Head Commit:** `[commit hash and message]`
- **Branch Protection Compliance:** Verified no direct commit to `main` attempted.

---

## 4. Test & Verification State

Summary of automated quality gate execution against the current working tree:

| Quality Gate             | Tool / Command      |     Result      | Details                                                 |
| :----------------------- | :------------------ | :-------------: | :------------------------------------------------------ |
| **File Size Governance** | `pnpm check-size`   | `[PASS / FAIL]` | Max LOC: [X] lines in [file.ts]; 0 violations > 250 LOC |
| **Code Linting**         | `pnpm lint`         | `[PASS / FAIL]` | Zero ESLint warnings/errors; module boundaries verified |
| **Strict Type Checking** | `pnpm typecheck`    | `[PASS / FAIL]` | `tsc --noEmit` clean exit; zero `any` types             |
| **Code Formatting**      | `pnpm format:check` | `[PASS / FAIL]` | 100% compliant with Prettier config                     |
| **Automated Tests**      | `pnpm test`         | `[PASS / FAIL]` | [X]/[X] tests passing across [Y] test suites            |
| **Documentation Links**  | `pnpm lint:links`   | `[PASS / FAIL]` | All markdown links and anchors validated                |

---

## 5. Inventory of Created & Modified Files

| File Path         |  Action  | Line Count | Purpose & Description of Changes |
| :---------------- | :------: | :--------: | :------------------------------- |
| `src/modules/...` | Created  |  [X] LOC   | [Description]                    |
| `src/modules/...` | Modified |  [X] LOC   | [Description]                    |
| `docs/...`        | Updated  | [X] lines  | [Description]                    |

---

## 6. Blockers, Obstacles & Incomplete Items

- **Active Blockers:** [List any blocking issues, missing permissions, or pending ADRs]
- **Unfinished Work:** [List partially completed files or pending test cases]
- **Decisions Requiring Human Approval:** [Explicitly list any human checkpoints]

---

## 7. Domain Invariants, Architectural Rules & Active Constraints

Key invariants that the incoming agent must strictly respect:

1. **Source File Size Limit:** Maximum 250 LOC per source file (`scripts/check-file-sizes.js`).
2. **Encapsulation:** External modules may only import from `@/modules/<module-name>`.
3. **Multi-Tenancy:** Every database query must be scoped by `organization_id` using `runInTenantTransaction`.
4. **Deterministic Math:** Financial calculations must execute on the backend.
5. **No Direct Commits:** All changes must be developed on branches and merged via PR.

---

## 8. Immediate Actionable Next Steps

Prioritized sequential instructions for the incoming agent:

1. **Next Step 1:** [Specific action, e.g. run test suite to verify baseline]
2. **Next Step 2:** [Specific action, e.g. implement Step 4.2 application service]
3. **Next Step 3:** [Specific action, e.g. submit for Independent Reviewer Gate]

---

## 9. Critical Warnings, Traps & Anti-patterns to Avoid

- **Anti-Pattern 1:** [e.g. Do not attempt to import from internal database repositories of other modules]
- **Anti-Pattern 2:** [e.g. Do not wrap pg.Client in PoolClient without awaiting asynchronous cleanup]
- **Anti-Pattern 3:** [e.g. Do not assume previous conversation logs reflect the actual disk state]

---

## 10. Verification Hash & Sign-off

- **Session Completed By:** [Agent Name / Contributor]
- **Sign-off Date:** [YYYY-MM-DD]
- **Handoff Status:** Ready for Next Agent / Reviewer Gate
