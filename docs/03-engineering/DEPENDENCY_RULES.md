# Dependency Rules & Circular Dependency Prevention

## 1. Zero Circular Dependency Policy

Circular dependencies between files or modules create runtime initialization deadlocks, memory leaks, fragile unit tests, and severe comprehension obstacles for AI coding agents.

**Rule:** The dependency graph of Automora must be a Directed Acyclic Graph (DAG). Any circular reference between modules or internal files is a build-blocking violation.

```mermaid
flowchart LR
    subgraph Allowed["Allowed Acyclic Flow"]
        QUO["Quotations"] -->|"Emits Event"| BUS["Event Bus"]
        BUS -->|"Consumes Event"| APP["Approvals"]
    end

    subgraph Prohibited["Prohibited Circular Coupling"]
        M1["Module A"] -->|"Imports"| M2["Module B"]
        M2 -->|"Imports"| M1
    end
```

---

## 2. Shared Code Discipline

Shared code (`src/shared/`) must remain lean and domain-agnostic.

### What Belongs in `src/shared/`:

- Generic base types (`Result<T, E>`, `Entity<ID>`, `ValueObject`).
- Cross-cutting technical infrastructure (database connection pool, event bus implementation, structured logger, JWT helper).
- Standard application exceptions (`DomainError`, `NotFoundError`, `UnauthorizedError`).

### What MUST NEVER be placed in `src/shared/`:

- Business entities (e.g. `Lead`, `Quotation`, `Enquiry`).
- Specific domain calculations (e.g. BOM costing, quotation approval thresholds).
- Shared code must not become a dumping ground to bypass module boundaries.

---

## 3. External Dependencies & Licensing

1. **Deterministic Lockfile:** All external npm packages must be installed via `pnpm install` with lockfile verification.
2. **License Compatibility:** Only packages with permissive open-source licenses (MIT, Apache 2.0, BSD, ISC) may be introduced. GPL, AGPL, or ambiguous proprietary packages are prohibited without legal sign-off.
3. **Minimal Footprint:** Prefer lightweight, battle-tested libraries (e.g. `zod` for validation, `vitest` for tests) over heavy, multi-megabyte frameworks.
