# Multi-Tenancy Architecture: Automora

## 1. Multi-Tenant Request Isolation Flow

```mermaid
flowchart TD
    REQ["Incoming API Request"] --> MW["Tenant Resolution Middleware"]
    MW --> EXT["Extract Tenant ID from JWT Claims"]
    EXT --> CHK{"Does Organization Exist & Active?"}
    CHK -- "No" --> ERR["HTTP 401 / 403 Invalid Tenant"]
    CHK -- "Yes" --> CTX["Create Async TenantContext (org_id)"]
    CTX --> POOL["Acquire Connection from DB Pool"]
    POOL --> SET["Execute: SET LOCAL app.current_tenant_id = org_id"]
    SET --> SQL["Execute Application SQL Query"]
    SQL --> RLS{"PostgreSQL Row-Level Security (RLS)"}
    RLS -->|"Matches current_tenant_id"| DATA["Return Tenant Data Rows"]
    RLS -->|"Does NOT match"| HIDE["Omit / Hide Foreign Rows"]
    DATA --> RES["Send Response to Client"]
```

---

## 2. Multi-Tenancy Strategy: Pooled Database with RLS

Automora utilizes a **Pooled Multi-Tenant Database Architecture with Discriminator Columns and PostgreSQL Row-Level Security (RLS)**.

### Rationale

- **Resource Efficiency:** Avoids the massive operational and financial overhead of running separate database instances for hundreds of small-to-midsize industrial businesses.
- **Hardware Density:** Easy pooling and automatic scaling.
- **Bulletproof Isolation:** PostgreSQL RLS operates at the database kernel level. Even if an application query accidentally omits `WHERE organization_id = ...`, PostgreSQL will refuse to return or mutate rows belonging to another tenant.

---

## 3. Row-Level Security (RLS) Implementation

Every table in Automora (except system global reference tables) contains an `organization_id` column:

```sql
-- 1. Enable RLS on the table
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;

-- 2. Create the tenant isolation policy
CREATE POLICY quotation_tenant_isolation_policy ON quotations
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### Safety Rules for Engineers and AI Agents

1. **Never Bypass RLS:** Application database connections must never connect as PostgreSQL `superuser` (which bypasses RLS). A dedicated least-privilege `automora_app` role is used.
2. **Explicit Filtering in Application Code:** Even though RLS enforces isolation at the database level, application services must still explicitly include `organization_id` in queries for index optimization and defense-in-depth.
