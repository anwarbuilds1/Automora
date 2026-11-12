# ADR-0003: Multi-Tenancy Strategy with Discriminator Columns & Row-Level Security (RLS)

## Status

**Accepted**

## Date

2026-11-12

## Context

Automora is a multi-tenant B2B SaaS platform. Industrial automation system integrators and panel builders are direct competitors. A data breach where Company A views Company B's BOM costs or client discounts would be catastrophic. We need guaranteed isolation without the prohibitive operational cost of database-per-tenant.

## Decision

We adopt a **Shared Database with Discriminator Column (`organization_id`) and PostgreSQL Row-Level Security (RLS)**.

- Every tenant-scoped table includes `organization_id UUID NOT NULL REFERENCES organizations(id)`.
- RLS policies are enabled on all business tables.
- The application sets session context `SET LOCAL app.current_tenant_id = :orgId` upon acquiring a connection from the pool.
- Superuser database connections are prohibited in application services.

## Alternatives Considered

1. **Database-per-Tenant:** Rejected for initial phase. Operating and running migrations across 200+ distinct database instances incurs severe cost and orchestration overhead.
2. **Schema-per-Tenant:** Rejected. Migration maintenance across hundreds of schemas in PostgreSQL causes connection cache bloat and catalog locks.
3. **Application-Only Filtering (WHERE org_id = ...):** Rejected as sole defense. A single forgotten `WHERE` clause in an ORM or raw query leads to data leakage. RLS provides kernel-level defense-in-depth.

## Consequences

- **Positive:** Maximum operational density, low cloud hosting costs, bulletproof data protection enforced at the database layer.
- **Negative / Risks:** Developers must ensure all connections correctly set session parameters.

## References

- [MULTI_TENANCY.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/MULTI_TENANCY.md)
- [SECURITY.md](file:///home/anwar/Workspace/personal/automora/SECURITY.md)
