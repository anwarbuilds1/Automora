# Multi-Tenancy Architecture: Automora

## 1. Multi-Tenant Request Isolation Flow

```mermaid
flowchart TD
    REQ["Incoming API Request"] --> AG["AuthGuard (Bearer JWT Verification)"]
    AG --> TC["TenantContextMiddleware (Extracts x-organization-id)"]
    TC --> MEM{"Verify Active Membership in Tenant"}
    MEM -- "Not Member / Inactive" --> ERR["HTTP 403 Forbidden Access"]
    MEM -- "Active Member" --> CTX["Attach TenantContext (org_id, roles, perms)"]
    CTX --> POOL["Acquire Connection from PG Pool"]
    POOL --> TX["BEGIN Transaction"]
    TX --> SET["SELECT set_config('app.current_tenant_id', org_id, true)"]
    SET --> SQL["Execute Query / Domain Mutation"]
    SQL --> RLS{"PostgreSQL Kernel RLS (FORCE ROW LEVEL SECURITY)"}
    RLS -->|"Matches current_tenant_id"| DATA["Return Tenant Data Rows"]
    RLS -->|"Does NOT match"| HIDE["Conceal Foreign Rows (0 rows returned)"]
    DATA --> CM["COMMIT Transaction"]
    CM --> FIN["finally: RESET ALL; connection.release()"]
    FIN --> RES["Send Response to Client"]
```

---

## 2. Multi-Tenancy Strategy: Pooled Database with RLS

Automora utilizes a **Pooled Multi-Tenant Database Architecture with Discriminator Columns and PostgreSQL Row-Level Security (RLS)**.

### Rationale

- **Resource Efficiency:** Avoids the massive operational and financial overhead of running separate database instances for hundreds of small-to-midsize industrial businesses.
- **Hardware Density:** Efficient connection pooling and resource sharing.
- **Kernel-Level Isolation:** PostgreSQL RLS operates at the database kernel level. Even if an application query accidentally omits `WHERE organization_id = ...`, PostgreSQL refuses to return, modify, or delete rows belonging to another tenant.

---

## 3. Verified Row-Level Security (RLS) Implementation (Phase 1)

Every tenant-scoped table contains `organization_id UUID NOT NULL` (except root `organizations` where `id` is the tenant key):

```sql
-- 1. Enable RLS on the table
ALTER TABLE organization_memberships ENABLE ROW LEVEL SECURITY;

-- 2. Force RLS for all roles including table owner
ALTER TABLE organization_memberships FORCE ROW LEVEL SECURITY;

-- 3. Create the tenant isolation policy
CREATE POLICY memberships_tenant_isolation ON organization_memberships
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### Critical RLS Invariants Verified by Automated Integration Tests

In `src/modules/organization/__tests__/tenant-isolation.test.ts`, the following 8 isolation proofs are verified against PostgreSQL (tested against PostgreSQL 16 in CI and PostgreSQL 18.6 in local development):

1. **Read Isolation:** Tenant A cannot read Tenant B records (returns 0 rows).
2. **Update Isolation:** Tenant A cannot update Tenant B records (`rowCount = 0`).
3. **Delete Isolation:** Tenant A cannot delete Tenant B records (`rowCount = 0`).
4. **Fail-Safe on Missing Context:** If `app.current_tenant_id` is missing/empty, tenant tables return 0 rows rather than leaking records.
5. **Fail-Safe on Invalid Context:** Malformed UUIDs are rejected with `ValidationError`; non-existent UUIDs return 0 rows.
6. **Connection Pool Reuse Safety:** `runInTenantTransaction` executes `RESET ALL` in its `finally` block before releasing clients back to the pool. A reused connection retains zero residual session state.
7. **Membership Enforcement:** `TenantContextMiddleware` checks `organization_memberships` for an `ACTIVE` status before permitting requests. Unauthorized users receive `HTTP 403 Forbidden`.
8. **Owner Non-Bypass (`FORCE ROW LEVEL SECURITY`):** Verified via `pg_class.relforcerowsecurity = true` that even the `automora_app` application role is subject to RLS policies.

---

## 4. Production Supabase Verification Requirement

> [!CAUTION]
> Local PostgreSQL integration tests prove database kernel policy semantics on a direct connection, but do **NOT** prove that Supabase production edge routing, connection poolers (Supavisor / Hyperdrive), and default managed roles will maintain tenant isolation in production.  
> Prior to production deployment, the deployment-specific verification protocol documented in [SUPABASE_RLS_VERIFICATION_PLAN.md](../08-security/SUPABASE_RLS_VERIFICATION_PLAN.md) must be executed against a live Supabase staging cluster.
