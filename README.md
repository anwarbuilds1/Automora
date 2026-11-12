# Automora

> **The Operating System for Industrial Businesses**  
> _Connect. Automate. Operate._

---

## 1. What is Automora?

**Automora** is an industry-specific Business Operations Automation Platform (B2B SaaS) engineered for industrial automation companies. It connects, streamlines, and automates the complete operational lifecycle—from initial lead capture and technical evaluation to complex multi-revision quotations, multi-level approvals, procurement, panel building, and post-commissioning maintenance.

### Why Automora Exists

Industrial automation companies (system integrators, panel builders, instrumentation distributors) face unique operational hurdles:

- **High-Mix, Low-Volume Complexity:** Every project involves custom engineering, bespoke Bills of Materials (BOMs), and volatile component pricing.
- **Fragmented Tools:** Sales teams juggle spreadsheets, disconnected CRMs, manual PDF quotation builders, and separate accounting packages, leading to revision mismatch and margin erosion.
- **Risky Quotations:** Untracked revisions and unvetted discounts frequently result in winning contracts at negative margins.
- **Manual Approvals:** High-value quotes get delayed in email chains or released without necessary technical and commercial oversight.

Automora provides a single, unified, multi-tenant operating system that enforces strict quotation approval gates, automated BOM cost tracking, and end-to-end visibility.

---

## 2. Target Industries & Users

- **Industrial Automation System Integrators** (PLC, SCADA, DCS, Robotics integration).
- **Process Instrumentation Suppliers & Distributors** (Valves, flowmeters, transmitters).
- **Electrical Panel Manufacturers & Builders** (PCC, MCC, VFD, Automation panels).
- **PLC/SCADA Solution Providers**.
- **Engineered-System Manufacturers**.
- **Industrial Service, Commissioning & Maintenance (AMC) Providers**.

_Reference Design Partner:_ **AZtec Automation Solutions** serves as the initial reference customer for workflow discovery and validation.

---

## 3. Product Lifecycle

```mermaid
flowchart LR
    A["Lead Generation"] --> B["CRM & Enquiry"]
    B --> C["Technical Evaluation"]
    C --> D["BOM & Costing"]
    D --> E["Quotation Generation"]
    E --> F{"Approval Gate"}
    F -- "Requires Approval" --> G["Multi-Level Review"]
    G -- "Approved" --> H["Client Dispatch"]
    G -- "Rejected" --> D
    F -- "Auto-Approved" --> H
    H --> I{"Client Decision"}
    I -- "Revision Requested" --> J["Revise (Rev N+1)"]
    J --> D
    I -- "PO Received" --> K["Sales Order & Execution"]
```

---

## 4. Core Modules & Capabilities

1. **CRM & Lead Operations:** Omnichannel lead ingestion, automated follow-ups, customer master data, and opportunity stages.
2. **Enquiries & Technical Evaluation:** Engineering specification capture, site condition logs, and compliance matrices.
3. **Quotation & BOM Engine:** Dynamic BOM cost computation, margin guardrails, component pricing lookup, and revision tracking.
4. **Approval Matrix Engine:** Multi-tiered approval chains triggered by margin thresholds, total value, or special credit terms.
5. **PDF & Document Automation:** Real-time generation of branded, auditable engineering quotations and technical datasheets.
6. **Sales Order & Execution Handoff:** Order confirmation, BOM freeze, procurement requisition, and engineering milestone tracking.

---

## 5. Architectural Principles & Technology Stack

Automora is designed as a **Modular Monolith** prioritizing maintainability, rapid iteration, and strict multi-tenant isolation.

### Core Technology Stack

- **Language:** TypeScript 5.x (Strict Mode)
- **Runtime:** Node.js 20 LTS
- **Package Manager:** pnpm 12.x
- **Architecture Style:** Modular Monolith with in-process typed event bus
- **Database (Target):** PostgreSQL 16+ with Row-Level Security (RLS)
- **Validation:** Zod for runtime schema and contract validation
- **Testing:** Vitest for unit & integration testing
- **Linting & Governance:** ESLint, Prettier, and custom 250-LOC file size checker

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
├── scripts/              # Governance and build verification scripts
├── src/                  # Application source code (Modular Monolith)
│   ├── modules/          # Business modules (CRM, Quotations, etc.)
│   ├── shared/           # Cross-cutting primitives & kernel
│   └── index.ts          # Main application entry point
├── AGENTS.md             # AI coding agent operating manual
├── CONTRIBUTING.md       # Contribution guidelines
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

