# ADR-0010: Standardized Technology Stack & Serverless Edge Deployment Architecture

## Status

**Accepted as Target Baseline (Runtime Compatibility Spike & Connection Strategy Benchmarking Required)**  
(Supersedes generic container deployment assumptions in ADR-0001 and ADR-0002)

## Date

2026-11-15

## Context

Automora's early architectural design established a TypeScript Modular Monolith with PostgreSQL (ADR-0001, ADR-0002). However, deployment and runtime specifications remained generic, assuming traditional long-running Docker containers on Kubernetes/ECS.

As an enterprise B2B SaaS platform for industrial automation system integrators, Automora requires:

1. **Low-Latency Edge Delivery:** Rapid frontend rendering and responsive quotation calculation across geographically distributed engineering teams.
2. **Operational Simplicity & Cost Efficiency:** Serverless infrastructure with zero idle cluster maintenance overhead.
3. **Enterprise Data Integrity:** Strict ACID relational transactions, kernel-enforced Row-Level Security (RLS), and reliable connection scaling.

We must formally standardize the presentation, application, database, and hosting tiers while clearly distinguishing established target selections from components requiring runtime verification.

---

## Decision

We adopt the following standardized technology stack as our **target deployment baseline**:

```mermaid
flowchart TD
    Client["Browser / Enterprise User"] -->|"HTTPS / Edge CDN"| Pages["Cloudflare Pages<br/>(Vite + React + TypeScript SPA)"]
    Pages -->|"REST API / JWT"| Workers["Cloudflare Workers<br/>(Express.js Modular Monolith with nodejs_compat)"]

    subgraph DatabaseConnectivity["Database Connectivity (Under Evaluation — Unresolved)"]
        direction TB
        OptA["Option A: Supabase Supavisor<br/>(Regional Transaction Pooler, Port 6543)"]
        OptB["Option B: Cloudflare Hyperdrive<br/>(Edge Connection Acceleration & Proxy)"]
    end

    subgraph DirectMigrationOnly["Direct Connection (CI / Migrations Only)"]
        DirectConn["Direct PostgreSQL Port 5432<br/>(Administrative Credentials)"]
    end

    Workers -.->|"Option A: Pooled TCP"| OptA
    Workers -.->|"Option B: Edge Accelerated"| OptB

    OptA -->|"PostgreSQL Wire Protocol"| Supabase[("Supabase Managed PostgreSQL 16+<br/>(Kernel RLS Multi-Tenancy)")]
    OptB -->|"PostgreSQL Wire Protocol"| Supabase
    DirectConn -->|"DDL Migrations Only"| Supabase
```

### 1. Presentation Tier (Frontend)

- **Tooling & Build:** **Vite** with **React** and **TypeScript** (strict mode).
- **Hosting Target:** **Cloudflare Pages**.
- **Status:** **Proven / Industry Standard.** Static build artifact with automated PR preview deployments, zero server management, and global edge CDN caching.

### 2. Application Tier (Backend)

- **Framework & Architecture:** **Express.js** modular monolith in **TypeScript**.
- **Hosting Target:** **Cloudflare Workers** utilizing `nodejs_compat`.
- **Runtime Model:** Event-driven edge serverless execution using Worker `fetch(request, env, ctx)` handler with an Express compatibility bridge (e.g. `@codegenie/serverless-express` or `nodejs_compat_v2` HTTP bridge).
- **Status:** **Target Architecture Pending Runtime Compatibility Spike.** While `nodejs_compat` provides core Node.js polyfills, deploying Express inside Cloudflare Workers requires an isolated executable proof-of-concept before production claims can be made.

### 3. Persistence Tier (Database)

