-- Migration: 002_harden_tenancy_and_role_policies
-- Up Migration: Harden RLS policies against cross-tenant role injection and cross-tenant role assignment

-- 1. Prevent global system role injection by tenant sessions
DROP POLICY IF EXISTS roles_insert_policy ON roles;
CREATE POLICY roles_insert_policy ON roles 
    FOR INSERT 
    WITH CHECK (
        (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid AND is_system = false)
        OR (organization_id IS NULL AND is_system = true AND NULLIF(current_setting('app.is_system_admin', true), '') = 'true')
    );

DROP POLICY IF EXISTS roles_update_policy ON roles;
CREATE POLICY roles_update_policy ON roles 
    FOR UPDATE 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid AND is_system = false);

-- 2. Harden membership_roles to prevent cross-tenant membership and cross-tenant role assignment
DROP POLICY IF EXISTS membership_roles_tenant_isolation ON membership_roles;
CREATE POLICY membership_roles_tenant_isolation ON membership_roles 
    FOR ALL 
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (
        organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
        AND EXISTS (
            SELECT 1 FROM organization_memberships m 
            WHERE m.id = membership_id AND m.organization_id = organization_id
        )
        AND EXISTS (
            SELECT 1 FROM roles r 
            WHERE r.id = role_id AND (r.organization_id IS NULL OR r.organization_id = organization_id)
        )
    );
