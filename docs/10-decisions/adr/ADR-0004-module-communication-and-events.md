# ADR-0004: In-Process Typed Event Bus for Decoupled Module Communication

## Status

**Accepted**

## Date

2026-11-12

## Context

In a modular monolith, modules frequently need to react to occurrences in other domains. For instance, when a Quotation Revision is submitted, the Approvals module must create approval tasks, the Notifications module must alert managers, and the Audit module must record a snapshot. Direct synchronous coupling between modules causes circular dependencies and tight binding.

## Decision

We implement an **In-Process Strongly-Typed Event Bus**.

- Modules define and publish typed domain events (e.g. `QuotationApprovedEvent`).
- Consumers subscribe to events asynchronously or via post-commit hooks.
- Cross-module communication is asynchronous where eventual consistency is permissible, and uses published application interfaces (`@/modules/<name>`) where immediate synchronous results are required.

## Alternatives Considered

1. **External Message Broker (Kafka / RabbitMQ):** Deferred. Adds unnecessary infrastructure overhead for an early-stage modular monolith. Can be introduced behind the existing event bus interface later if distributed processing becomes necessary.
2. **Direct Method Invocations Across Modules:** Rejected. Leads directly to circular imports and spaghetti coupling.

## Consequences

- **Positive:** Zero infrastructure overhead, total type safety via TypeScript, clean decoupling of side effects from core transactions.
- **Negative / Risks:** Developers must ensure event handlers are idempotent.

## References

- [EVENT_DRIVEN_DESIGN.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/EVENT_DRIVEN_DESIGN.md)
- [MODULE_BOUNDARIES.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/MODULE_BOUNDARIES.md)