- **Managed Provider:** **Supabase**.
- **Engine Baseline:** **PostgreSQL 16+** with native Row-Level Security (RLS). (Minimum supported version: 16.0).
- **Tenant Isolation:** Enforced via `organization_id` foreign keys and PostgreSQL kernel RLS (`SET LOCAL automora.current_organization_id = ...`).
- **Connection Strategy:** Evaluated below (Supavisor vs. Hyperdrive). Unresolved pending controlled comparison.
- **Migration Ownership:** Executed directly against primary PostgreSQL during CI/CD deployment pipelines using direct connection (port 5432), never from edge Workers.
- **Status:** **Target Baseline Subject to Deployment Verification Plan.** (See [SUPABASE_RLS_VERIFICATION_PLAN.md](../../08-security/SUPABASE_RLS_VERIFICATION_PLAN.md)).

---

## Express.js on Cloudflare Workers: Compatibility & Constraint Analysis

Deploying Express.js on Cloudflare Workers differs fundamentally from a traditional Node.js process. Production compatibility is **not claimed** until an isolated compatibility spike proves the following deliverables:

| Verification Area              | Specific Risk / Constraint                          | Required Spike Deliverable                                                                                                  |
| :----------------------------- | :-------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| **Fetch Bridge Execution**     | Workers use V8 isolates without `app.listen()`.     | Prove `@codegenie/serverless-express` or `nodejs_compat_v2` routes requests without socket hang-ups or uncaught exceptions. |
| **Database Pool Acceleration** | Worker isolates cannot maintain stateful TCP pools. | Prove database transactions execute `SET LOCAL` without connection state bleed.                                             |
| **Resource Ceilings**          | Workers enforce 128 MB RAM default and CPU limits.  | Benchmark cold-start latency and verify memory remains safely within limits under representative quotation calculations.    |
| **Asynchronous Completion**    | Workers freeze once response resolves.              | Validate that in-process event bus promises complete reliably when wrapped in `ctx.waitUntil()`.                            |
| **Heavy Computation / PDF**    | Headless Chromium cannot run in a 128 MB isolate.   | Verify offloading PDF generation to Cloudflare Browser Rendering or an external worker.                                     |

> [!IMPORTANT]
> **No Framework Substitution Without ADR:** Express.js remains the mandatory backend API architecture. If the compatibility spike identifies unresolvable runtime blockers, an ADR must be submitted to evaluate alternatives before any framework changes are made.

---

## Database Connectivity: Comparative Evaluation & Unresolved Decision

Connecting serverless edge workers to a relational database presents unique connection management challenges. Opening direct TCP connections per request would exhaust PostgreSQL connection limits (`max_connections = 100-300`).

We evaluate three distinct connectivity models:

### 1. Distinct Connectivity Models

1. **Model A: Supabase Supavisor (Port 6543 - Transaction Pooling)**
   - Managed transaction pooler hosted directly by Supabase.
   - Allocates connections on `BEGIN` and returns them to the pool immediately upon `COMMIT` or `ROLLBACK`.
   - Requires application code to strictly scope session configuration to transactions (`SET LOCAL`).
2. **Model B: Cloudflare Hyperdrive**
   - Cloudflare-managed edge database proxy. Workers connect to Hyperdrive within Cloudflare's global edge network; Hyperdrive maintains pooled connections to Supabase.
   - Caches prepared statements and reduces TCP/TLS connection handshake latency from edge isolates to regional databases.
3. **Model C: Direct PostgreSQL Connectivity (Port 5432)**
   - Direct connection without intermediate pooling proxies.
   - **Decision on Direct Connection:** Prohibited for runtime edge Workers due to connection exhaustion. Strictly reserved for CI/CD database migration runners executing DDL.

---

### 2. Decision Matrix: Supavisor vs. Cloudflare Hyperdrive

