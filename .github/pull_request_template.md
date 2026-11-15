## Pull Request Description

### 1. Summary

<!-- What changed? Describe the actual changes clearly and concisely. -->

### 2. Motivation

<!-- Why was this change necessary? What business problem or technical requirement does it solve? -->

### 3. Scope of Changes

<!-- List affected modules, files, services, and architectural areas. -->

- **Affected Modules:** <!-- e.g. src/modules/quotations, src/modules/organization -->
- **Key Files Modified:** <!-- e.g. quotation-service.ts, quotation-repository.ts -->
- **Architectural Scope:** <!-- e.g. Domain logic, API controllers, Database schema, DevOps -->

### 4. Implementation Details

<!-- Explain important technical decisions, algorithms, design patterns, and runtime behavior. -->

### 5. Database Changes

<!-- When applicable, describe the items below. If no database changes, state "None". -->

- **Migrations:** <!-- New or modified SQL migrations (e.g. 011_approval_engine.sql) -->
- **Schema & Constraints:** <!-- Tables, columns, foreign keys, CHECK constraints -->
- **Indexes:** <!-- Performance or unique indexes added -->
- **RLS Policies:** <!-- Row-Level Security tenant isolation policies -->
- **Data Compatibility & Backfill:** <!-- Backward compatibility notes -->
- **Migration & Rollback Strategy:** <!-- Verified rollback instructions -->

### 6. Testing and Verification

<!-- List the exact commands executed and actual results. Never claim tests passed if they were not executed. -->

- `pnpm format:check` - <!-- Result: PASS / FAIL -->
- `pnpm check-size` - <!-- Result: PASS (all <= 250 LOC) -->
- `pnpm lint` - <!-- Result: PASS (0 errors, 0 warnings) -->
- `pnpm typecheck` - <!-- Result: PASS (tsc clean) -->
- `pnpm test` - <!-- Result: PASS (X test files, Y tests passing against PostgreSQL) -->
- `pnpm lint:links` - <!-- Result: PASS (all markdown links valid) -->

### 7. Security Considerations

<!-- Describe relevant security mechanisms evaluated for this change: -->

- **Authentication & Authorization:** <!-- How actor identity and permissions are asserted -->
- **RBAC:** <!-- Required roles/permissions -->
- **Tenant Isolation:** <!-- Verification that organization_id scoping and RLS are enforced -->
- **Input Validation:** <!-- Zod schemas and sanitization applied -->
- **Secret Management:** <!-- Affirm that zero secrets, keys, or credentials are committed -->
- **Data Exposure Risks:** <!-- Redaction of sensitive pricing, margins, or personal data -->

### 8. Risks and Limitations

<!-- Document known risks, edge cases, trade-offs, performance implications, and incomplete or deferred work. -->

### 9. Screenshots / Recordings

<!-- Required when a PR changes frontend UI or user-visible behavior. Otherwise write "N/A - backend/documentation only". -->

### 10. Related Work

<!-- Link relevant issues, tasks, ADRs, and implementation-plan steps. -->

- **Related Issue(s):** <!-- e.g. #123 -->
- **ADR Reference:** <!-- e.g. ADR-0010 -->
- **Implementation State Reference:** <!-- e.g. Phase 4 Step 2A.1 -->

### 11. Reviewer Checklist

- [ ] PR title follows the naming convention (`<type>(<scope>): <short imperative description>`).
- [ ] Description explains what changed and why.
- [ ] Scope is clearly documented.
- [ ] No unrelated changes are included.
- [ ] Tests have been executed and results reported.
- [ ] Typecheck, lint and formatting pass.
- [ ] Database changes have migration and recovery plans, where applicable.
- [ ] Security and tenant isolation have been considered.
- [ ] Documentation has been updated.
- [ ] No secrets, credentials or environment files are included.
- [ ] No implementation step was skipped.
- [ ] All review feedback has been addressed.
