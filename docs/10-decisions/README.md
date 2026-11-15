# Architecture Decision Records (ADRs): Automora

This directory contains records of significant architectural decisions made for Automora.

---

## 1. ADR Index

| ADR ID                                                                            | Title                                                                   |    Status    |    Date    |
| :-------------------------------------------------------------------------------- | :---------------------------------------------------------------------- | :----------: | :--------: |
| [ADR-0001](adr/ADR-0001-architecture-style.md)                                    | Adoption of Modular Monolith Architecture                               | **Accepted** | 2026-11-12 |
| [ADR-0002](adr/ADR-0002-database-selection.md)                                    | PostgreSQL 16+ as Core Relational Store                                 | **Accepted** | 2026-11-12 |
| [ADR-0003](adr/ADR-0003-multi-tenancy-strategy.md)                                | Multi-Tenancy via Row-Level Security (RLS)                              | **Accepted** | 2026-11-12 |
| [ADR-0004](adr/ADR-0004-module-communication-and-events.md)                       | In-Process Typed Event Bus for Decoupling                               | **Accepted** | 2026-11-12 |
| [ADR-0005](adr/ADR-0005-file-size-and-complexity-governance.md)                   | Strict 250 LOC Source File Size Governance                              | **Accepted** | 2026-11-12 |
| [ADR-0006](adr/ADR-0006-quotation-approval-and-revision-invariants.md)            | Quotation Revision Immutability & Approval Invariants                   | **Accepted** | 2026-11-12 |
| [ADR-0007](adr/ADR-0007-quotation-engine-financial-calculation-and-currency.md)   | Quotation Engine Financial Calculation & Multi-Currency Standards       | **Accepted** | 2026-11-13 |
| [ADR-0008](adr/ADR-0008-quotation-revision-snapshotting-and-deep-cloning.md)      | Quotation Revision Snapshotting & Deep Cloning Architecture             | **Accepted** | 2026-11-13 |
| [ADR-0009](adr/ADR-0009-catalogue-and-supplier-management-in-modular-monolith.md) | Catalogue and Supplier Management in Modular Monolith                   | **Accepted** | 2026-11-13 |
| [ADR-0010](adr/ADR-0010-technology-stack-and-deployment-architecture.md)          | Standardized Technology Stack & Serverless Edge Deployment Architecture | **Accepted** | 2026-11-15 |

---

## 2. ADR Governance Rules

- Decisions are sequential (`ADR-0001`, `ADR-0002`, ...).
- Accepted ADRs must **never be deleted or silently rewritten**.
- If a decision is superseded, its status becomes `Superseded` and it references the new ADR.
- Proposals use the standard template located at [ADR_TEMPLATE.md](../templates/ADR_TEMPLATE.md).
