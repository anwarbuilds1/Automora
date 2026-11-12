# AI Session Task Handoff Schema: Automora

Use this standard handoff template at the conclusion of every AI development session to enable the next agent to continue seamlessly without conversational context dependencies.

---

## Task Handoff Template

```markdown
# AI Session Handoff: [TASK_ID / TITLE]

- **Date:** YYYY-MM-DD
- **Agent Type:** [e.g. Antigravity AI]
- **Target Branch:** [e.g. main, feature/quotation-engine]
- **Current Milestone:** [e.g. Phase 1 - Multi-Tenancy Scaffolding]

### 1. Objective Completed in this Session

[Concise summary of what was accomplished]

### 2. Files Modified or Created

- `path/to/file1.ts`: [What changed, line count]
- `path/to/file2.ts`: [What changed, line count]

### 3. Decisions & Architectural Rationale

[Key technical decisions or trade-offs made during the session]

### 4. Tests Executed & Verification Results

- `pnpm check-size`: [Pass / Fail - LOC counts]
- `pnpm lint`: [Pass / Fail]
- `pnpm typecheck`: [Pass / Fail]
- `pnpm test`: [Pass / Fail]

### 5. Outstanding Problems & Known Risks

[Any unresolved bugs, edge cases, or potential bottlenecks]

### 6. Next Immediate Recommended Actions

1. [Action 1 for next agent]
2. [Action 2 for next agent]
```
