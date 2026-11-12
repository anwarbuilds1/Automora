# Non-Functional Requirements: Automora

## 1. Performance & Latency

- **NFR-PERF-01: API Response Latency:** 95% of standard read/write REST API operations must respond in `< 250ms` under nominal load.
- **NFR-PERF-02: Quotation Margin Calculation:** Calculating BOM rollups, taxes, and margin updates for complex quotes (up to 500 line items) must execute in `< 150ms`.
- **NFR-PERF-03: PDF Generation:** High-fidelity quotation PDF generation (including headers, item schedules, terms, and technical annexures up to 25 pages) must render in `< 3.5 seconds`.
- **NFR-PERF-04: Database Query Performance:** All relational queries must execute using indexed fields, targeting `< 50ms` execution time.

---

## 2. Security & Compliance

- **NFR-SEC-01: Multi-Tenant Data Isolation:** Zero cross-tenant data contamination. Every query is filtered by `organization_id` backed by PostgreSQL Row-Level Security (RLS).
- **NFR-SEC-02: Encryption at Rest and in Transit:** All sensitive database records (pricing, margins, tokens) encrypted with AES-256; all external communication enforced via TLS 1.3.
- **NFR-SEC-03: Access Control (RBAC):** Strict role-based permissions enforced at the application controller and service layers.
- **NFR-SEC-04: Audit Logging:** All commercial state transitions (Quote Approved, Margin Override, Order Confirmed) recorded in an append-only audit log with user ID, timestamp, IP, and payload snapshot.

---

## 3. Reliability, Availability & Scalability

- **NFR-REL-01: System Availability:** The SaaS platform targets 99.9% uptime (excluding scheduled maintenance windows).
- **NFR-REL-02: Idempotency:** All state-modifying operations (quotation submission, approval, order conversion) must accept an `Idempotency-Key` header to prevent duplicate processing on network retries.
- **NFR-REL-03: Scalability:** The modular monolith must scale horizontally across multiple stateless container instances behind a reverse proxy/load balancer.

---

## 4. Maintainability & Code Quality

- **NFR-MAINT-01: File Size Policy:** No implementation source file may exceed **250 lines of code** (target: 50–200 lines). Enforced via automated CI linting.
- **NFR-MAINT-02: Type Strictness:** TypeScript strict mode enabled with `noImplicitAny: true`. Zero untyped variables allowed in production code.
- **NFR-MAINT-03: Module Isolation:** Strictly enforce public entry points (`@/modules/<name>/index.ts`). No cross-module deep imports.
- **NFR-MAINT-04: Test Coverage:** Unit test coverage targeting `> 80%` on core domain models, pricing calculators, and approval state machines.
