-- Migration: 008_create_quotation_schema
-- Down Migration: Quotation Aggregates, Versioning, BOM Line Items, Activities, RLS, and Immutability Triggers

-- 1. Remove Quotation Permissions & Role Mappings
DELETE FROM role_permissions WHERE permission_id IN (
    SELECT id FROM permissions WHERE category = 'QUOTATION'
);
DELETE FROM permissions WHERE category = 'QUOTATION';

-- 2. Drop Immutability Trigger & Function
DROP TRIGGER IF EXISTS trg_enforce_quotation_version_immutability ON quotation_versions;
DROP FUNCTION IF EXISTS enforce_quotation_version_immutability();

-- 3. Drop Quotation Activities
DROP POLICY IF EXISTS quotation_activities_tenant_isolation ON quotation_activities;
DROP POLICY IF EXISTS quotation_activities_base_permissive ON quotation_activities;
DROP TABLE IF EXISTS quotation_activities CASCADE;

-- 4. Drop Quotation Line Items
DROP POLICY IF EXISTS quotation_line_items_tenant_isolation ON quotation_line_items;
DROP POLICY IF EXISTS quotation_line_items_base_permissive ON quotation_line_items;
DROP TABLE IF EXISTS quotation_line_items CASCADE;

-- 5. Drop Active Version Constraint and Quotation Versions
ALTER TABLE quotations DROP CONSTRAINT IF EXISTS fk_quotations_active_version;
DROP POLICY IF EXISTS quotation_versions_tenant_isolation ON quotation_versions;
DROP POLICY IF EXISTS quotation_versions_base_permissive ON quotation_versions;
DROP TABLE IF EXISTS quotation_versions CASCADE;

-- 6. Drop Quotations
DROP POLICY IF EXISTS quotations_tenant_isolation ON quotations;
DROP POLICY IF EXISTS quotations_base_permissive ON quotations;
DROP TABLE IF EXISTS quotations CASCADE;

-- 7. Drop Composite Unique Constraints on Referenced Tables
ALTER TABLE supplier_quotation_items DROP CONSTRAINT IF EXISTS uq_supplier_quotation_items_org_id;
ALTER TABLE enquiries DROP CONSTRAINT IF EXISTS uq_enquiries_org_id;
ALTER TABLE leads DROP CONSTRAINT IF EXISTS uq_leads_org_id;
ALTER TABLE customer_contacts DROP CONSTRAINT IF EXISTS uq_customer_contacts_org_id;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS uq_customers_org_id;
