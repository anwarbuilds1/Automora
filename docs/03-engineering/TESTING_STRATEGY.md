# Testing Strategy & Commercial Invariants: Automora

## 1. The Automora Testing Pyramid

```mermaid
flowchart TD
    E2E["End-to-End Tests (Playwright)<br/>Complete Workflow: Lead -> Quote -> Approval -> Order"]
    INTEG["Integration Tests (Vitest + Testcontainers Postgres)<br/>Repositories, Event Bus, RLS Tenant Scoping, PDF Engine"]
    UNIT["Unit Tests (Vitest)<br/>Pricing Engine, Margin Rollups, State Machines, Policy Evaluators"]

    E2E --> INTEG --> UNIT
```

---

## 2. Testing Levels & Responsibilities

### 2.1 Unit Tests (Vitest)

- **Target:** Domain entities, value objects, mathematical calculations, validation rules.
- **Speed:** Instantaneous (< 5ms per test), zero network or database dependencies.
- **Scope:** 100% of mathematical pricing logic and approval matrix rules.

### 2.2 Integration Tests (Vitest + Real Database)

- **Target:** Repositories, PostgreSQL Row-Level Security policies, API controllers, event handlers.
- **Isolation:** Tests execute in isolated database transactions rolled back after each test or against ephemeral containerized databases.

### 2.3 End-to-End Tests (Playwright)

- **Target:** Critical user journeys:
  - Lead creation → technical evaluation → BOM creation → quotation submission.
  - Multi-tier approval routing → executive approval → PDF generation → client dispatch.
  - Revision branching (`Rev 0` → `Rev 1`) with diff assertion.

---

## 3. Mandatory Commercial Invariant Tests

All CI builds must pass tests asserting these non-negotiable business rules:

1. **Approval Enforcement:** An unapproved quotation revision cannot be dispatched if its calculated margin is below the tenant threshold.
2. **Revision Immutability:** Attempting to update line items or prices on an `APPROVED` or `SENT` quotation revision returns a `DomainError`.
3. **Cross-Tenant Isolation:** An authenticated user in Tenant A executing a query for Tenant B's quotation ID receives a `NotFoundError` (never data).
4. **Deterministic Math:** A BOM with 100 items containing currency conversions and discounts must yield identical penny-exact sums on every run.
