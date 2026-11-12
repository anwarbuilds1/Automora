# Developer Guide: Adding a Database Entity

## 1. Rules for Database Entities

1. **Mandatory Tenancy:** The table must have an `organization_id UUID NOT NULL` column referencing `organizations(id)`.
2. **Row-Level Security:** Enable RLS and apply the tenant isolation policy.
3. **Primary Key:** Use `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` (or UUID v7).
4. **Timestamps:** Include `created_at` and `updated_at` (TIMESTAMPTZ).

---

## 2. Example Migration Template

Create a timestamped migration file:

```sql
-- 1. Create table
CREATE TABLE IF NOT EXISTS customer_sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_account_id UUID NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
    site_name VARCHAR(150) NOT NULL,
    site_address TEXT NOT NULL,
    hazardous_zone_rating VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Create index
CREATE INDEX idx_customer_sites_org_customer
    ON customer_sites (organization_id, customer_account_id);

-- 3. Enable RLS
ALTER TABLE customer_sites ENABLE ROW LEVEL SECURITY;

-- 4. Apply Tenant Isolation Policy
CREATE POLICY customer_sites_tenant_isolation ON customer_sites
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```
