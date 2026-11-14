-- Migration: 001_create_tenancy_and_auth_schema
-- Up Migration

-- 1. Organizations (Tenants)
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations(status);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;

CREATE POLICY org_insert_policy ON organizations 
    FOR INSERT WITH CHECK (true);

CREATE POLICY org_select_policy ON organizations 
    FOR SELECT 
    USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY org_update_policy ON organizations 
    FOR UPDATE 
    USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY org_delete_policy ON organizations 
    FOR DELETE 
    USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. Users (Global Identities)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);

-- 3. Organization Memberships (User-to-Tenant Binding)
CREATE TABLE IF NOT EXISTS organization_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_membership_org_user UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_org_id ON organization_memberships(organization_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON organization_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_status ON organization_memberships(status);

ALTER TABLE organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_memberships FORCE ROW LEVEL SECURITY;

CREATE POLICY memberships_tenant_isolation ON organization_memberships 
    FOR ALL 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 4. Permissions (Standard Platform-Wide Capabilities)
CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Roles (Global System Roles & Tenant-Scoped Custom Roles)
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    code VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_roles_code_org 
    ON roles (code, COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'));

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;

CREATE POLICY roles_select_policy ON roles 
    FOR SELECT 
    USING (organization_id IS NULL OR organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY roles_insert_policy ON roles 
    FOR INSERT 
    WITH CHECK (organization_id IS NULL OR organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY roles_update_policy ON roles 
    FOR UPDATE 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY roles_delete_policy ON roles 
    FOR DELETE 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 6. Role Permissions (Mapping Permissions to Roles)
CREATE TABLE IF NOT EXISTS role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_role_permission UNIQUE (role_id, permission_id)
);

-- 7. Membership Roles (Role Assignments per Membership in an Organization)
CREATE TABLE IF NOT EXISTS membership_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_membership_role UNIQUE (membership_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_membership_roles_org ON membership_roles(organization_id);
CREATE INDEX IF NOT EXISTS idx_membership_roles_membership ON membership_roles(membership_id);

ALTER TABLE membership_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership_roles FORCE ROW LEVEL SECURITY;

CREATE POLICY membership_roles_tenant_isolation ON membership_roles 
    FOR ALL 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Seed Baseline Standard Permissions
INSERT INTO permissions (code, name, description, category) VALUES
    ('org:read', 'View Organization', 'View organization profile and settings', 'ORGANIZATION'),
    ('org:update', 'Update Organization', 'Modify organization configuration', 'ORGANIZATION'),
    ('member:read', 'View Members', 'List and view member profiles', 'MEMBERSHIP'),
    ('member:invite', 'Invite Members', 'Invite new employees to organization', 'MEMBERSHIP'),
    ('member:remove', 'Remove Members', 'Suspend or remove member access', 'MEMBERSHIP'),
    ('role:manage', 'Manage Roles', 'Assign and configure roles', 'MEMBERSHIP'),
    ('audit:read', 'View Audit Logs', 'Inspect commercial audit trails', 'AUDIT')
ON CONFLICT (code) DO NOTHING;

-- Seed Global System Roles
INSERT INTO roles (organization_id, code, name, description, is_system) VALUES
    (NULL, 'ORG_ADMIN', 'Organization Administrator', 'Full administrative authority within the tenant', true),
    (NULL, 'MANAGING_DIRECTOR', 'Managing Director', 'Full executive and commercial approval authority', true),
    (NULL, 'SALES_MANAGER', 'Sales Manager', 'Manages sales team and Level 1 approvals', true),
    (NULL, 'SALES_ENGINEER', 'Sales Engineer', 'Creates leads and prepares customer quotations', true),
    (NULL, 'ESTIMATION_ENGINEER', 'Estimation Engineer', 'Builds BOM and sizes technical engineering', true),
    (NULL, 'PROJECT_MANAGER', 'Project Manager', 'Executes confirmed sales orders and projects', true),
    (NULL, 'FINANCE_CONTROLLER', 'Finance Controller', 'Verifies credit terms and commercial payment rules', true),
    (NULL, 'READ_ONLY_AUDITOR', 'Read-Only Auditor', 'Audits commercial records without edit permissions', true)
ON CONFLICT DO NOTHING;

-- Map Baseline Permissions to ORG_ADMIN
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ORG_ADMIN' AND r.is_system = true
ON CONFLICT DO NOTHING;
