# ADR-0001: Adoption of Modular Monolith Architecture

## Status

**Accepted**

## Date

2026-11-12

## Context

Automora is an early-stage B2B enterprise SaaS platform designed for industrial automation companies. The initial scope covers Sales & Quotation Automation, with planned expansion to project execution, engineering documentation, and maintenance. We need an architecture that enables high velocity, unified TypeScript typing, deterministic transactions, and simple deployment, while preventing the codebase from degrading into an unmaintainable "big ball of mud".

## Decision

We will build Automora as a **Modular Monolith**.

- All modules reside in a single repository and deploy as a single service.
- Each business domain (CRM, Enquiries, Quotations, Approvals, Orders) is encapsulated in `src/modules/<name>/`.
- Modules expose public APIs exclusively via `index.ts`. Deep imports into internal files are strictly prohibited.
- Cross-module communication occurs via explicit interfaces and an in-process typed event bus.

## Alternatives Considered

1. **Microservices from Day 1:** Rejected. Introduces extreme operational complexity, distributed transactions (sagas), network latency, and CI overhead for an early-stage team without proven bounded context stability.
2. **Traditional Monolith (Layered by Tech):** Rejected. Grouping all controllers in `controllers/` and all models in `models/` leads to tight coupling, leaky domain logic, and circular dependencies.

## Consequences

- **Positive:** Rapid development velocity, atomic transactions for financial quotes, single CI/CD pipeline, clear migration path to microservices later if individual modules require independent scaling.
- **Negative / Risks:** Requires strict discipline and automated linter enforcement to prevent engineers and AI agents from violating module boundaries.

## References

- [SYSTEM_ARCHITECTURE.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/SYSTEM_ARCHITECTURE.md)
- [MODULE_BOUNDARIES.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/MODULE_BOUNDARIES.md)
