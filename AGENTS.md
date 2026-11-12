# AGENTS.md: AI Coding Agent Governance & Operating Manual

> **CRITICAL DIRECTIVE FOR ALL AI AGENTS:**  
> You are working on **Automora** ("The Operating System for Industrial Businesses").  
> This document is your primary operating manual. You MUST read and follow these rules before inspecting code, planning changes, or executing modifications. Non-conforming actions will be rejected by CI quality gates.

---

## 1. Product Identity & Purpose

- **Product Name:** Automora
- **Category:** Enterprise B2B SaaS
- **Positioning:** The Operating System for Industrial Businesses
- **Tagline:** Connect. Automate. Operate.
- **Target Audience:** Industrial automation system integrators, process instrumentation suppliers, panel builders, PLC/SCADA solution providers, and equipment distributors.
- **Design Partner / Reference Customer:** AZtec Automation Solutions. _(Rule: Discover and validate actual workflows; never hardcode AZtec-specific assumptions into core schemas or domain models)._
- **Entry Point Focus:** Sales & Quotation Automation (Leads, Enquiries, BOM calculation, Margin analysis, Multi-level Approvals, Versioned Revisions, PDF generation).
- **Long-term Vision:** Multi-tenant modular platform orchestrating the entire lifecycle: Lead → Quotation → Sales Order → Procurement → Engineering → Commissioning → Service → AMC.

---

## 2. Architectural Invariants & Rules

1. **Modular Monolith Architecture:** Automora is built as a modular monolith. **DO NOT introduce microservices** without an approved Architecture Decision Record (ADR).
2. **Encapsulation & Public APIs:**
   - Every module lives under `src/modules/<module-name>/`.
   - External code may ONLY import from the module's public entry point: `@/modules/<module-name>`.
   - **Prohibited:** Deep imports such as `import { ... } from '@/modules/quotations/infrastructure/database'`.
   - ESLint strictly enforces this boundary rule.
3. **Multi-Tenancy Isolation:**
   - Automora is strictly multi-tenant.
   - Every persistent entity MUST have an `organization_id` foreign key.
   - Never write a query without scoping to the current tenant context.
   - Cross-tenant data leakage is a Severity 1 defect.
4. **Quotation & Commercial Invariants:**
   - An unapproved quotation cannot be dispatched when approval is required.
   - Approved quotations are **immutable**. When changes are made, a new revision (`rev_number + 1`) is created, and approvals reset according to policy.
   - Financial calculations (tax, discount, gross margin) must be deterministic and executed on the backend. Never rely on client-supplied totals.

---

## 3. Strict Source File Size Policy (Max 250 LOC)

- **Hard Limit:** No source file in `src/` or `scripts/` may exceed **250 lines of code**.
- **Optimal Range:** 50 to 200 lines.
- **Enforcement:** Automated via `pnpm check-size` (`scripts/check-file-sizes.js`) in CI.
- **Action on Violation:** Refactor the file immediately into smaller, cohesive units (extract helper functions, sub-components, or domain services).
- **Exception Policy:** Applies to source files (`.ts`, `.tsx`, `.js`). Does not apply to Markdown documentation, JSON configuration, or lockfiles.

---

## 4. Required AI Agent Protocol for Every Task

Before writing or modifying any code, follow this exact sequence:

```mermaid
flowchart TD
    A["1. Read AGENTS.md"] --> B["2. Read PROJECT_CONTEXT.md & IMPLEMENTATION_STATE.md"]
    B --> C["3. Inspect Local Files & Relevant ADRs"]
    C --> D["4. Formulate Plan & Verify 250 LOC / Module Boundaries"]
    D --> E["5. Execute Minimal Coherent Change"]
    E --> F["6. Run Tests, Lint, Typecheck & check-size"]
    F --> G["7. Update Documentation & IMPLEMENTATION_STATE.md"]
    G --> H["8. Output Conventional Commit Message"]
```

