# AGENTS.md: AI Coding Agent Governance & Operating Manual

> **CRITICAL DIRECTIVE FOR ALL AI AGENTS & CONTRIBUTORS:**  
> You are working on **Automora** ("The Operating System for Industrial Businesses").  
> This repository is governed by the [Master Development Plan](docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md), the [AI-Agent Operating Model](docs/11-ai-development/AI_AGENT_OPERATING_MODEL.md), and the [Task Lifecycle Specification](docs/11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md).  
> You MUST read and follow these rules before inspecting code, planning changes, or executing modifications. Non-conforming actions will be rejected by CI quality gates.

---

## 1. Product Identity & Purpose

- **Product Name:** Automora
- **Category:** Enterprise B2B SaaS
- **Positioning:** The Operating System for Industrial Businesses
- **Tagline:** Connect. Automate. Operate.
- **Target Audience:** Industrial automation system integrators, process instrumentation suppliers, panel builders, PLC/SCADA solution providers, and equipment distributors.
- **Design Partner / Reference Customer:** AZtec Automation Solutions. _(Rule: Discover and validate actual workflows; never hardcode AZtec-specific assumptions into core schemas or domain models)._
- **Entry Point Focus:** Sales & Quotation Automation (Leads, Enquiries, BOM calculation, Margin analysis, Multi-level Approvals, Versioned Revisions, PDF generation).
- **Long-term Vision:** Multi-tenant modular platform orchestrating the entire 20-stage industrial lifecycle: Lead → Quotation → Sales Order → Procurement → Engineering → Commissioning → Service → AMC.

---

## 2. Standardized Technology Stack & Edge Topology

Automora follows a standardized, serverless edge architecture defined in [ADR-0010](docs/10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md):

- **Presentation Tier (Frontend):** **Vite** build tooling with **React** and **TypeScript** (strict mode), deployed to **Cloudflare Pages**.
- **Application Tier (Backend):** **Express.js** modular monolith architecture in **TypeScript**, targeting **Cloudflare Workers** with `nodejs_compat`.
- **Persistence Tier (Database):** **Supabase-managed PostgreSQL 16+** with kernel-enforced Row-Level Security (RLS) for multi-tenancy. _(Tested against PostgreSQL 16 in CI and PostgreSQL 18.6 in local development; production deployment subject to [SUPABASE_RLS_VERIFICATION_PLAN.md](docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md))._
- **Edge Data Routing:** Supabase Transaction Pooler (`Supavisor`, port 6543) or **Cloudflare Hyperdrive** to pool and scale connections from worker isolates. _(Strictly preserved as an unresolved, neutral decision pending comparative benchmarking)._
- **Testing & Tooling:** Vitest for unit & integration testing, Zod for validation, pnpm 12.x package manager.

```mermaid
flowchart TD
    Client["Browser / Enterprise User"] -->|"HTTPS / Edge CDN"| Pages["Cloudflare Pages<br/>(Vite + React + TypeScript SPA)"]
    Pages -->|"REST API / JWT"| Workers["Cloudflare Workers<br/>(Express.js Modular Monolith with nodejs_compat)"]
    Workers -->|"TCP / Pooled Transaction Connection"| Hyperdrive["Cloudflare Hyperdrive / Supabase Supavisor<br/>(Port 6543)"]
    Hyperdrive -->|"PostgreSQL Wire Protocol"| Supabase[("Supabase Managed PostgreSQL 16+<br/>(Kernel RLS Multi-Tenancy)")]
```

---

## 3. The 15 Mandatory AI Agent Instructions

Every AI coding agent operating in this repository MUST strictly follow these 15 non-negotiable instructions:

