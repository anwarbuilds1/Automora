# Phase Planning Template: Automora

> **USAGE INSTRUCTIONS FOR AI AGENTS & CONTRIBUTORS:**  
> Use this template when authoring or revising a dedicated Phase Plan (stored under `docs/11-ai-development/phases/PHASE_XX_<NAME>_PLAN.md`).  
> All 20 sections are mandatory. If a section is not applicable to a specific phase, explicitly explain why rather than omitting the section.

---

# Phase Plan: Phase [XX] — [Phase Name]

## 1. Phase Metadata

- **Phase ID:** `PROD-PHASE-[XX]` _(Mandatory format: `PROD-PHASE-XX`. Distinct from Task ID namespace `PROD-XXX`)_
- **Phase Title:** [e.g. Approval Policy Engine & Multi-Tier Matrix]
- **Lifecycle Status:** `[PROPOSED | APPROVED | AUTHORIZED | IN PROGRESS | IMPLEMENTED | VERIFIED | CLOSED | BLOCKED | DEFERRED | FROZEN | AWAITING HUMAN ACCEPTANCE]`
- **Primary AI Coordinator:** Antigravity AI
- **Assigned Human Owner / Lead:** [Name / Role]
- **Target Platform Milestone:** [e.g. v0.4.0-alpha]
- **Target Completion Date:** [YYYY-MM-DD]
- **Direct Upstream Dependencies:** [e.g. Phase 3 Step 2: Quotation Engine & Deterministic Financials]
- **Direct Downstream Dependents:** [e.g. Phase 5: PDF Proposal Generation]
- **Applicable ADRs:** [e.g. ADR-0006, ADR-0010]

---

## 2. Executive Summary & Value Proposition

- **Business Problem:** [What industrial bottleneck or operational friction does this phase eliminate?]
- **Delivered Capability:** [High-level summary of what capabilities this phase introduces.]
- **Target Users & Personas:** [Which personas benefit? e.g. Sales Engineer, Finance Controller, Managing Director]

---

## 3. Scope & Explicit Boundaries

### In Scope

- [Deliverable / Feature 1]
- [Deliverable / Feature 2]
- [Deliverable / Feature 3]

### Out of Scope (Explicit Non-Goals)

- [Explicit Non-Goal 1]
- [Explicit Non-Goal 2]

---

## 4. Success Criteria & Business KPIs

- **Functional Success Criteria:** [Measurable criteria, e.g. 100% of quotations with margin < 15% require Level 2 approval before dispatch]
- **Quality Criteria:** [e.g. 100% test coverage of domain rules; zero 250 LOC violations; zero security audit findings]
- **Operational KPIs:** [e.g. Reduce approval turnaround time from 48h to < 1h]

---

## 5. Upstream & Downstream Dependencies

```mermaid
flowchart LR
    Upstream["Upstream Dependency<br/>(e.g. Phase 3.2 Quotations)"] --> Current["Phase XX<br/>(This Phase)"]
    Current --> Downstream["Downstream Dependent<br/>(e.g. Phase 5 PDF Dispatch)"]
```

- **Required Inputs from Upstream:** [Entities, events, or state needed]
- **Outputs Provided to Downstream:** [Entities, events, or APIs produced]

---

## 6. Architecture & ADR Alignment

- **Architectural Pattern:** Modular Monolith under `src/modules/<module-name>/`.
- **Public API Boundary:** `@/modules/<module-name>` entry point.
- **ADR-0010 Compliance:** Express.js on Cloudflare Workers with `nodejs_compat`; Supabase PostgreSQL with RLS.
- **Specific ADR Deviations or Enhancements:** [None or reference approved ADR]

---

## 7. Data Modeling & Database Migrations

### 7.1 Schema Changes

- **New Tables:** [List tables with primary keys, foreign keys, and descriptions]
- **Table Alterations:** [Any column additions or index modifications]
- **Multi-Tenancy Discriminator:** `organization_id UUID NOT NULL REFERENCES organizations(id)` on every persistent entity.

### 7.2 Migration Scripts

- **Up Migration:** `migrations/XXX_add_<feature>.up.sql`
- **Down Migration (Rollback):** `migrations/XXX_add_<feature>.down.sql`
- **Index Strategy:** [Partial unique indexes `WHERE deleted_at IS NULL`, foreign key B-tree indexes]

### 7.3 Row-Level Security (RLS) Policies

- `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;`
- `ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;`
- [Detailed specification of `USING` and `WITH CHECK` clauses]

---

## 8. Domain Entities, Value Objects & Business Rules

### 8.1 Domain Entities

- `[Entity 1]`: [Attributes, state transitions, validation invariants]
- `[Entity 2]`: [Attributes, state transitions, validation invariants]

### 8.2 Business Invariants

1. [Invariant 1: e.g. Once approved, an entity cannot be updated without a revision bump]
2. [Invariant 2: e.g. All monetary values must be stored as integer cents / deterministic decimals]

---

## 9. Application Services, DTOs & Workflows

### 9.1 Application Services

- `[ServiceName]`: [Methods, orchestrations, transaction boundaries]

### 9.2 Data Transfer Objects (DTOs)

