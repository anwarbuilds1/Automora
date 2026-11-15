# Data Flow Architecture: Automora

## 1. End-to-End Quotation Request Data Flow

The following diagram illustrates how data flows through the modular monolith layers when a Sales Engineer submits a quotation revision for approval.

```mermaid
sequenceDiagram
    autonumber
    actor User as Sales Engineer
    participant Web as Web Client (Vite + React SPA on Cloudflare Pages)
    participant API as API Controller Layer (Express on Cloudflare Workers)
    participant App as Application Service
    participant Domain as Domain Model & Invariants
    participant Infra as Database Repository
    participant Bus as In-Process Event Bus
    participant Notif as Notification Handler

    User->>Web: Click "Submit Quotation for Approval"
    Web->>API: POST /api/v1/quotations/:id/revisions/:rev/submit (with Idempotency-Key)
    API->>API: Validate JWT & Tenant Context (org_id)
    API->>API: Validate Request DTO with Zod
    API->>App: Execute SubmitForApprovalCommand
    App->>Infra: Fetch QuotationRevision by ID (scoped to org_id)
    Infra-->>App: QuotationRevision Entity
    App->>Domain: Evaluate Approval Policies (margin %, total value)
    Domain-->>App: ApprovalRequiredResult (Tier: Executive)
    App->>Domain: Transition State to PENDING_APPROVAL
    App->>Infra: Persist Revision State & Create ApprovalRequest
    Infra-->>App: Persisted
    App->>Bus: Publish QuotationSubmittedForApprovalEvent
    Bus-->>Notif: Trigger Event Handler
    Notif->>Notif: Send Notification to Approver (Email / WhatsApp)
    App-->>API: Command Execution Result DTO
    API-->>Web: HTTP 200 OK (Quotation Status: Pending Approval)
    Web-->>User: Display Approval Pending Status Banner
```

---

## 2. Invariant Protection in the Data Pipeline

1. **Tenant Filtering at Gateway:** All incoming HTTP requests pass through the `TenantMiddleware` which extracts the authenticated `organization_id` from the verified JWT claims and establishes an execution context.
2. **Deterministic Calculation:** Pricing, markup, and margin calculations are performed strictly inside the Domain Layer (`QuotationCalculator`). The database repository persists only verified financial figures.
3. **Transactional Integrity:** Creating an approval request and transitioning the revision state occurs within an atomic database transaction (`BEGIN ... COMMIT`). If notification dispatch fails, the database transaction does not roll back; instead, the event bus retries notification delivery asynchronously.
