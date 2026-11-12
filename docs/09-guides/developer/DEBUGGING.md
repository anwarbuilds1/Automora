# Developer Guide: Debugging & Troubleshooting

## 1. Local Debugging Strategies

### 1.1 Running with Verbose Debug Logs

Set the environment variable:

```bash
LOG_LEVEL=debug pnpm dev
```

Structured JSON logs will include full query execution times, payload snapshots, and event bus dispatch traces.

---

## 2. Common Issues & Solutions

### Issue A: "Direct import of another module's internal files is prohibited"

- **Cause:** You imported an internal file from another module (e.g. `import { ... } from '@/modules/crm/domain/entities/lead'`).
- **Fix:** Import only through the public contract: `import { ... } from '@/modules/crm'`. Export the required type in `src/modules/crm/index.ts` if appropriate.

### Issue B: "Source file exceeds 250 lines of code limit"

- **Cause:** `pnpm check-size` failed because a file grew beyond 250 LOC.
- **Fix:** Refactor the file. Extract helper functions, sub-components, or dedicated calculator services per [FILE_SIZE_AND_COMPLEXITY.md](file:///home/anwar/Workspace/personal/automora/docs/03-engineering/FILE_SIZE_AND_COMPLEXITY.md).

### Issue C: "PostgreSQL query returns empty set unexpectedly"

- **Cause:** Row-Level Security (RLS) is active, but the session parameter `app.current_tenant_id` was not set on the database connection.
- **Fix:** Ensure your service or repository accesses the database through the tenant connection wrapper.
