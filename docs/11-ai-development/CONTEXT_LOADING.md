# Context Loading Matrix for AI Agents: Automora

To minimize token usage while ensuring 100% architectural conformance, load context files in this prioritized sequence based on your task type:

---

## 1. Context Loading Matrix

| Task Type                     | Mandatory Reading Sequence                                                                                                                                                        |
| :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **New Feature / Module**      | 1. `AGENTS.md`<br/>2. `PROJECT_CONTEXT.md`<br/>3. `docs/02-architecture/MODULE_BOUNDARIES.md`<br/>4. `docs/templates/MODULE_TEMPLATE.md`<br/>5. `IMPLEMENTATION_STATE.md`         |
| **CRM & Leads**               | 1. `AGENTS.md`<br/>2. `docs/04-workflows/LEAD_LIFECYCLE.md`<br/>3. `docs/01-requirements/FUNCTIONAL_REQUIREMENTS.md`<br/>4. `src/modules/crm/index.ts`                            |
| **BOM, Pricing & Quotations** | 1. `AGENTS.md`<br/>2. `docs/04-workflows/QUOTATION_LIFECYCLE.md`<br/>3. `docs/04-workflows/QUOTATION_REVISION.md`<br/>4. `docs/10-decisions/adr/ADR-0006-*.md`                    |
| **Approval Matrix Engine**    | 1. `AGENTS.md`<br/>2. `docs/04-workflows/APPROVAL_WORKFLOW.md`<br/>3. `docs/01-requirements/USER_ROLES.md`<br/>4. `docs/08-security/ACCESS_CONTROL.md`                            |
| **Database & Migrations**     | 1. `AGENTS.md`<br/>2. `docs/05-database/DATABASE_DESIGN.md`<br/>3. `docs/02-architecture/MULTI_TENANCY.md`<br/>4. `docs/05-database/MIGRATIONS.md`<br/>5. `ADR-0002` & `ADR-0003` |
| **REST API Development**      | 1. `AGENTS.md`<br/>2. `docs/06-api/API_OVERVIEW.md`<br/>3. `docs/06-api/API_CONTRACTS.md`<br/>4. `docs/06-api/ERROR_RESPONSES.md`                                                 |
| **DevOps & CI/CD**            | 1. `AGENTS.md`<br/>2. `docs/07-devops/CI_CD.md`<br/>3. `.github/workflows/ci.yml`<br/>4. `scripts/check-file-sizes.js`                                                            |
| **Bug Fix / Refactor**        | 1. `AGENTS.md`<br/>2. `IMPLEMENTATION_STATE.md`<br/>3. Target source file and related unit test                                                                                   |
