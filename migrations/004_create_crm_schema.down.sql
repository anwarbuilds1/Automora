-- Migration: 004_create_crm_schema
-- Down Migration: Revert CRM schema, RLS policies, and remove CRM permissions

DELETE FROM role_permissions
WHERE permission_id IN (
    SELECT id FROM permissions WHERE category = 'CRM'
);

DELETE FROM permissions WHERE category = 'CRM';

DROP TABLE IF EXISTS crm_activities CASCADE;
DROP TABLE IF EXISTS lead_follow_ups CASCADE;
DROP TABLE IF EXISTS leads CASCADE;
DROP TABLE IF EXISTS customer_contacts CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
