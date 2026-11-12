# ADR-0002: PostgreSQL 16+ as Core Relational Datastore

## Status

**Accepted**

## Date

2026-11-12

## Context

Automora handles commercial quotation calculations, multi-level financial approvals, customer purchase orders, and revision lineage. The data model requires rigorous ACID transactions, multi-table relationships, complex constraints, and robust multi-tenant data isolation.

## Decision

We select **PostgreSQL 16+** as the primary relational database.

- **Relational Integrity:** Foreign key constraints, check constraints, and transactional consistency for financial data.
- **Row-Level Security (RLS):** Database kernel enforcement of multi-tenant isolation.
- **JSONB Capabilities:** Flexible storage for dynamic technical specifications and customizable BOM item attributes without requiring schema migrations for every user-defined field.

## Alternatives Considered

1. **MongoDB / Document Store:** Rejected. Lack of relational foreign key integrity and ACID multi-document transaction friction make it hazardous for financial calculations and audit trails.
2. **MySQL:** Rejected. Lacks native Row-Level Security (RLS), weaker JSONB querying capabilities, and less sophisticated partial indexing.

## Consequences

- **Positive:** Rock-solid data integrity, zero risk of cross-tenant data bleed via RLS, rich query optimization tools (`EXPLAIN ANALYZE`).
- **Negative / Risks:** Requires careful connection pooling management (e.g. PgBouncer) under high concurrency.

## References

- [DATABASE_DESIGN.md](file:///home/anwar/Workspace/personal/automora/docs/05-database/DATABASE_DESIGN.md)
- [MULTI_TENANCY.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/MULTI_TENANCY.md)
