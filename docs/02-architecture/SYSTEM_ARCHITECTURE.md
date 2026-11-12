# System Architecture: Automora

## 1. Architectural Philosophy: The Modular Monolith

Automora is architected as a **Modular Monolith**.

Rather than adopting microservices—which introduce distributed transaction complexity, network serialization latency, independent CI/CD overhead, and severe operational friction for early-stage B2B SaaS—Automora enforces strict logical modular boundaries within a single unified deployment artifact.

### Core Architectural Qualities

1. **Maintainability:** Shared TypeScript types across domain boundaries, single repository.
2. **Strict Encapsulation:** Modules own their data and expose only explicit public API contracts.
3. **Decoupled Communication:** Cross-module coordination is handled via explicit application interfaces and an in-process typed event bus.
4. **Future-Proofing:** Because boundaries are clean, any individual module (such as the PDF Generator or Quotation Engine) can be extracted into an independent microservice in the future if scale demands it, without rewriting business logic.

---

## 2. System Context Diagram (C4 Level 1)

```mermaid
flowchart TD
    subgraph Users["System Users"]
        U1["Sales Engineer"]
        U2["Estimation Engineer"]
        U3["Approver / Director"]
        U4["Org Administrator"]
    end

    subgraph AutomoraPlatform["Automora Platform"]
        APP["Automora Web App & API Engine"]
    end

    subgraph ExternalSystems["External Ecosystem"]
        EMAIL["Corporate Email / SMTP"]
        WHATSAPP["WhatsApp Business API"]
        SUPPLIERS["Vendor Component Portals"]
        STORAGE["Cloud Object Storage (S3/GCS)"]
        ERP["Client ERP (SAP / Tally / Zoho)"]
    end

    U1 -->|"Manages Leads & Quotes"| APP
    U2 -->|"Builds BOM & Estimates"| APP
    U3 -->|"Reviews & Approves"| APP
    U4 -->|"Configures Policies"| APP

    APP -->|"Sends Notifications & Approvals"| EMAIL
    APP -->|"Sends Instant Alerts"| WHATSAPP
    APP -->|"Stores Quotation PDFs & Schematics"| STORAGE
    APP -.->|"Price Feeds (Future)"| SUPPLIERS
    APP -.->|"Order Handoff (Phase 6)"| ERP
```

---

## 3. Container & Component Architecture (C4 Level 2)

```mermaid
flowchart TD
    subgraph ClientTier["Presentation Tier (Web Client)"]
        SPA["React / Next.js SPA Web App"]
    end

    subgraph BackendTier["Application Tier (Modular Monolith)"]
        API["API & Controller Layer (REST / JSON)"]
        AUTH_MW["Tenant & Auth Middleware"]

        subgraph Modules["Domain Modules"]
            CRM_MOD["CRM Module"]
            ENQ_MOD["Enquiries Module"]
            QUO_MOD["Quotations & BOM Module"]
            APP_MOD["Approvals Module"]
            ORD_MOD["Sales Orders Module"]
        end

        EVENT_BUS["In-Process Typed Event Bus"]
        PDF_SVC["Headless PDF Engine"]
    end

    subgraph DataTier["Data & Persistence Tier"]
        DB[(PostgreSQL 16+ with RLS)]
        REDIS[(Redis Cache & Job Queue)]
        S3[(Object Storage)]
    end

    SPA -->|"HTTPS / REST / JWT"| API
    API --> AUTH_MW
    AUTH_MW --> CRM_MOD
    AUTH_MW --> ENQ_MOD
    AUTH_MW --> QUO_MOD
    AUTH_MW --> APP_MOD
    AUTH_MW --> ORD_MOD

    CRM_MOD -.->|"Domain Events"| EVENT_BUS
    QUO_MOD -.->|"Domain Events"| EVENT_BUS
    APP_MOD -.->|"Domain Events"| EVENT_BUS
    EVENT_BUS --> APP_MOD
    EVENT_BUS --> ORD_MOD

    QUO_MOD --> PDF_SVC
    PDF_SVC --> S3

    CRM_MOD --> DB
    ENQ_MOD --> DB
    QUO_MOD --> DB
    APP_MOD --> DB
    ORD_MOD --> DB

    EVENT_BUS -.-> REDIS
```

---

## 4. Layered Architecture within Modules

Each module follows a clean four-layer separation:

```text
Presentation / Controller Layer (HTTP endpoints, DTO validation, route handlers)
                |
                v
Application Layer (Use cases, application services, command handlers, orchestrators)
                |
                v
Domain Layer (Business entities, value objects, domain services, domain events)
                |
                v
Infrastructure Layer (Database repositories, external client adapters, ORM mappings)
```

- **Domain:** Pure business rules. Zero dependencies on HTTP, database ORMs, or third-party SDKs.
- **Application:** Orchestrates use cases and coordinates domain objects.
- **Infrastructure:** Implements repository interfaces defined in the domain/application layers.
- **Presentation:** Translates external HTTP requests into application commands and formats responses.
