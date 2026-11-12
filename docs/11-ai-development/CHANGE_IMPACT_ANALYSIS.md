# Change Impact Analysis Framework: Automora

Before modifying an existing domain model, database entity, API contract, or workflow state transition, execute this impact analysis.

---

## 1. Impact Assessment Checklist

### 1.1 Domain & Invariant Impact

- [ ] Does this change affect financial margin or cost rollup calculations?
- [ ] Does this change alter quotation revision immutability or branching logic?
- [ ] Could this change allow a quotation to bypass mandatory approval thresholds?

### 1.2 Module Boundary Impact

- [ ] Does this modification require changes to the module's public `index.ts` API?
- [ ] Does another module consume the modified type or service?
- [ ] Could this introduce a circular dependency between modules?

### 1.3 Database & Tenancy Impact

- [ ] Does this change add or modify a column on an existing table?
- [ ] Is the `organization_id` column present and protected by Row-Level Security?
- [ ] Is the migration backward-compatible with the previous application release?

### 1.4 File Size & Complexity Impact (250 LOC)

- [ ] Will adding this code cause any source file to exceed **250 lines of code**?
- [ ] If yes, have you formulated an extraction plan to decompose the file into smaller cohesive units?
