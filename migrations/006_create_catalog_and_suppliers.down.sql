-- Migration: 006_create_catalog_and_suppliers
-- Down Migration: Revert catalogue and supplier schema, RLS policies, and permissions

DELETE FROM role_permissions
WHERE permission_id IN (
    SELECT id FROM permissions WHERE category IN ('CATALOG', 'SUPPLIER')
);

DELETE FROM permissions WHERE category IN ('CATALOG', 'SUPPLIER');

DROP TABLE IF EXISTS supplier_activities CASCADE;
DROP TABLE IF EXISTS supplier_quotation_items CASCADE;
DROP TABLE IF EXISTS supplier_quotations CASCADE;
DROP TABLE IF EXISTS supplier_product_mappings CASCADE;
DROP TABLE IF EXISTS supplier_contacts CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;

DROP TABLE IF EXISTS catalog_activities CASCADE;
DROP TABLE IF EXISTS catalog_service_rate_history CASCADE;
DROP TABLE IF EXISTS catalog_services CASCADE;
DROP TABLE IF EXISTS catalog_product_price_history CASCADE;
DROP TABLE IF EXISTS catalog_products CASCADE;
DROP TABLE IF EXISTS catalog_categories CASCADE;