- **Input DTOs (Zod Schemas):** [Validation rules]
- **Output DTOs / Responses:** [Masking rules, serialization]

### 9.3 Event Publishing & Subscriptions

- **Events Emitted:** `[e.g. quotation.approval_requested, quotation.approved]`
- **Events Handled:** `[e.g. quotation.created]`

---

## 10. API Contracts & Endpoint Specifications

| Method | Endpoint      | Authorization           | Request Body | Response Body       | Status Codes              |
| :----- | :------------ | :---------------------- | :----------- | :------------------ | :------------------------ |
| `POST` | `/api/v1/...` | `AuthGuard + RBAC(...)` | `CreateDTO`  | `EntityResponse`    | `201, 400, 401, 403, 409` |
| `GET`  | `/api/v1/...` | `AuthGuard + RBAC(...)` | None         | `PagedListResponse` | `200, 401, 403`           |

---

## 11. UI/UX Specifications & Presentation Tier

- **Target Presentation Tier:** Cloudflare Pages (Vite + React + TypeScript).
- **Core Views / Screens:** [e.g. Approval Inbox, Policy Configurator, Status Badge]
- **Field & Mobile Usability:** [Responsive behavior on tablets in panel workshops / field sites]

---

## 12. Security, Tenancy & Authorization Model

- **Authentication:** JWT Bearer token validated via `AuthGuard`.
- **Tenant Context:** Established via `TenantContextMiddleware` and `runInTenantTransaction()`.
- **RBAC Permissions Required:** [e.g. `approvals:manage_policies`, `approvals:sign`]
- **Cost / Margin Masking:** [Define if confidential cost fields must be redacted for non-commercial roles]

---

## 13. Error Handling, Validation & Failure Modes

- **Validation:** Strict runtime parsing using Zod schemas (`400 Validation Error`).
- **Domain Errors:** Typed application errors (`NotFoundError`, `ForbiddenError`, `ConflictError`).
- **Idempotency & Concurrency:** [Optimistic locking or row-level `FOR UPDATE` semantics]

---

## 14. Testing Strategy & Quality Gates

- **Unit Testing:** Vitest domain entity and math calculation tests.
- **Integration Testing:** Repository and service integration tests against live PostgreSQL.
- **Security & RLS Adversarial Testing:** Cross-tenant leakage tests, role bypass attempts, SQLSTATE verification.
- **Edge Runtime Testing:** Verification under local `workerd` isolate simulation.
- **Quality Gates:** 100% compliance with `check-size`, `lint`, `typecheck`, `format:check`, `test`, `lint:links`.

---

## 15. Step-by-Step Implementation Breakdown

| Step ID    | Step Title                    | Primary Role        | Scope & Deliverables                 | Verification Exit Criteria         |
| :--------- | :---------------------------- | :------------------ | :----------------------------------- | :--------------------------------- |
| **Step 1** | [e.g. Schema & Migrations]    | Database Specialist | Tables, RLS, indexes, up/down SQL    | Migration tests pass; RLS verified |
| **Step 2** | [e.g. Domain Entities & Math] | Backend Engineer    | Entities, invariants, calculations   | 100% unit test coverage            |
| **Step 3** | [e.g. Application Services]   | Backend Engineer    | Services, repositories, events       | Integration tests pass             |
| **Step 4** | [e.g. Presentation & API]     | API / Frontend Eng  | Controllers, routes, Zod schemas     | API contract tests pass            |
| **Step 5** | [e.g. Security & Audit]       | Security Auditor    | Adversarial review, penetration test | Audit report accepted              |

---

## 16. Non-Functional Requirements (NFRs)

- **Performance & Latency:** API response $< 100$ms at p95 on Cloudflare Workers edge.
- **Cold Start Budget:** Worker isolate startup $< 50$ms.
- **Data Integrity:** Zero unallocated discounts; strict ACID transactions.

---

## 17. Rollback, Migration Down & Disaster Recovery

- **Reversibility:** Every migration MUST have an automated, tested `.down.sql` script.
- **Data Preservation:** Explain how production data is preserved or safely archived during rollback.

---

## 18. Documentation Deliverables

- [ ] Technical documentation in `docs/04-workflows/` or `docs/02-architecture/`.
- [ ] API documentation in `docs/06-api/API_CONTRACTS.md`.
- [ ] User guide updates in `docs/09-guides/`.
- [ ] Update `docs/11-ai-development/IMPLEMENTATION_STATE.md`.

---

## 19. Open Design Decisions, Technical Risks & Mitigations

| Risk / Decision            | Impact | Proposed Mitigation                          |   Decision Status   |
| :------------------------- | :----: | :------------------------------------------- | :-----------------: |
| [e.g. Mobile offline sync] | Medium | Defer offline mutation; cache read-only data | **UNDER DISCOVERY** |

---

## 20. Change History & Approval Sign-offs

| Date         | Version | Contributor / Agent | Reviewer     | Summary of Changes           |   Status   |
| :----------- | :-----: | :------------------ | :----------- | :--------------------------- | :--------: |
| [YYYY-MM-DD] |  1.0.0  | [Agent Name]        | [Human Lead] | Initial Phase Plan Authoring | `APPROVED` |
