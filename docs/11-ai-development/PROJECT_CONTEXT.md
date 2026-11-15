# Project Context & Domain Reference for AI Agents

## 1. What is Automora?

Automora is an industry-specific Business Operations Automation Platform (Enterprise B2B SaaS) engineered specifically for:

- Industrial automation system integrators (PLC, SCADA, DCS, Robotics).
- Electrical panel builders (MCC, PCC, Control Desks).
- Process instrumentation and equipment distributors.
- Industrial field engineering, commissioning, and AMC service providers.

**Core Tagline:** Connect. Automate. Operate.  
**Governing Strategy:** Governed by the [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), the [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), the [Task Lifecycle](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md), the [Multi-Contributor Protocol](MULTI_CONTRIBUTOR_COORDINATION.md), and the [Phase Register](PHASE_PLAN_REGISTER.md).  
**Design Partner / Reference Customer:** AZtec Automation Solutions. _(Rule: Discover and validate real-world workflows; never hardcode AZtec-specific business logic into core tables or domain models)._

---

## 2. The Core Problem We Solve

Industrial automation companies engineer custom cyber-physical systems. Every project involves engineered hardware, panel fabrication labor, PLC/SCADA programming hours, and on-site commissioning.

Standard horizontal CRMs (HubSpot, Salesforce) and generic ERPs do not support:

- Dynamic Bills of Materials (BOM) combining hardware components, engineering labor, and vendor buyouts.
- Real-time gross margin calculation and margin floor protection.
- Immutable quotation revision tracking (`Rev 0`, `Rev 1`, `Rev 2`) with structural itemized diffs.
- Multi-tier commercial approval matrices tied to gross margin %, discount %, and contract value.
- Order-to-project BOM freezing into locked manufacturing baselines.
- The 20-stage industrial lifecycle: Lead -> Quote -> Sales Order -> Procurement -> Workshop Assembly -> FAT -> Site Commissioning (SAT) -> Warranty -> AMC.

Automora provides a single, unified operating system designed specifically for these workflows.

---

## 3. Standardized Architecture & Technical Stack

Automora is engineered as an edge-ready Modular Monolith deployed to a serverless edge topology ([ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)):

- **Architecture:** Modular Monolith (Co-located domain modules with strict encapsulation under `src/modules/<name>/`).
- **Language:** TypeScript 5.x (Strict mode, no `any`, `"noImplicitAny": true`).
- **Frontend Tier:** **Vite** build tooling with **React** and **TypeScript** (strict mode), deployed to **Cloudflare Pages**.
- **Backend API Tier:** **Express.js** modular monolith architecture in **TypeScript**, targeting **Cloudflare Workers** with `nodejs_compat`.
- **Database:** **Supabase-managed PostgreSQL 16+** with kernel-enforced Row-Level Security (`FORCE ROW LEVEL SECURITY`) for multi-tenancy.
- **Connection Routing:** Supabase Transaction Pooler (`Supavisor`, port 6543) or **Cloudflare Hyperdrive** to pool connections from edge worker isolates. _(Preserved as neutral decision pending comparative benchmarking)._
- **Validation:** Zod schemas at API endpoints and domain boundaries.
- **Testing:** Vitest for unit & integration testing against live PostgreSQL.
- **File Size Policy:** Strict 250 LOC maximum per source file (`scripts/check-file-sizes.js`).
- **PR Governance:** Strict PR workflow; zero direct development commits or pushes to `main`.

---

## 4. Current Module & Workstream Implementation Snapshot

| Module / Workstream      |        Canonical Status        | Implemented Capabilities & Verification                                                                                       |
| :----------------------- | :----------------------------: | :---------------------------------------------------------------------------------------------------------------------------- |
| **`organization`**       |  `VERIFIED` (`PROD-PHASE-01`)  | Multi-tenant schema, PostgreSQL kernel RLS, Bcrypt password hashing, JWT sessions, RBAC guards (33 tests).                    |
| **`crm`**                | `VERIFIED` (`PROD-PHASE-02A`)  | Customers, Contacts, Leads, Follow-ups, Activity Timeline, `lostReason` invariant, RLS on 5 tables (20 tests).                |
| **`enquiries`**          | `VERIFIED` (`PROD-PHASE-02B`)  | Technical Enquiries, Requirements, Clarification Threads, Document associations, RLS on 6 tables (17 tests).                  |
| **`catalog`**            | `VERIFIED` (`PROD-PHASE-03.1`) | Categories, Products, Services, Price/Rate History, RLS on 6 tables (9 tests).                                                |
| **`suppliers`**          | `VERIFIED` (`PROD-PHASE-03.1`) | Suppliers, Contacts, Product Mappings, Supplier Quotations, Dynamic Expiry, RLS on 6 tables (13 tests).                       |
| **`quotations`**         | `VERIFIED` (`PROD-PHASE-03.2`) | Hierarchical BOM items, deterministic margin math, unallocated discount allocation, immutable snapshot revisions (159 tests). |
| **`approvals`**          |  `APPROVED` (`PROD-PHASE-04`)  | Approval Matrix policy engine; multi-tier routing (Step 2A.1 FROZEN pending human authorization).                             |
| **`INFRA-WORKERS-01.1`** |  `VERIFIED` (Edge Spike POC)   | Isolated Workers native bridge POC (53 tests passing across 6 suites in live `workerd` isolate).                              |
| **`INFRA-WORKERS-01.2`** |   `PROPOSED` (Edge Staging)    | Staging connectivity & pooler benchmarking (**FROZEN** pending human authorization).                                          |

---

## 5. Key Industrial Terminology Quick Reference

- **BOM (Bill of Materials):** Itemized schedule of hardware, panel components, engineering labor, and buyouts.
- **Gross Margin %:** Calculated deterministically on backend as `((Selling Price - Total Direct Cost) / Selling Price) * 100`.
- **Approval Gate:** Automated rule holding a quotation from customer release until signed off by designated managers.
- **Revision Number:** Monotonically increasing snapshot integer (`0`, `1`, `2`) preserving historical pricing immutably.
- **FAT (Factory Acceptance Testing):** Workshop simulation and panel inspection before site delivery.
- **SAT (Site Acceptance Testing):** On-site plant installation, sensor calibration, and customer handover sign-off.
- **AMC (Annual Maintenance Contract):** Recurring post-warranty service agreements.
