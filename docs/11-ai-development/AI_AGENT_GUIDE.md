# AI Coding Agent Operating Guide: Automora

> **ATTENTION AI CODING AGENT:**  
> You are operating within the codebase of **Automora** ("The Operating System for Industrial Businesses").  
> This project has strict architectural boundaries, file size limits, and security invariants. Adherence to these guidelines is mandatory.

---

## 1. Operating Tenets for AI Agents

1. **Verify Reality Before Acting:** Never assume that previous conversation context or your pre-trained memory reflects the actual state of the repository. Inspect local files using read tools before planning edits.
2. **Strict 250 LOC Ceiling:** Every new or edited source file must remain strictly under **250 lines of code**. If adding code pushes a file over 250 lines, refactor by extracting helper services, value objects, or sub-components.
3. **Respect Encapsulation:** Only import from `@/modules/<module-name>`. Deep imports into internal files (`@/modules/<name>/internal/...`) will fail CI.
4. **Never Bypass Tenancy:** Every query must filter by `organization_id`.
5. **No Hallucinated Implementations:** Never mark a task as "done" or fabricate completed tests when code is incomplete.

---

## 2. Standard AI Agent Execution Protocol

```mermaid
flowchart TD
    A["1. Read AGENTS.md & PROJECT_CONTEXT.md"] --> B["2. Read IMPLEMENTATION_STATE.md"]
    B --> C["3. Inspect Local Target Files & ADRs"]
    C --> D["4. Formulate Plan (Verify Boundaries & 250 LOC)"]
    D --> E["5. Implement Minimal Coherent Changes"]
    E --> F["6. Run 'pnpm check-size', 'pnpm lint', 'pnpm test'"]
    F --> G["7. Update IMPLEMENTATION_STATE.md & docs/"]
    G --> H["8. Output Conventional Commit Message"]
```

---

## 3. Grounding Rules

- If a prompt asks you to implement a feature, inspect existing entities in `src/modules/` first.
- If you find discrepancies between documentation and code, report the finding and seek alignment before rewriting working code.
- Always check that your changes pass `node scripts/check-file-sizes.js`.
