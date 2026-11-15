# Step Execution Plan Template: Automora

> **USAGE INSTRUCTIONS FOR AI CODING AGENTS & CONTRIBUTORS:**  
> Use this template when planning and executing an individual implementation step within a phase.  
> Every step must have an explicit execution plan before code is written. All 17 sections are mandatory.

---

# Step Execution Plan: Step [X.Y] — [Step Title]

## 1. Step Metadata

- **Task ID:** `[PROD-XXX.Y | INFRA-XXX.Y | ARCH-XXX | SEC-XXX | GOV-XXX]` _(Stable Task ID from the 7 identifier namespaces, distinct from Parent Phase ID)_
- **Parent Phase ID:** `PROD-PHASE-[XX]` _(Governing Parent Phase)_
- **Step Title:** [e.g. Approval Matrix Service & Repository Implementation]
- **Lifecycle Status:** `[PROPOSED | APPROVED | AUTHORIZED | IN PROGRESS | IMPLEMENTED | VERIFIED | CLOSED | BLOCKED | DEFERRED | FROZEN | AWAITING HUMAN ACCEPTANCE]`
- **Author / Agent:** [e.g. Backend Application Agent]
- **Assigned Agent Role:** [e.g. Backend Application & Service Agent]
- **Designated Independent Reviewer:** [e.g. Independent Code & Plan Reviewer Agent]
- **Designated Human Approver:** [Human Lead / Vibe Coder]
- **Target Date:** [YYYY-MM-DD]

---

## 2. Step Objective & Success Statement

- **Objective:** [One to two sentences stating exactly what this step accomplishes.]
- **Success Statement:** [Clear declaration of what becomes true once this step is verified.]

---

## 3. Preconditions & Entry Criteria

- [ ] Parent phase plan is in `APPROVED` status.
- [ ] Preceding step [X.Y-1] is verified and all quality gates are green.
- [ ] Database migrations from preceding steps are applied and clean.
- [ ] Working tree is clean on a dedicated branch (`feat/*`, `fix/*`, `refactor/*`).
- [ ] Direct push to `main` is not being attempted.

---

## 4. Exact Scope of Code Changes

### Allowed Code Modifications

- Module: `src/modules/<module-name>/...`
- Tests: `src/modules/<module-name>/__tests__/...`

### Prohibited Code Modifications

- Zero changes to other modules outside the declared boundary.
- Zero changes to shared core infrastructure unless explicitly authorized.
- Zero modifications to production migrations without new rollback scripts.

---

## 5. Architectural Invariants, Anti-Patterns & Constraints

1. **Strict 250 LOC Limit:** No source file created or edited may exceed 250 lines of code (`scripts/check-file-sizes.js`).
2. **Encapsulation Boundary:** Only public APIs exposed at `src/modules/<module-name>/index.ts` may be imported by other modules. Deep imports are strictly forbidden.
3. **Multi-Tenancy Isolation:** Every database operation must be scoped by `organization_id`.
4. **Deterministic Financials:** Financial calculations must never rely on client-supplied values.
5. **No `any` Types:** Strict TypeScript mode (`noImplicitAny: true`).

---

## 6. Step Dependencies

- **Preceding Steps (Blockers):** [e.g. Step 4.1: Database Schema & Migrations]
- **Downstream Steps (Blocked by this step):** [e.g. Step 4.3: Presentation API & Endpoints]

---

## 7. Step File Checklist

### Files to Create

- `src/modules/<module-name>/application/services/<service-name>.ts`
- `src/modules/<module-name>/__tests__/<test-name>.test.ts`

### Files to Modify

- `src/modules/<module-name>/application/index.ts` (exporting service)
- `src/modules/<module-name>/index.ts` (public module boundary export)

### Files to Delete (if any)

- [None]

---

## 8. Data Migration Plan (if applicable)

- **Migration Number:** `migrations/XXX_step_name.up.sql`
- **Rollback Script:** `migrations/XXX_step_name.down.sql`
- **Reversibility Verification:** Tested via `pnpm migration:up && pnpm migration:down && pnpm migration:up`.

