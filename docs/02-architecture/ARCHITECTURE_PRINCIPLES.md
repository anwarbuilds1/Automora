# Architectural Principles & Tenets: Automora

The following fundamental architectural tenets guide all design, engineering, and refactoring decisions in Automora.

---

## 1. Tenet 1: Modular Monolith First

- **Principle:** Build a clean, decoupled modular monolith before considering microservices.
- **Rationale:** Microservices add immense overhead (network latency, eventual consistency, complex deployment orchestration) that damages agility in early-stage SaaS.
- **Rule:** Maintain zero physical dependencies between modules except via published contracts (`index.ts`) and domain events.

---

## 2. Tenet 2: Absolute Multi-Tenant Isolation

- **Principle:** No customer shall ever observe or modify another customer's data.
- **Rationale:** Industrial automation companies operate in fierce competition. Pricing, BOM calculations, supplier discounts, and client lists are sensitive trade secrets.
- **Rule:** Every persistent entity MUST have an `organization_id` foreign key. Database queries must enforce PostgreSQL Row-Level Security (RLS) policies.

---

## 3. Tenet 3: Deterministic Financial & Margin Logic

- **Principle:** All monetary, tax, discount, markup, and gross margin calculations must be deterministic, mathematically exact, and executed on the backend.
- **Rationale:** Rounding errors or client-side calculation bugs lead to inaccurate quotations, legal disputes, and eroded profits.
- **Rule:** Never trust totals sent by client applications. Use integer cents/micros or fixed-precision arithmetic (never floating point `IEEE 754` for money).

---

## 4. Tenet 4: Immutability of Commercial Commitments

- **Principle:** An approved quotation is a commercial commitment that cannot be mutated.
- **Rationale:** If an approved quote could be edited directly, audit trails would be invalid, and sales teams could alter prices after executive sign-off.
- **Rule:** When a quotation changes, a new revision (`rev_number + 1`) is created as a separate record, cloning the original and resetting approvals.

---

## 5. Tenet 5: Pragmatic Clean Code & Size Limits

- **Principle:** Code must be clear, single-purpose, and maintainable by both human engineers and AI coding agents.
- **Rationale:** Giant 1,000-line monolithic files degrade AI model performance and conceal subtle bugs.
- **Rule:** Strict limit of **250 lines of code** per source file. Prefer small, highly focused files (50–200 lines).

---

## 6. Tenet 6: Event-Driven Module Decoupling

- **Principle:** Modules publish domain events to notify the system of significant occurrences; they do not reach into other modules' internal controllers.
- **Rationale:** Prevents circular dependencies and enables modules to evolve independently.
- **Rule:** Communication across module boundaries occurs through explicit synchronous interfaces or asynchronous typed domain events.
