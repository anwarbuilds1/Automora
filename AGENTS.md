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

1. **Grounding in Repository Reality & Mandatory State Reading:** Inspect disk files directly using read tools. Read `docs/11-ai-development/IMPLEMENTATION_STATE.md` first before starting any task to ground in the repository baseline. Never rely on chat memory, assumed state, or previous conversation turns.
2. **Canonical Status Lifecycle Compliance:** Every phase, step, and milestone MUST use the 11 canonical statuses: `PROPOSED`, `APPROVED`, `AUTHORIZED`, `IN PROGRESS`, `IMPLEMENTED`, `VERIFIED`, `CLOSED`, `BLOCKED`, `DEFERRED`, `FROZEN`, `AWAITING HUMAN ACCEPTANCE`. Never invent unapproved status labels. Do not collapse approval, authorization, implementation, verification, and closure into one status.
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

### Before Starting Every Task (The 9 Mandatory Before-Work Checks)

Antigravity and assigned AI agents MUST execute this exact sequence before modifying any code or planning edits:

1. **Read `IMPLEMENTATION_STATE.md` First:** Ground in [IMPLEMENTATION_STATE.md](docs/11-ai-development/IMPLEMENTATION_STATE.md) as the repository's sole canonical live project-status document.
2. **Read `AGENTS.md` and `DEVELOPMENT_PROTOCOL.md`:** Review governance rules, the 15 mandatory instructions, quality gates, and operating protocols.
3. **Read Relevant Master Plan & Phase Execution Plan:** Consult [MASTER_DEVELOPMENT_PLAN.md](docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md) and the governing phase plan registered in [PHASE_PLAN_REGISTER.md](docs/11-ai-development/PHASE_PLAN_REGISTER.md).
4. **Read Governing ADRs & Technical Docs:** Review binding ADRs in `docs/10-decisions/adr/` and relevant domain specifications.
5. **Inspect Repository & Git Working Tree:** Confirm clean working tree and active branch (`git status`). Direct work on `main` is strictly prohibited.
6. **Identify Task ID & Authorized Scope:** Verify a stable Task ID (`PROD-XXX`, `INFRA-XXX`, `ARCH-XXX`, `SEC-XXX`, `GOV-XXX`, `DISC-XXX`) exists in the registry.
7. **Confirm Permitted Human Authorization:** Verify in [HUMAN_AUTHORIZATION_REGISTER.md](docs/11-ai-development/HUMAN_AUTHORIZATION_REGISTER.md) that an explicit, active `AUTH` entry permits the requested work. An agent MUST NOT start implementation if authorization is absent, ambiguous, or conflicts with an existing restriction.
8. **Identify Dependencies, Frozen Tasks & Existing Modifications:** Verify preceding steps are `VERIFIED`/`CLOSED`, confirm no target task or dependency is marked `FROZEN`, and confirm existing working-tree modifications will not be overwritten.
9. **Report Any Contradiction Before Proceeding:** If any discrepancy exists between repository reality, Git state, and planning documentation, report and resolve the contradiction before modifying code or plans.

### After Completing Every Task (The 11 Mandatory After-Work Checks)

Antigravity MUST execute this sequence before declaring a task finished:

1. **Inspect Actual File Changes:** Review `git diff` and `git status` to confirm only authorized files within task scope were modified.
2. **Verify Against Authorized Scope:** Confirm implementation strictly satisfies authorized scope without scope creep.
3. **Run All Quality Gates:** Execute `pnpm check-size`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm lint:links`, and `pnpm test`.
4. **Record Actual Test Results:** Log exact counts of passed tests, test suites, and execution environments (never expected or cached numbers).
5. **Update `IMPLEMENTATION_STATE.md`:** Reconcile all 9 sections of [IMPLEMENTATION_STATE.md](docs/11-ai-development/IMPLEMENTATION_STATE.md).
6. **Update `MASTER_DEVELOPMENT_PLAN.md`:** Update task registry entries and milestone projections when task progress or plans change.
7. **Update `HUMAN_AUTHORIZATION_REGISTER.md`:** Record new authorization events, completions, or validity transitions.
8. **Update Task Handoff & Phase Plans:** Update the governing phase plan under `docs/11-ai-development/phases/` and author an agent handoff using [AGENT_HANDOFF_TEMPLATE.md](docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md).
9. **Record Blockers, Deferred Items & Unresolved Decisions:** Explicitly document any unresolved edge cases, deferred features, or preserved neutral decisions.
10. **Record Next Recommended Action & Authorization Requirement:** Clearly state the recommended subsequent action and identify whether it requires human authorization before execution.
11. **Obtain Independent Review:** Submit for adversarial review by the Independent Reviewer Agent (Role 10) with a clean context window.

> [!CAUTION]
> **State Reconciliation Invariant:**  
> **A task cannot be declared CLOSED until project-state reconciliation is complete.**  
> If a task fails or is interrupted, the agent must update `IMPLEMENTATION_STATE.md` to reflect actual partial progress. Never leave previous status misleadingly marked as current.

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

When starting ANY task, load context files in this strict sequence:

| Task Type                        | Files to Read in Strict Order                                                                                                                                                                                              |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mandatory Universal Baseline** | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/DEVELOPMENT_PROTOCOL.md`                                                                                                        |
| **Master Roadmap & Governance**  | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/MASTER_DEVELOPMENT_PLAN.md` -> `docs/11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`                                  |
| **Multi-Contributor Operations** | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/MULTI_CONTRIBUTOR_COORDINATION.md` -> `docs/11-ai-development/PHASE_PLAN_REGISTER.md`                                           |
| **New Feature / Module**         | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/PROJECT_CONTEXT.md` -> `docs/02-architecture/MODULE_BOUNDARIES.md` -> `docs/11-ai-development/templates/PHASE_PLAN_TEMPLATE.md` |
| **Step Execution**               | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/templates/STEP_EXECUTION_PLAN_TEMPLATE.md`                                                                                      |
| **Quotation & Margin Engine**    | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/04-workflows/QUOTATION_CALCULATION_SPEC.md` -> `docs/10-decisions/adr/ADR-0006-*.md`                                                              |
| **Approval Matrix Engine**       | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md` -> `docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`                             |
| **Database & Tenancy**           | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/05-database/DATABASE_DESIGN.md` -> `docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md`                                                           |
| **API Endpoints & DTOs**         | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/06-api/API_OVERVIEW.md` -> `docs/06-api/API_CONTRACTS.md`                                                                                         |
| **Deployment & Workers Edge**    | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/10-decisions/adr/ADR-0010-*.md` -> `docs/07-devops/DEPLOYMENT.md`                                                                                 |
| **Session Handoff**              | `docs/11-ai-development/IMPLEMENTATION_STATE.md` -> `AGENTS.md` -> `docs/11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md`                                                                                            |
