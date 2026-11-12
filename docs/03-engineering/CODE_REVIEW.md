# Code Review Standards & Checklist: Automora

## 1. Code Review Philosophy

Code review is a collaborative quality gate safeguarding architectural integrity, commercial accuracy, and system security.

Every pull request must be reviewed and approved by at least one core engineer (or human architect when reviewing AI coding agent outputs) before merging into protected branches (`main`, `develop`).

---

## 2. Reviewer Checklist

### 2.1 Architectural Boundaries

- [ ] Does this change respect module encapsulation?
- [ ] Are all imports from other modules sourced from their public `@/modules/<name>` entry point?
- [ ] Are any circular dependencies introduced?
- [ ] Does the business logic live in the Domain layer rather than leaking into controllers or database queries?

### 2.2 File Size & Complexity (250 LOC Limit)

- [ ] Does every new or modified source file stay strictly under **250 lines of code**?
- [ ] Are functions small, focused, and single-purpose?
- [ ] Was the file artificially split, or decomposed logically?

### 2.3 Multi-Tenancy & Security

- [ ] Does every new database entity include `organization_id`?
- [ ] Is PostgreSQL Row-Level Security enabled on new tables?
- [ ] Are authorization checks performed on every endpoint?
- [ ] Are any credentials, secrets, or test tokens committed?

### 2.4 Commercial Invariants

- [ ] Does quotation modification respect revision immutability?
- [ ] Are financial calculations performed with fixed precision on the server?
- [ ] Can low-margin quotes bypass approval?

### 2.5 Tests & Documentation

- [ ] Are new business rules backed by unit tests?
- [ ] Has documentation in `docs/` been synchronized?
- [ ] Has `IMPLEMENTATION_STATE.md` been updated?