1. **Grounding in Repository Reality:** Inspect disk files directly using read tools. Never rely on chat memory, assumed state, or previous conversation turns.
2. **Canonical Status Lifecycle Compliance:** Every phase, step, and milestone MUST use the 11 canonical statuses: `PROPOSED`, `UNDER REVIEW`, `APPROVED`, `IN PROGRESS`, `IMPLEMENTED`, `VERIFIED`, `ACCEPTED`, `BLOCKED`, `DEFERRED`, `REJECTED`, `CANCELLED`. Never invent unapproved status labels.
3. **Distinct Workstream Identification:** Never conflate product phases with infrastructure workstreams. Use `PROD-PHASE-04` for Approval Policy Engine and `INFRA-WORKERS-01` (`.1` / `.2`) for the Cloudflare Workers spike.
4. **Strict 250 LOC Ceiling:** No source file in `src/` or `scripts/` may exceed 250 lines of code. Enforced automatically by `pnpm check-size`. Refactor into cohesive sub-services or helpers before exceeding this threshold.
5. **Strict Module Boundary Encapsulation:** Modules live under `src/modules/<name>/`. External modules may ONLY import from `@/modules/<name>`. Deep internal imports are prohibited and rejected by ESLint.
6. **Kernel Multi-Tenancy Enforcement:** Every persistent entity MUST have an `organization_id` foreign key. Every database query must use `runInTenantTransaction` to set `app.current_tenant_id`. Application filters are defense-in-depth; PostgreSQL RLS with `FORCE ROW LEVEL SECURITY` is the kernel boundary.
7. **Deterministic Financial Math:** All currency calculations, discounts, taxes, and gross margin percentages MUST be computed deterministically on the backend. Never accept client-supplied totals.
8. **Quotation & Commercial Immutability:** Approved quotations and signed commercial records are strictly immutable. Modifications require an explicit revision increment (`rev_number + 1`) and reset approval states.
9. **Mandatory Branch Isolation:** Direct commits or pushes to `main` are strictly prohibited. All work must occur on a named branch (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`).
10. **Mandatory PR Governance:** Every pull request must use the 11-section template in [.github/pull_request_template.md](.github/pull_request_template.md).
11. **Conventional Commit Standard:** Commits and PR titles must strictly follow `<type>(<scope>): [<TASK-ID>] <description>`.
12. **Independent Reviewer Gate:** No phase or step may be marked `VERIFIED`, and no PR merged, without review by an independent agent with a fresh context window.
13. **Human Authorization Checkpoints:** AI agents must halt and await explicit human authorization before creating/modifying ADRs, advancing phase statuses, running production database migrations, or deploying releases.
14. **Neutral Treatment of Unresolved Decisions:** Preserved decisions (e.g. Supavisor vs Hyperdrive, transaction adapter) must be treated as neutral. Do not implement unilateral choices without an approved ADR.
15. **Zero Hallucinated Implementations:** Every claim of completion must be backed by executed, passing tests. Never declare work done without running all CI quality gates.

---

## 4. Collaborative Operating Model & Agent Roles

Automora is developed using the [AI-Agent Operating Model](docs/11-ai-development/AI_AGENT_OPERATING_MODEL.md) and [Multi-Contributor Coordination Protocol](docs/11-ai-development/MULTI_CONTRIBUTOR_COORDINATION.md):

- **Humans ("Vibe Coders"):** Product direction, requirements, ADR approval, live UX evaluation, and human authorization checkpoints.
- **Antigravity AI (Primary Coordinator):** Task breakdown, agent orchestration, quality gatekeeper, status tracking.
- **10 Specialized Roles:**
  1. _System Architect & ADR Author Agent_
  2. _Requirements & Domain Modeling Agent_
  3. _Database & Migration Specialist Agent_
  4. _Backend Application & Service Agent_
  5. _Frontend & UI/UX Agent_
  6. _Test & Quality Assurance Specialist Agent_
  7. _Security & RLS Auditor Agent_
  8. _DevOps & Edge Deployment Agent_
  9. _Documentation & Technical Writer Agent_
  10. _Independent Code & Plan Reviewer Agent_

---

## 5. Mandatory Start-of-Task and End-of-Task Protocol

### Before Starting Every Task (The 11 Pre-Flight Checks)

Antigravity and assigned AI agents MUST execute this sequence before modifying any code:

1. **Inspect Git Status:** Confirm clean working tree and active branch (`git status`).
2. **Read Master Plan:** Consult [MASTER_DEVELOPMENT_PLAN.md](docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md) for overarching context and active priorities.
3. **Read Implementation State:** Inspect [IMPLEMENTATION_STATE.md](docs/11-ai-development/IMPLEMENTATION_STATE.md) for current repository baseline.
4. **Locate Task ID:** Verify a stable Task ID (`PROD-XXX`, `INFRA-XXX`, `ARCH-XXX`, `SEC-XXX`, `GOV-XXX`) exists in the registry.
5. **Read Phase Plan:** Inspect the governing phase plan registered in [PHASE_PLAN_REGISTER.md](docs/11-ai-development/PHASE_PLAN_REGISTER.md).
6. **Read Step Execution Plan:** Inspect or author the specific step execution plan (`STEP_EXECUTION_PLAN_TEMPLATE.md`).
7. **Read Governing ADRs:** Review all relevant ADRs in `docs/10-decisions/adr/`.
8. **Confirm Task Authorization:** Assert that the task has been formally authorized by a human lead.
9. **Identify Permitted vs Prohibited Files:** Enforce boundaries; strictly forbid edits to unapproved modules.
10. **Confirm Dependencies & Invariants:** Verify preceding steps are `VERIFIED` and quality gates green.
11. **Assert Zero Conflicting Active Tasks:** Verify no other task is modifying the same module or contracts.

### After Completing Every Task (The 13 Post-Flight Checks)

Antigravity MUST execute this sequence before declaring a task finished:

1. **Inspect Complete Diff:** Review `git diff` to confirm only authorized files were modified.
2. **Run Quality Gates:** Execute `pnpm check-size`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.
3. **Run Automated Tests:** Execute `pnpm test` against live PostgreSQL.
4. **Validate Documentation Links:** Execute `pnpm lint:links` (zero broken links permitted).
5. **Record Test Results & Evidence:** Log exact counts of passed tests and test files.
6. **Record Limitations & Failure Modes:** Document any edge cases or environment constraints.
7. **Obtain Independent Review:** Submit for review by the Independent Reviewer Agent (fresh context).
8. **Update Step Execution Plan:** Mark step as `VERIFIED` with evidence links.
9. **Update Phase Plan:** Update status in governing phase plan under `docs/11-ai-development/phases/`.
10. **Update Master Plan:** Update `MASTER_DEVELOPMENT_PLAN.md` if roadmap, scope, or milestone affected.
11. **Update Implementation State:** Reconcile [IMPLEMENTATION_STATE.md](docs/11-ai-development/IMPLEMENTATION_STATE.md).
12. **Author Agent Handoff / PR Description:** Use `AGENT_HANDOFF_TEMPLATE.md` or PR template.
13. **Stop at Authorization Boundary:** Halt and await explicit human acceptance (`ACCEPTED`).

---

## 6. Mandatory Quality Gates

A PR or task is NOT ready while any of the following quality gates fails:

| Quality Gate            | Command             | Requirement                             |
| :---------------------- | :------------------ | :-------------------------------------- |
| **File Size Limit**     | `pnpm check-size`   | 100% source files $\le 250$ LOC         |
| **Code Linting**        | `pnpm lint`         | Zero warnings or boundary violations    |
| **Type Compilation**    | `pnpm typecheck`    | `tsc --noEmit` exits with 0 errors      |
| **Code Style**          | `pnpm format:check` | 100% Prettier compliance                |
| **Test Suite**          | `pnpm test`         | 100% unit and integration tests passing |
| **Documentation Links** | `pnpm lint:links`   | Zero broken relative markdown links     |

---

## 7. Context Loading Cheat Sheet

When starting a specific task, load context files in this sequence:

| Task Type                        | Files to Read                                                                                                                                                          |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Master Roadmap & Governance**  | `AGENTS.md` -> `docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md` -> `docs/11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`                                  |
| **Multi-Contributor Operations** | `AGENTS.md` -> `docs/11-ai-development/MULTI_CONTRIBUTOR_COORDINATION.md` -> `docs/11-ai-development/PHASE_PLAN_REGISTER.md`                                           |
| **New Feature / Module**         | `AGENTS.md` -> `docs/11-ai-development/PROJECT_CONTEXT.md` -> `docs/02-architecture/MODULE_BOUNDARIES.md` -> `docs/11-ai-development/templates/PHASE_PLAN_TEMPLATE.md` |
| **Step Execution**               | `AGENTS.md` -> `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `docs/11-ai-development/templates/STEP_EXECUTION_PLAN_TEMPLATE.md`                                  |
| **Quotation & Margin Engine**    | `AGENTS.md` -> `docs/04-workflows/QUOTATION_CALCULATION_SPEC.md` -> `docs/10-decisions/adr/ADR-0006-*.md`                                                              |
| **Approval Matrix Engine**       | `AGENTS.md` -> `docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md` -> `docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`                             |
| **Database & Tenancy**           | `AGENTS.md` -> `docs/05-database/DATABASE_DESIGN.md` -> `docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md`                                                           |
| **API Endpoints & DTOs**         | `AGENTS.md` -> `docs/06-api/API_OVERVIEW.md` -> `docs/06-api/API_CONTRACTS.md`                                                                                         |
| **Deployment & Workers Edge**    | `AGENTS.md` -> `docs/10-decisions/adr/ADR-0010-*.md` -> `docs/07-devops/DEPLOYMENT.md`                                                                                 |
| **Session Handoff**              | `AGENTS.md` -> `docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`                                                                                            |
