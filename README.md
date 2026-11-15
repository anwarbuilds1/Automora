# Automora: The Operating System for Industrial Businesses

[![Continuous Integration](https://github.com/anwarbuilds1/Automora/actions/workflows/ci.yml/badge.svg)](https://github.com/anwarbuilds1/Automora/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x_Strict-blue)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-20_LTS-green)](https://nodejs.org/)
[![Database](https://img.shields.io/badge/Database-Supabase_PostgreSQL_16+-3ECF8E)](https://supabase.com/)
[![Edge Hosting](https://img.shields.io/badge/Edge_Hosting-Cloudflare_Pages_%26_Workers-F38020)](https://cloudflare.com/)
[![Code Governance](https://img.shields.io/badge/Max_LOC-250_per_file-orange)](docs/03-engineering/FILE_SIZE_AND_COMPLEXITY.md)

> **Connect. Automate. Operate.**  
> Automora is an enterprise-grade B2B SaaS platform engineered specifically for industrial automation system integrators, process instrumentation suppliers, panel builders, and PLC/SCADA solution providers.

---

## 1. Executive Overview

Industrial automation systems integration is fundamentally different from standard discrete manufacturing or software consulting. Every project involves engineered hardware, fabrication labor, PLC programming hours, and on-site commissioning.

Automora replaces disjointed spreadsheets, generic horizontal CRMs (HubSpot, Salesforce), and rigid legacy ERPs with a single, unified operating system designed specifically for these workflows.

---

## 2. Core Value Proposition

- **Dynamic Industrial BOMs:** Multi-tier Bills of Materials (BOM) linked to live supplier pricebooks, catalog discounts, and fabrication labor estimates.
- **Margin Protection & Cost Masking:** Real-time gross margin calculation, floor protection, and strict role-based masking of supplier cost data from unauthorized personnel.
- **Immutable Quotation Lineage:** Monotonically increasing revision snapshots (`Rev 0`, `Rev 1`, `Rev 2`) preserving historical pricing, terms, and itemized diffs.
- **Multi-Level Approval Engine:** Cryptographically auditable, policy-driven approval workflows tied to gross margin floors, contract value thresholds, and payment terms.
- **Sales Order & Execution Handoff:** Order confirmation, BOM freezing, procurement requisition generation, and engineering project milestone tracking.

---

## 3. Product Vision & Target Audience

Automora is built to serve:

- **System Integrators (SI):** Turnkey industrial automation and robotics solution providers.
- **Panel Builders:** Industrial control panel, switchgear, and motor control center (MCC) manufacturers.
- **Instrumentation Distributors:** Flow, pressure, temperature, and level instrumentation vendors.
- **OEM Machine Builders:** Custom machinery, packaging line, and process skid fabricators.

**Design Partner & Reference Customer:** AZtec Automation Solutions. _(Discovery workflows validated against AZtec requirements; core schemas remain generic and vendor-agnostic)._

---

## 4. Platform Functional Scope

1. **CRM & Lead Lifecycle:** Pipeline management tailored to industrial tendering, technical bids, and customer contact hierarchies.
2. **Technical Enquiry Management:** RFQ intake, customer specification capture, document parsing, and technical estimation assignment.
3. **Product & Supplier Catalog:** Standardized product catalogs, tiered supplier pricing, manufacturer line cards, and component master data.
4. **Quotation & Estimation Engine:** Deep-cloned quotation revisions, multi-tier BOM calculations, dynamic currency handling, and margin threshold validation.
5. **PDF & Document Automation:** Real-time generation of branded, auditable engineering quotations and technical datasheets.
6. **Sales Order & Execution Handoff:** Order confirmation, BOM freeze, procurement requisition, and engineering milestone tracking.

---

## 5. Architectural Principles & Standardized Technology Stack

Automora is designed as a **Modular Monolith** prioritizing maintainability, rapid iteration, and strict multi-tenant isolation, deployed to a global serverless edge architecture ([ADR-0010](docs/10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)).

```mermaid
flowchart TD
    Client["Browser / Enterprise User"] -->|"HTTPS / Edge CDN"| Pages["Cloudflare Pages<br/>(Vite + React + TypeScript SPA)"]
    Pages -->|"REST API / JWT"| Workers["Cloudflare Workers<br/>(Express.js Modular Monolith with nodejs_compat)"]

    subgraph EdgeDataRouting["Database Connectivity Layer (Evaluation / Dependency)"]
        Hyperdrive["Cloudflare Hyperdrive / Supabase Supavisor<br/>(Transaction-Mode Pooling, Port 6543)"]
    end

    Workers -->|"TCP / Pooled Transaction Connection"| EdgeDataRouting
    EdgeDataRouting -->|"PostgreSQL Wire Protocol"| Supabase[("Supabase Managed PostgreSQL 16+<br/>(Kernel RLS Multi-Tenancy)")]
```

### Core Technology Stack

- **Frontend:** **Vite** build tooling with **React** and **TypeScript** (strict mode). Deployed to **Cloudflare Pages**.
- **Backend:** **Express.js** modular monolith architecture in **TypeScript**, targeting **Cloudflare Workers** utilizing `nodejs_compat`. _(Target baseline pending runtime compatibility spike; see [ADR-0010](docs/10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md))._
- **Database:** **Supabase-managed PostgreSQL 16+** with kernel Row-Level Security (RLS) for absolute tenant isolation. _(Tested against PostgreSQL 16 in CI and PostgreSQL 18.6 in local development; production deployment subject to [SUPABASE_RLS_VERIFICATION_PLAN.md](docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md))._
- **Database Connectivity:** Supabase Transaction Pooler (`Supavisor`, port 6543) or **Cloudflare Hyperdrive** to manage connection scaling from edge worker isolates.
- **Package Manager:** `pnpm 12.x` with deterministic dependency locking.
- **Validation:** Zod schemas for runtime validation at API and domain boundaries.
- **Testing:** Vitest for comprehensive unit and integration testing against real PostgreSQL.
- **Governance:** ESLint, Prettier, and custom 250-LOC file size checker enforced in CI.

---

## 6. Repository Structure

```text
automora/
├── .github/              # CI/CD workflows, PR and Issue templates
├── docs/                 # Enterprise documentation suites (00 to 11)
│   ├── 00-introduction/  # Overview, Vision, Domain, Glossary
│   ├── 01-requirements/  # Business, Functional, Roles, MVP
│   ├── 02-architecture/  # System architecture, Multi-tenancy, Events
│   ├── 03-engineering/   # Coding standards, 250 LOC rule, SOLID
│   ├── 04-workflows/     # Quotation lifecycle, Approvals, Revisions
│   ├── 05-database/      # Schema, ERD, Migrations, Integrity
│   ├── 06-api/           # REST APIs, Idempotency, Contracts
│   ├── 07-devops/        # CI/CD, Docker, Deployment, DR
│   ├── 08-security/      # RBAC, Policies, Audit logging
│   ├── 09-guides/        # Developer, Admin, and End-User guides
│   ├── 10-decisions/     # Architecture Decision Records (ADRs)
│   ├── 11-ai-development/# AI Agent protocols, Context loading
│   ├── audits/           # Baseline audits and gap analyses
│   └── templates/        # ADR, Module, and Feature templates
├── scripts/              # Governance, link check, and size verification scripts
├── src/                  # Application source code (Modular Monolith)
│   ├── modules/          # Business modules (CRM, Quotations, Approvals, etc.)
│   ├── shared/           # Cross-cutting primitives, database pool & kernel
│   └── index.ts          # Main application entry point
├── AGENTS.md             # AI coding agent operating manual & governance rules
├── CONTRIBUTING.md       # Contribution guidelines & branching protocols
├── CHANGELOG.md          # Release history
├── LICENSE               # Apache-2.0 License
├── package.json          # Project manifest & npm scripts
├── tsconfig.json         # TypeScript compiler configuration
└── SECURITY.md           # Security disclosure policy
```

---

## 7. Quick Start & Prerequisites

### Prerequisites

- [Node.js](https://nodejs.org/) `>= 20.20.0`
- [pnpm](https://pnpm.io/) `>= 12.0.0`
- [Git](https://git-scm.com/) `>= 2.40.0`
- [Docker](https://www.docker.com/) (for local PostgreSQL testing)

### Installation & Local Verification

```bash
# 1. Clone the repository
git clone https://github.com/anwarbuilds1/Automora.git
cd Automora

# 2. Install dependencies deterministically
pnpm install

# 3. Verify code quality & file size compliance (Max 250 LOC)
pnpm check-size

# 4. Run linting, type checks & markdown link validation
pnpm lint
pnpm typecheck
pnpm lint:links

# 5. Run test suite against PostgreSQL
pnpm test
```

---

## 8. Pull Request & Branching Governance

Automora enforces a strict **Pull Request Workflow** for all modifications targeting `main`:

1. **No Direct Commits to `main`:** All code, documentation, and configuration changes must be authored on a feature or maintenance branch and submitted via Pull Request.
2. **Standardized Branch Naming:**
   - `feat/<description>`: New platform capability or domain feature
   - `fix/<description>`: Bug fix or defect remediation
   - `refactor/<description>`: Code restructuring without behavioral change
   - `docs/<description>`: Documentation additions or updates
   - `test/<description>`: Test suite expansion or test fixes
   - `chore/<description>`: Build, dependency, or configuration updates
3. **Conventional PR Title Convention:**
   - Format: `<type>(<scope>): <short imperative description>`
   - Allowed types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `ci`, `build`, `security`.
   - Generic titles (`Updates`, `Bug fixes`, `Changes`, `Miscellaneous`) are strictly rejected.
4. **Mandatory PR Template:** All PRs must fill out the 11-section template located at [.github/pull_request_template.md](.github/pull_request_template.md).

---

## 9. Engineering Quality Gates & Merge Requirements

A Pull Request cannot be merged while any required check is failing:

| Gate                    | Verification Check                    | Command             | Enforcement     |
| :---------------------- | :------------------------------------ | :------------------ | :-------------- |
| **Formatting**          | Prettier Style Compliance             | `pnpm format:check` | Automated in CI |
| **ESLint**              | Module Boundaries & Lint Rules        | `pnpm lint`         | Automated in CI |
| **Type Safety**         | TypeScript Strict Compilation         | `pnpm typecheck`    | Automated in CI |
| **File Size Ceiling**   | $\le 250$ LOC Limit per Source File   | `pnpm check-size`   | Automated in CI |
| **Test Suite**          | Unit & Integration Tests (PostgreSQL) | `pnpm test`         | Automated in CI |
| **Documentation Links** | Markdown Navigation & Link Audit      | `pnpm lint:links`   | Automated in CI |
| **Security Audit**      | Dependency Vulnerability Scan         | `pnpm audit`        | Automated in CI |

> [!NOTE]
> **CI Execution vs. GitHub Technical Enforcement:**  
> While all quality gates execute automatically on every PR, native GitHub branch protection rules are technically unavailable on private repositories under the GitHub Free plan. Merging with failing checks and direct pushing to `main` are strictly prohibited by organizational policy and AI agent governance ([AGENTS.md](AGENTS.md)).

---

## 10. Documentation Index

| Section                 | Description                               | Link                                                             |
| :---------------------- | :---------------------------------------- | :--------------------------------------------------------------- |
| **00 - Introduction**   | Vision, Domain Context, Glossary          | [View Introduction](docs/00-introduction/PRODUCT_OVERVIEW.md)    |
| **01 - Requirements**   | Functional, Non-functional, MVP Scope     | [View Requirements](docs/01-requirements/MVP_SCOPE.md)           |
| **02 - Architecture**   | Modular Monolith, Multi-Tenancy, Events   | [View Architecture](docs/02-architecture/SYSTEM_ARCHITECTURE.md) |
| **03 - Engineering**    | Coding standards, 250 LOC rule, SOLID     | [View Engineering](docs/03-engineering/CODING_STANDARDS.md)      |
| **04 - Workflows**      | Quotation Lifecycle, Approvals, Revisions | [View Workflows](docs/04-workflows/QUOTATION_LIFECYCLE.md)       |
| **05 - Database**       | ERD, PostgreSQL, RLS, Migrations          | [View Database](docs/05-database/DATABASE_DESIGN.md)             |
| **06 - API**            | REST Contracts, Versioning, Idempotency   | [View API Specs](docs/06-api/API_OVERVIEW.md)                    |
| **07 - DevOps**         | CI/CD, Deployment, Serverless Edge        | [View DevOps](docs/07-devops/CI_CD.md)                           |
| **08 - Security**       | Access control, RBAC, Secret management   | [View Security](docs/08-security/SECURITY_POLICIES.md)           |
| **09 - Guides**         | Developer, Admin, and End-User onboarding | [View Guides](docs/09-guides/developer/GETTING_STARTED.md)       |
| **10 - ADRs**           | Architecture Decision Records             | [View ADRs](docs/10-decisions/README.md)                         |
| **11 - AI Development** | AI Agent Protocol, State & Handoffs       | [View AI Protocols](docs/11-ai-development/AI_AGENT_GUIDE.md)    |

---

## 11. Current Status & Roadmap

- **Current Milestone:** `v0.4.0-alpha` (Phase 1–3 Complete & Verified; Phase 4 Security Architecture & Planning Complete).
- **Verified Phases:**
  - `Phase 1`: Identity, Multi-Tenancy & Core Kernel (Verified).
  - `Phase 2A & 2B`: CRM, Customer Master & Technical Enquiry Management (Verified).
  - `Phase 3`: Catalogue, Suppliers, BOM & Quotation Financial Calculation Engine (Verified).
- **Next Milestone:** `Phase 4 - Approval Matrix Engine & Cryptographic Finalization` (Architecture & Specifications Complete; Step 2A.1 Frozen Awaiting Authorization).
- **Subsequent Milestones:**
  - `Phase 5`: PDF Generation & Document Automation.
  - `Phase 6`: Sales Order Conversion & Execution Handoff.

---

## 12. Security & Licensing

- **Security Policy:** To report security concerns, refer to [SECURITY.md](SECURITY.md) or email `security@automora.io`.
- **License:** Licensed under the [Apache-2.0 License](LICENSE).
