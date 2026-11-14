-- Migration: 005_create_enquiry_schema
-- Down Migration: Revert technical enquiry management schema, RLS policies, and permissions

DELETE FROM role_permissions
WHERE permission_id IN (
    SELECT id FROM permissions WHERE category = 'ENQUIRY'
);

DELETE FROM permissions WHERE category = 'ENQUIRY';

DROP TABLE IF EXISTS enquiry_activities CASCADE;
DROP TABLE IF EXISTS enquiry_documents CASCADE;
DROP TABLE IF EXISTS enquiry_clarifications CASCADE;
DROP TABLE IF EXISTS enquiry_technical_reviews CASCADE;
DROP TABLE IF EXISTS enquiry_requirements CASCADE;
DROP TABLE IF EXISTS enquiries CASCADE;