### Installation & Local Verification

```bash
# 1. Clone the repository
git clone https://github.com/automora/automora.git
cd automora

# 2. Install dependencies deterministically
pnpm install

# 3. Verify code quality & file size compliance (Max 250 LOC)
pnpm check-size

# 4. Run linting & type checks
pnpm lint
pnpm typecheck

# 5. Run test suite
pnpm test
```

---

## 8. Engineering Quality Gates

All pull requests and commits are validated against strict quality gates:

1. **Formatting & Linting:** Prettier and ESLint must pass without warnings.
2. **Type Safety:** TypeScript strict mode compilation (`tsc --noEmit`).
3. **File Size Limit:** No source file may exceed **250 lines of code** (`pnpm check-size`).
4. **Unit & Integration Tests:** Business invariants (pricing, approvals, revisions) must be tested.
5. **Module Boundary Isolation:** Cross-module deep imports are prohibited and rejected by ESLint.

---

## 9. Documentation Index

| Section                 | Description                               | Link                                                                                                            |
| :---------------------- | :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| **00 - Introduction**   | Vision, Domain Context, Glossary          | [View Introduction](file:///home/anwar/Workspace/personal/automora/docs/00-introduction/PRODUCT_OVERVIEW.md)    |
| **01 - Requirements**   | Functional, Non-functional, MVP Scope     | [View Requirements](file:///home/anwar/Workspace/personal/automora/docs/01-requirements/MVP_SCOPE.md)           |
| **02 - Architecture**   | Modular Monolith, Multi-Tenancy, Events   | [View Architecture](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/SYSTEM_ARCHITECTURE.md) |
| **03 - Engineering**    | Coding standards, 250 LOC rule, SOLID     | [View Engineering](file:///home/anwar/Workspace/personal/automora/docs/03-engineering/CODING_STANDARDS.md)      |
| **04 - Workflows**      | Quotation Lifecycle, Approvals, Revisions | [View Workflows](file:///home/anwar/Workspace/personal/automora/docs/04-workflows/QUOTATION_LIFECYCLE.md)       |
| **05 - Database**       | ERD, PostgreSQL, RLS, Migrations          | [View Database](file:///home/anwar/Workspace/personal/automora/docs/05-database/DATABASE_DESIGN.md)             |
| **06 - API**            | REST Contracts, Versioning, Idempotency   | [View API Specs](file:///home/anwar/Workspace/personal/automora/docs/06-api/API_OVERVIEW.md)                    |
| **07 - DevOps**         | CI/CD, Docker, Deployment, Backups        | [View DevOps](file:///home/anwar/Workspace/personal/automora/docs/07-devops/CI_CD.md)                           |
| **08 - Security**       | Access control, RBAC, Secret management   | [View Security](file:///home/anwar/Workspace/personal/automora/docs/08-security/SECURITY_POLICIES.md)           |
| **09 - Guides**         | Developer, Admin, and End-User onboarding | [View Guides](file:///home/anwar/Workspace/personal/automora/docs/09-guides/developer/GETTING_STARTED.md)       |
| **10 - ADRs**           | Architecture Decision Records             | [View ADRs](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/README.md)                         |
| **11 - AI Development** | AI Agent Protocol, State & Handoffs       | [View AI Protocols](file:///home/anwar/Workspace/personal/automora/docs/11-ai-development/AI_AGENT_GUIDE.md)    |

---

## 10. Current Status & Roadmap

- **Current Milestone:** `v0.1.0-alpha` (Engineering Governance & Architectural Baseline Complete).
- **Next Milestone:** `Phase 1 - Core Kernel & Organization Scaffolding` (Multi-tenant authentication, organization master data, and database migrations).
- **Subsequent Milestones:**
  - `Phase 2`: CRM & Enquiry Management.
  - `Phase 3`: BOM & Quotation Engine with Deterministic Margin Calculations.
  - `Phase 4`: Multi-Tier Approval Matrix Engine & PDF Generation.

---

## 11. Security & Licensing

- **Security Policy:** To report security concerns, refer to [SECURITY.md](file:///home/anwar/Workspace/personal/automora/SECURITY.md) or email `security@automora.io`.
- **License:** Licensed under the [Apache-2.0 License](file:///home/anwar/Workspace/personal/automora/LICENSE).