---

## 9. Domain Logic & Application Workflow Details

- **Business Invariants Enforced:** [List specific rules, e.g. minimum margin threshold]
- **Workflow State Transitions:** `[e.g. PENDING_APPROVAL -> APPROVED | REJECTED]`
- **Transaction Boundaries:** [Explicit usage of `runInTenantTransaction`]

---

## 10. Interface, DTO & API Contract Changes

- **Input DTOs (Zod Schema):**
  ```typescript
  export const ApprovalActionSchema = z.object({
    action: z.enum(['APPROVE', 'REJECT']),
    notes: z.string().optional(),
  });
  ```
- **Output DTOs / Response Types:** [Structured response definitions]

---

## 11. Security, Tenancy & RLS Validation Plan

- **Context Variable:** `app.current_tenant_id` asserted on every query.
- **Tenant Isolation Test:** Assert cross-tenant read/write attempts fail with `403 Forbidden` or empty results.
- **Role Authorization:** Assert non-permitted roles are rejected by `RbacGuard`.

---

## 12. Test Cases & Verification Scenarios

| Test Case ID |  Test Type  | Scenario Description                          | Expected Outcome                        |
| :----------- | :---------: | :-------------------------------------------- | :-------------------------------------- |
| `TC-01`      |    Unit     | Execute domain rule with valid inputs         | Success; valid state transition         |
| `TC-02`      |    Unit     | Execute domain rule with invalid inputs       | Throws `ValidationError`                |
| `TC-03`      | Integration | Query entity scoped to Tenant A from Tenant B | Returns empty / throws `NotFoundError`  |
| `TC-04`      | Integration | Adversarial RLS cross-tenant update           | Rejection (0 rows affected / RLS error) |

---

## 13. Automated Quality Gate Checklist

Every check must pass before submitting for review:

- [ ] `pnpm check-size` — All source files $\le 250$ LOC.
- [ ] `pnpm lint` — Zero ESLint errors or boundary violations.
- [ ] `pnpm typecheck` — TypeScript strict compilation cleanly passes.
- [ ] `pnpm format:check` — All modified files comply with Prettier style.
- [ ] `pnpm test` — All repository tests pass against PostgreSQL.
- [ ] `pnpm lint:links` — All markdown links and anchors are valid.

---

## 14. Step-by-Step Execution Sequence

1. **Step 1:** Create DTOs and Zod schemas in `application/dtos/`.
2. **Step 2:** Implement domain logic and unit tests in `domain/`.
3. **Step 3:** Implement repository interface and PostgreSQL implementation in `infrastructure/`.
4. **Step 4:** Implement application service in `application/services/`.
5. **Step 5:** Add integration tests in `__tests__/`.
6. **Step 6:** Export public API from `index.ts`.
7. **Step 7:** Run all quality gates and document results.

---

## 15. Failure Modes, Troubleshooting & Rollback Instructions

- **If Quality Gates Fail:** Check file line counts and extract sub-components; fix ESLint module import errors.
- **If Tests Fail Against Database:** Assert test transactions rollback cleanly without dirtying pool connections.
- **Step Rollback:** Discard working tree changes via `git restore .` if uncommitted, or revert commit on branch.

---

## 16. Definition of Done & Exit Criteria

- [ ] All code implemented within the declared scope.
- [ ] No file exceeds 250 LOC.
- [ ] 100% of new and existing tests pass.
- [ ] Quality gates are 100% green.
- [ ] Independent Reviewer Gate completed.
- [ ] Step marked as `VERIFIED` in `IMPLEMENTATION_STATE.md`.

---

## 17. Change Log & Revision History

| Date         | Step Status | Editor / Agent | Summary of Edits                     |
| :----------- | :---------: | :------------- | :----------------------------------- |
| [YYYY-MM-DD] | `APPROVED`  | [Agent Name]   | Initial Step Execution Plan authored |