1. **Read Core Context:** Read [AGENTS.md](file:///home/anwar/Workspace/personal/automora/AGENTS.md), [PROJECT_CONTEXT.md](file:///home/anwar/Workspace/personal/automora/docs/11-ai-development/PROJECT_CONTEXT.md), and [IMPLEMENTATION_STATE.md](file:///home/anwar/Workspace/personal/automora/docs/11-ai-development/IMPLEMENTATION_STATE.md).
2. **Grounding in Reality:** Inspect the repository files directly. **Never assume** previous chat conversations reflect current file state.
3. **Plan Smallest Coherent Change:** Keep changes cohesive and minimal. Never bundle unrelated changes across modules.
4. **Verify Quality Gates:**
   - `pnpm lint` (Linting rules)
   - `pnpm typecheck` (TypeScript strict mode)
   - `pnpm check-size` (250 LOC ceiling)
   - `pnpm test` (Unit/integration test suite)
5. **Synchronize Documentation:** When changing schemas, APIs, or states, update corresponding files in `docs/` and log progress in `IMPLEMENTATION_STATE.md`.
6. **Commit Format:** Use Conventional Commits (`feat(scope): ...`, `fix(scope): ...`).

---

## 5. Coding Standards & Conventions

- **Language:** TypeScript 5.x in strict mode (`"strict": true`, `"noImplicitAny": true`).
- **Naming Conventions:**
  - Components, Classes, Interfaces, Types: `PascalCase`
  - Functions, Methods, Variables: `camelCase`
  - Constants & Config Enums: `UPPER_SNAKE_CASE`
  - File Names: `kebab-case.ts` (e.g. `quotation-service.ts`)
- **Error Handling:** Never swallow errors silently. Use typed application error classes (`DomainError`, `NotFoundError`, `UnauthorizedError`).
- **Forbidden Practices:**
  - No `any` type annotations unless interfacing with untyped legacy libraries (must be accompanied by an explanatory comment).
  - No database migrations without automated rollback scripts.
  - No committing secrets, tokens, or mock passwords to git.

---

## 6. What Must Never Be Changed Without Explicit Human Approval

AI agents are strictly forbidden from modifying the following without explicit instructions:

1. Core database tenancy model (`organization_id` discriminator + RLS).
2. License or security disclosure policy (`LICENSE`, `SECURITY.md`).
3. Weakening CI quality gates or bypassing `check-size`.
4. Overwriting or deleting existing Architecture Decision Records (ADRs).
5. Hardcoding vendor-specific business logic for reference customer AZtec Automation Solutions into generic platform tables.

---

## 7. Context Loading Cheat Sheet

When starting a specific task, load context files in this order:

| Task Type                | Files to Read                                                                                                             |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| **New Feature / Module** | `AGENTS.md` -> `PROJECT_CONTEXT.md` -> `docs/02-architecture/MODULE_BOUNDARIES.md` -> `docs/templates/MODULE_TEMPLATE.md` |
| **Quotation / Pricing**  | `AGENTS.md` -> `docs/04-workflows/QUOTATION_LIFECYCLE.md` -> `docs/10-decisions/adr/ADR-0006-*.md`                        |
| **Approval Engine**      | `AGENTS.md` -> `docs/04-workflows/APPROVAL_WORKFLOW.md` -> `docs/01-requirements/USER_ROLES.md`                           |
| **Database Schema**      | `AGENTS.md` -> `docs/05-database/DATABASE_DESIGN.md` -> `docs/02-architecture/MULTI_TENANCY.md`                           |
| **API Endpoints**        | `AGENTS.md` -> `docs/06-api/API_OVERVIEW.md` -> `docs/06-api/API_CONTRACTS.md`                                            |
| **Bug Fix / Refactor**   | `AGENTS.md` -> `IMPLEMENTATION_STATE.md` -> target source file & related test                                             |
