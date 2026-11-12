# AI Agent Development Protocol: Automora

Every AI coding agent operating in the Automora repository must follow this non-negotiable 19-step protocol for every task:

---

## The Mandatory 19-Step Protocol

1. **Read AGENTS.md:** Review core operating rules, boundary policies, and the 250 LOC file size ceiling.
2. **Read PROJECT_CONTEXT.md:** Re-orient to product identity, industrial domain, and business objectives.
3. **Read IMPLEMENTATION_STATE.md:** Check current repository milestone, implemented modules, and active tasks.
4. **Inspect Source Files:** Read relevant local files directly. Never rely on assumptions or past chat context.
5. **Read Architecture & ADR Documents:** Check relevant ADRs (e.g. ADR-0001 through ADR-0006) for prior decisions.
6. **Understand the Task:** Clarify user requirements and identify the business invariants involved.
7. **Identify Impacted Modules:** Determine which module owns the capability and which modules consume it.
8. **Check Dependency Boundaries:** Ensure imports will use `@/modules/<name>` and will not create circular dependencies.
9. **Create an Implementation Plan:** Formulate a step-by-step plan verifying the 250 LOC limit before modifying code.
10. **Implement Smallest Coherent Change:** Keep code modifications focused and minimal. Do not combine unrelated features.
11. **Write or Update Tests:** Add unit tests for domain logic and integration tests for repositories/APIs.
12. **Run Linting:** Execute `pnpm lint` to verify ESLint and formatting rules.
13. **Run Type Checking:** Execute `pnpm typecheck` (`tsc --noEmit`) to verify TypeScript strict mode.
14. **Run File Size Governance:** Execute `pnpm check-size` (`node scripts/check-file-sizes.js`). All source files must be $\le 250$ LOC.
15. **Run Relevant Tests:** Execute `pnpm test` to assert that all business invariant tests pass.
16. **Review Git Diff:** Inspect `git diff` to ensure no accidental changes or secrets were introduced.
17. **Update Documentation:** If schemas, APIs, or workflows changed, update corresponding docs in `docs/`.
18. **Update Implementation State:** Update `docs/11-ai-development/IMPLEMENTATION_STATE.md` with progress.
19. **Prepare Conventional Commit Message:** Format commit as `<type>(<scope>): <description>`.
