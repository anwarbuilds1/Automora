-- Migration: 004_create_crm_schema
-- Up Migration: Create CRM tables, Row-Level Security policies, and seed CRM permissions

-- 1. Customers Table (Accounts / Industrial Clients)
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50),
    customer_type VARCHAR(50) NOT NULL DEFAULT 'PROSPECT',
    industry VARCHAR(100),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    billing_address JSONB NOT NULL DEFAULT '{}'::jsonb,
    shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_customers_org_id ON customers(organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(organization_id, name);
CREATE INDEX IF NOT EXISTS idx_customers_code ON customers(organization_id, code);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers FORCE ROW LEVEL SECURITY;

CREATE POLICY customers_tenant_isolation ON customers
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. Customer Contacts Table
CREATE TABLE IF NOT EXISTS customer_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    designation VARCHAR(100),
    department VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    mobile VARCHAR(50),
    is_primary BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_contacts_org_id ON customer_contacts(organization_id);
CREATE INDEX IF NOT EXISTS idx_contacts_customer_id ON customer_contacts(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_contacts_email ON customer_contacts(organization_id, email);

ALTER TABLE customer_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_contacts FORCE ROW LEVEL SECURITY;

CREATE POLICY customer_contacts_tenant_isolation ON customer_contacts
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Leads Table (Sales Inquiries / Opportunities)
CREATE TABLE IF NOT EXISTS leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    source VARCHAR(100) NOT NULL DEFAULT 'MANUAL',
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    contact_id UUID REFERENCES customer_contacts(id) ON DELETE SET NULL,
    company_name VARCHAR(255),
    contact_name VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    description TEXT,
    requirements TEXT,
    assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(50) NOT NULL DEFAULT 'NEW',
    estimated_value NUMERIC(15,2),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    next_follow_up_at TIMESTAMPTZ,
    lost_reason TEXT,
    disqualified_at TIMESTAMPTZ,
    converted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_leads_org_id ON leads(organization_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON leads(organization_id, assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_customer_id ON leads(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_leads_priority ON leads(organization_id, priority);
CREATE INDEX IF NOT EXISTS idx_leads_next_follow_up ON leads(organization_id, next_follow_up_at);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads FORCE ROW LEVEL SECURITY;

CREATE POLICY leads_tenant_isolation ON leads
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 4. Lead Follow-Ups Table
CREATE TABLE IF NOT EXISTS lead_follow_ups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    scheduled_at TIMESTAMPTZ NOT NULL,
    assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    follow_up_type VARCHAR(50) NOT NULL DEFAULT 'CALL',
    notes TEXT,
    outcome TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_follow_ups_org_id ON lead_follow_ups(organization_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_lead_id ON lead_follow_ups(organization_id, lead_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_scheduled ON lead_follow_ups(organization_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON lead_follow_ups(organization_id, status);

ALTER TABLE lead_follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_follow_ups FORCE ROW LEVEL SECURITY;

CREATE POLICY lead_follow_ups_tenant_isolation ON lead_follow_ups
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 5. CRM Activities Table (Immutable Timeline)
CREATE TABLE IF NOT EXISTS crm_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    activity_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activities_org_id ON crm_activities(organization_id);
CREATE INDEX IF NOT EXISTS idx_activities_entity ON crm_activities(organization_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activities_created ON crm_activities(organization_id, created_at DESC);

ALTER TABLE crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_activities FORCE ROW LEVEL SECURITY;

CREATE POLICY crm_activities_tenant_isolation ON crm_activities
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 6. Seed CRM Capabilities in Permissions Catalog
INSERT INTO permissions (code, name, description, category) VALUES
    ('customer:read', 'View Customers', 'View customer accounts and contacts', 'CRM'),
    ('customer:create', 'Create Customers', 'Add new customer accounts and contacts', 'CRM'),
    ('customer:update', 'Update Customers', 'Modify customer details and addresses', 'CRM'),
    ('customer:delete', 'Delete Customers', 'Archive or soft delete customer accounts', 'CRM'),
    ('lead:read', 'View Leads', 'View sales leads, inquiries, and follow-ups', 'CRM'),
    ('lead:create', 'Create Leads', 'Create new sales leads and assign initial owners', 'CRM'),
    ('lead:update', 'Update Leads', 'Update lead status, stages, details, and follow-ups', 'CRM'),
    ('lead:assign', 'Assign Leads', 'Reassign leads to other sales representatives', 'CRM'),
    ('lead:delete', 'Delete Leads', 'Archive or delete lead records', 'CRM'),
    ('activity:read', 'View Activity Timeline', 'View CRM activity audit timeline', 'CRM')
ON CONFLICT (code) DO NOTHING;

-- 7. Map CRM Permissions to System Roles
-- ORG_ADMIN & MANAGING_DIRECTOR get all CRM permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR') 
  AND r.is_system = true 
  AND p.category = 'CRM'
ON CONFLICT DO NOTHING;

-- SALES_MANAGER gets all CRM permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_MANAGER' 
  AND r.is_system = true 
  AND p.category = 'CRM'
ON CONFLICT DO NOTHING;

-- SALES_ENGINEER gets customer read/create/update, lead read/create/update/assign, activity read
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_ENGINEER' 
  AND r.is_system = true 
  AND p.code IN ('customer:read', 'customer:create', 'customer:update', 'lead:read', 'lead:create', 'lead:update', 'lead:assign', 'activity:read')
ON CONFLICT DO NOTHING;

-- ESTIMATION_ENGINEER, PROJECT_MANAGER, FINANCE_CONTROLLER, READ_ONLY_AUDITOR get read permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ESTIMATION_ENGINEER', 'PROJECT_MANAGER', 'FINANCE_CONTROLLER', 'READ_ONLY_AUDITOR') 
  AND r.is_system = true 
  AND p.code IN ('customer:read', 'lead:read', 'activity:read')
ON CONFLICT DO NOTHING;