| Decision Criterion           | Model A: Supabase Supavisor (Port 6543)                                  | Model B: Cloudflare Hyperdrive                                                                  | Operational Implication                                                                      |
| :--------------------------- | :----------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **Transaction Semantics**    | Native PostgreSQL wire protocol transaction-mode pooling.                | Proxies wire protocol; manages transactions at edge.                                            | Both require strict `BEGIN ... COMMIT` blocks for multi-statement atomic operations.         |
| **Connection Reuse**         | Reuses backend connections immediately on transaction close.             | Maintains warm connections from Cloudflare edge to origin.                                      | Both require zero residual state to prevent cross-tenant bleed.                              |
| **Tenant Context Isolation** | Requires `SET LOCAL` inside transaction; cleared on `COMMIT`/`ROLLBACK`. | Requires `SET LOCAL`; must verify Hyperdrive statement caching does not leak `current_setting`. | **Critical verification:** Statement cache must not alter parameter bindings across tenants. |
| **Connection Limits**        | Handles tens of thousands of client connections to Supabase.             | Absorbs worker connection spikes before they reach Supabase.                                    | Both protect PostgreSQL against connection starvation.                                       |
| **Rollback Behavior**        | Issues `DISCARD ALL` / resets connection on transaction abort.           | Forwards rollback; releases proxy connection.                                                   | Both must guarantee clean state on abrupt worker disconnects.                                |
| **Edge-to-DB Latency**       | Edge worker must establish TCP/TLS connection to regional pooler.        | Workers connect to Hyperdrive locally within Cloudflare; warm connections to DB.                | Hyperdrive offers theoretically lower latency from geographically distant edge nodes.        |
| **Operational Complexity**   | Built-in to Supabase; zero extra configuration or billing.               | Requires Cloudflare Hyperdrive configuration in `wrangler.toml` and Cloudflare billing.         | Supavisor has lower operational complexity and fewer moving parts.                           |

---

### 3. Final Decision Status: Explicitly Unresolved

> [!WARNING]
> **No Presumed Equivalence:**  
> Supabase Supavisor and Cloudflare Hyperdrive are **not interchangeable drop-in equivalents**. They operate at different network layers (regional origin pooler vs. edge proxy) with distinct statement caching and connection lifecycle behaviors.  
> **Status:** The production connection strategy remains **explicitly unresolved** pending a controlled comparative benchmarking spike during deployment staging.  
> Until that spike is completed and reviewed, the application must remain connection-agnostic, interacting strictly through a standard `DATABASE_URL` environment binding.

---

## Alternatives Considered

1. **Full Containerized Deployment (Kubernetes / AWS ECS):**
   - _Rejected:_ High idle baseline cost ($150–$400/month), substantial DevOps maintenance (cluster patching, auto-scaling groups, ALB configuration), and regional latency bottlenecks.
2. **Fullstack Next.js SSR on Vercel:**
   - _Rejected:_ Blurs clean domain module boundaries, entangles API logic with React server components, and locks backend architecture into Vercel's proprietary ecosystem.
3. **Native Worker Rewrite (Hono / itty-router):**
   - _Rejected:_ Breaches approved Express.js architectural baseline and existing middleware abstractions. Preserving Node.js/Express compatibility maintains developer familiarity and portable testing.

---

## Consequences

### Positive

- Unified global edge deployment with near-zero cold starts and minimal latency.
- Vastly reduced infrastructure overhead for early-stage B2B SaaS operations.
- Strong enterprise security posture: Supabase PostgreSQL provides proven kernel RLS and transactional integrity.
- Automated per-PR preview environments on Cloudflare Pages and Supabase branch databases.

### Negative & Operational Requirements

- PDF generation cannot execute in the standard API Worker isolate; requires external execution worker.
- Express middleware must adhere to Worker isolate constraints (no `process.env` assumptions, no native C++ modules).
- Background event dispatching requires explicit `ctx.waitUntil()` coordination.
- Requires successful execution of the Express-on-Workers compatibility spike prior to production rollout.
- Requires controlled benchmark of Supavisor vs. Hyperdrive before finalizing production connection configuration.

---

## References

- [SYSTEM_ARCHITECTURE.md](../../02-architecture/SYSTEM_ARCHITECTURE.md)
- [SUPABASE_RLS_VERIFICATION_PLAN.md](../../08-security/SUPABASE_RLS_VERIFICATION_PLAN.md)
- [DATABASE_DESIGN.md](../../05-database/DATABASE_DESIGN.md)
- [CI_CD.md](../../07-devops/CI_CD.md)
- [DEPLOYMENT.md](../../07-devops/DEPLOYMENT.md)
