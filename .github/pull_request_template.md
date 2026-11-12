## Pull Request Description

### Summary

<!-- Provide a concise 1-3 sentence summary of what this PR does and why it was created. -->

### Related Issue / Task

- Closes #<!-- issue number -->
- Related to: <!-- task/ADR reference -->

---

## Type of Change

- [ ] `feat`: New user-facing or platform capability
- [ ] `fix`: Bug fix
- [ ] `refactor`: Code restructuring without behavioral change
- [ ] `docs`: Documentation updates only
- [ ] `test`: New or updated tests
- [ ] `perf`: Performance optimization
- [ ] `chore`: Tooling, dependencies, or configuration updates
- [ ] `ci`: CI/CD pipeline modification

---

## Architectural & Governance Verification

### Module Boundaries

- [ ] Changes respect module encapsulation. No deep imports into `@/modules/*/internal/*`.
- [ ] Module public APIs updated under `@/modules/<name>/index.ts` if interfaces changed.
- [ ] No circular dependencies introduced.

### File Size & Complexity (250 LOC Policy)

- [ ] All new or modified source files strictly remain under **250 lines of code**.
- [ ] Verified via `pnpm check-size`.

### Multi-Tenancy & Security

- [ ] All database queries filter by `organization_id` or leverage RLS.
- [ ] No hardcoded secrets, tokens, or credentials committed.
- [ ] Sensitive quotation pricing, customer data, and margins are safeguarded.

### Testing & Verification

- [ ] Unit tests added or updated for new business rules.
- [ ] Integration tests verify repository and database interactions.
- [ ] `pnpm test` passes cleanly.
- [ ] `pnpm typecheck` passes with zero TypeScript errors.
- [ ] `pnpm lint` and `pnpm format:check` pass.

---

## Documentation Synchronization

- [ ] Architecture / ADR docs updated if design choices were made or revised.
- [ ] API documentation updated under `docs/06-api/` if endpoints changed.
- [ ] Database schema documentation updated under `docs/05-database/` if migrations added.
- [ ] `docs/11-ai-development/IMPLEMENTATION_STATE.md` updated with progress.
- [ ] `CHANGELOG.md` updated under `[Unreleased]`.

---

## Screenshots / Evidence (if applicable)

<!-- Add UI screenshots, CLI execution outputs, or test summaries. -->
