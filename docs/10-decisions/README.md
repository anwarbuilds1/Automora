# Architecture Decision Records (ADRs): Automora

This directory contains records of significant architectural decisions made for Automora.

---

## 1. ADR Index

| ADR ID                                                                                                                                  | Title                                                 |    Status    |    Date    |
| :-------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------- | :----------: | :--------: |
| [ADR-0001](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0001-architecture-style.md)                         | Adoption of Modular Monolith Architecture             | **Accepted** | 2026-11-12 |
| [ADR-0002](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0002-database-selection.md)                         | PostgreSQL 16+ as Core Relational Store               | **Accepted** | 2026-11-12 |
| [ADR-0003](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0003-multi-tenancy-strategy.md)                     | Multi-Tenancy via Row-Level Security (RLS)            | **Accepted** | 2026-11-12 |
| [ADR-0004](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0004-module-communication-and-events.md)            | In-Process Typed Event Bus for Decoupling             | **Accepted** | 2026-11-12 |
| [ADR-0005](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0005-file-size-and-complexity-governance.md)        | Strict 250 LOC Source File Size Governance            | **Accepted** | 2026-11-12 |
| [ADR-0006](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0006-quotation-approval-and-revision-invariants.md) | Quotation Revision Immutability & Approval Invariants | **Accepted** | 2026-11-12 |

---

## 2. ADR Governance Rules

- Decisions are sequential (`ADR-0001`, `ADR-0002`, ...).
- Accepted ADRs must **never be deleted or silently rewritten**.
- If a decision is superseded, its status becomes `Superseded` and it references the new ADR.
- Proposals use the standard template located at [ADR_TEMPLATE.md](file:///home/anwar/Workspace/personal/automora/docs/templates/ADR_TEMPLATE.md).
