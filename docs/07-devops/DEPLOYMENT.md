# Deployment Strategy & Edge Operations: Automora

## 1. Standardized Serverless Edge Architecture

Automora deploys to a global, serverless edge topology as formalized in [ADR-0010](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md):

```mermaid
flowchart TD
    subgraph EdgeClients["Edge Delivery"]
        Browser["User Browser"] -->|"HTTPS / Edge Anycast"| CF_Pages["Cloudflare Pages<br/>(Vite + React SPA)"]
        Browser -->|"REST API / JWT"| CF_Workers["Cloudflare Workers<br/>(Express API with nodejs_compat)"]
    end

    subgraph DataRouting["Edge Connection Acceleration"]
        CF_Workers -->|"Pooled TCP / SSL"| Hyperdrive["Cloudflare Hyperdrive / Supabase Supavisor<br/>(Transaction Pooling, Port 6543)"]
    end

    subgraph Persistence["Managed Persistence"]
        Hyperdrive -->|"PostgreSQL Wire Protocol"| Supabase[("Supabase Managed PostgreSQL 16+<br/>(Kernel RLS Multi-Tenancy)")]
        CF_Workers -.->|"Generated PDFs & Files"| R2[("Cloudflare R2 Object Storage")]
    end
```

---

## 2. Environment Topology & Separation

Automora maintains strict isolation across three operational environments:

| Dimension              | Local Development                        | Staging (Pre-Release / Partner)           | Production (Live Tenants)                         |
| :--------------------- | :--------------------------------------- | :---------------------------------------- | :------------------------------------------------ |
| **Frontend**           | Vite Dev Server (`localhost:5173`)       | Cloudflare Pages Preview / Staging Branch | Cloudflare Pages Production (`app.automora.io`)   |
| **Backend API**        | Node / `wrangler dev` (`localhost:3000`) | Cloudflare Workers Staging Environment    | Cloudflare Workers Production (`api.automora.io`) |
| **Database**           | Docker PostgreSQL 16 / Supabase CLI      | Dedicated Supabase Staging Instance       | Supabase Managed High-Availability Cluster        |
| **Connection Pooling** | Direct connection (`localhost:5432`)     | Supabase Transaction Pooler (Port 6543)   | Cloudflare Hyperdrive / Supavisor (Port 6543)     |
| **Storage (Object)**   | Local mock / MinIO                       | Cloudflare R2 Staging Bucket              | Cloudflare R2 Production Bucket                   |

---

## 3. Configuration & Secret Management

1. **Frontend Environment:**
   - Public build-time variables configured via Cloudflare Pages dashboard (`VITE_API_URL`, `VITE_APP_ENV`).
   - Zero application secrets or keys stored in frontend code or bundles.
2. **Backend API Environment & Secrets:**
   - Injected securely via Cloudflare Worker Secrets (`wrangler secret put <NAME>`):
     - `DATABASE_URL`: Connection string targeting Hyperdrive or Supabase Transaction Pooler (port 6543).
     - `DATABASE_DIRECT_URL`: Administrative connection string targeting port 5432 (used exclusively for migrations).
     - `JWT_SIGNING_SECRET`: Secret key for tenant session token authentication.
     - `TICKET_SECRET_KEY`: HMAC key for approval finalization ticket generation.
   - Application configuration service maps Worker request `env` bindings to module services.
3. **Database Secrets:**
   - Supabase database master credentials managed via Supabase Vault; never stored in repository or shared across tenants.

---

## 4. Custom Domains, Routing & Security Headers

- **Domain Mapping:**
  - `app.automora.io` -> Cloudflare Pages (Frontend SPA).
  - `api.automora.io` -> Cloudflare Workers (Backend API).
- **CORS Configuration:**
  - Strict origin enforcement allowing requests only from approved origins (`https://app.automora.io`, pre-approved staging domains).
  - Pre-flight handling (`OPTIONS`) returns explicit `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`.
- **Security Headers (Cloudflare Managed & API Middleware):**
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.automora.io;`

---

## 5. Release Sequence & Migration Deployment

Automora uses an **expand-contract** zero-downtime deployment pipeline:

```mermaid
sequenceDiagram
    autonumber
    participant CI as GitHub Actions CI
    participant DB as Supabase PostgreSQL (Port 5432)
    participant CFW as Cloudflare Workers
    participant CFP as Cloudflare Pages

    Note over CI: 1. Automated Verification (Lint, Typecheck, Tests, Link Audit)
    CI->>DB: 2. Execute Migrations (Direct Port 5432 via Administrative Runner)
    DB-->>CI: Migration Succeeded
    CI->>CFW: 3. Deploy Backend Worker (`wrangler deploy`)
    CFW-->>CI: Worker Deployed to Edge
    CI->>CFP: 4. Build & Deploy Frontend (`wrangler pages deploy dist`)
    CFP-->>CI: Pages Deployed to Edge
    Note over CI: 5. Synthetic Smoke Tests against live endpoints
```

1. **Pre-Deployment Migration:**
   - Migrations are executed from the GitHub Actions CI environment connecting directly to Supabase primary PostgreSQL (port 5432).
   - Migrations must strictly be additive/backward-compatible so that existing running Worker instances are not broken.
2. **Atomic Edge Deployment:**
   - Backend Cloudflare Worker deployed with atomic instant traffic cutover.
   - Frontend Cloudflare Pages bundle uploaded and atomically promoted.
3. **Post-Deployment Assertions:**
   - Automated synthetic smoke assertions test health endpoints (`/healthz`), tenant authentication, and quotation retrieval.
4. **Rollback Strategy:**
   - Instant rollback via Cloudflare dashboard or `wrangler rollback` to previous active deployment ID (< 5 seconds).
   - Database rollback scripts executed if necessary via verified down-migrations.

---

## 6. Observability, Logging & Monitoring

- **Edge Execution Telemetry:** Cloudflare Workers Tail logs and Workers Analytics Engine track request duration, CPU time, and error rates.
- **Application Error Tracking:** Sentry integration for unhandled exception capture and user-impact reporting.
- **Database Telemetry:** Supabase PostgreSQL monitoring, connection pool saturation telemetry, and `pg_stat_statements` query execution analytics.
- **Audit Logging:** Security-sensitive administrative and approval actions stored in immutable database audit tables.

---

## 7. References

- [ADR-0010: Standardized Technology Stack & Serverless Edge Deployment](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)
- [CI_CD.md](CI_CD.md)
- [SYSTEM_ARCHITECTURE.md](../02-architecture/SYSTEM_ARCHITECTURE.md)
- [DATABASE_DESIGN.md](../05-database/DATABASE_DESIGN.md)
