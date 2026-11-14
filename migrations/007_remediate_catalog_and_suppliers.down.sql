-- Migration: 007_remediate_catalog_and_suppliers
-- Down Migration: Revert Composite Foreign Keys, Revert RLS Policies, Restore Non-Partial Constraints

-- 1. Remove catalog:manage_prices permission
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'catalog:manage_prices');
DELETE FROM permissions WHERE code = 'catalog:manage_prices';

-- 2. Revert RLS Policies to 006 State (PERMISSIVE only)
DO $$
DECLARE
    tbl text;
    tables text[] := ARRAY[
        'catalog_categories',
        'catalog_products',
        'catalog_product_price_history',
        'catalog_services',
        'catalog_service_rate_history',
        'catalog_activities',
        'suppliers',
        'supplier_contacts',
        'supplier_product_mappings',
        'supplier_quotations',
        'supplier_quotation_items',
        'supplier_activities'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_isolation ON %I;', tbl, tbl);
        EXECUTE format('DROP POLICY IF EXISTS %I_base_permissive ON %I;', tbl, tbl);
        EXECUTE format('CREATE POLICY %I_tenant_isolation ON %I FOR ALL USING (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid) WITH CHECK (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid);', tbl, tbl);
    END LOOP;
END $$;

-- 3. Drop Check Constraints
ALTER TABLE supplier_quotation_items
    DROP CONSTRAINT IF EXISTS chk_supplier_quote_items_discount,
    DROP CONSTRAINT IF EXISTS chk_supplier_quote_items_quantity,
    DROP CONSTRAINT IF EXISTS chk_supplier_quote_items_unit_cost,
    DROP CONSTRAINT IF EXISTS chk_supplier_quote_items_net_cost;

ALTER TABLE supplier_product_mappings
    DROP CONSTRAINT IF EXISTS chk_supplier_prod_map_discount;

-- 4. Revert Partial Indexes back to Table-Level Unique Constraints
DROP INDEX IF EXISTS uq_catalog_products_org_sku;
ALTER TABLE catalog_products ADD CONSTRAINT uq_catalog_products_org_sku UNIQUE (organization_id, sku);

DROP INDEX IF EXISTS uq_catalog_services_org_code;
ALTER TABLE catalog_services ADD CONSTRAINT uq_catalog_services_org_code UNIQUE (organization_id, service_code);

DROP INDEX IF EXISTS uq_suppliers_org_code;
ALTER TABLE suppliers ADD CONSTRAINT uq_suppliers_org_code UNIQUE (organization_id, code);

-- 5. Revert Composite Foreign Keys back to Single-Column Foreign Keys
-- supplier_quotation_items
ALTER TABLE supplier_quotation_items DROP CONSTRAINT IF EXISTS supplier_quote_items_org_quote_fkey;
ALTER TABLE supplier_quotation_items DROP CONSTRAINT IF EXISTS supplier_quote_items_org_prod_fkey;
ALTER TABLE supplier_quotation_items ADD CONSTRAINT supplier_quotation_items_supplier_quotation_id_fkey
    FOREIGN KEY (supplier_quotation_id) REFERENCES supplier_quotations(id) ON DELETE CASCADE;
ALTER TABLE supplier_quotation_items ADD CONSTRAINT supplier_quotation_items_catalog_product_id_fkey
    FOREIGN KEY (catalog_product_id) REFERENCES catalog_products(id) ON DELETE SET NULL;

-- supplier_quotations
ALTER TABLE supplier_quotations DROP CONSTRAINT IF EXISTS supplier_quotations_org_supplier_fkey;
ALTER TABLE supplier_quotations DROP CONSTRAINT IF EXISTS supplier_quotations_org_prev_quote_fkey;
ALTER TABLE supplier_quotations ADD CONSTRAINT supplier_quotations_supplier_id_fkey
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT;
ALTER TABLE supplier_quotations ADD CONSTRAINT supplier_quotations_previous_quotation_id_fkey
    FOREIGN KEY (previous_quotation_id) REFERENCES supplier_quotations(id) ON DELETE SET NULL;

-- supplier_product_mappings
ALTER TABLE supplier_product_mappings DROP CONSTRAINT IF EXISTS supplier_prod_map_org_supplier_fkey;
ALTER TABLE supplier_product_mappings DROP CONSTRAINT IF EXISTS supplier_prod_map_org_prod_fkey;
ALTER TABLE supplier_product_mappings ADD CONSTRAINT supplier_product_mappings_supplier_id_fkey
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE;
ALTER TABLE supplier_product_mappings ADD CONSTRAINT supplier_product_mappings_catalog_product_id_fkey
    FOREIGN KEY (catalog_product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;

-- supplier_contacts
ALTER TABLE supplier_contacts DROP CONSTRAINT IF EXISTS supplier_contacts_org_supplier_fkey;
ALTER TABLE supplier_contacts ADD CONSTRAINT supplier_contacts_supplier_id_fkey
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE;

-- catalog_service_rate_history
ALTER TABLE catalog_service_rate_history DROP CONSTRAINT IF EXISTS catalog_service_rate_hist_org_serv_fkey;
ALTER TABLE catalog_service_rate_history ADD CONSTRAINT catalog_service_rate_history_service_id_fkey
    FOREIGN KEY (service_id) REFERENCES catalog_services(id) ON DELETE CASCADE;

-- catalog_product_price_history
ALTER TABLE catalog_product_price_history DROP CONSTRAINT IF EXISTS catalog_product_price_hist_org_prod_fkey;
ALTER TABLE catalog_product_price_history ADD CONSTRAINT catalog_product_price_history_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;

-- catalog_products
ALTER TABLE catalog_products DROP CONSTRAINT IF EXISTS catalog_products_org_category_fkey;
ALTER TABLE catalog_products ADD CONSTRAINT catalog_products_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES catalog_categories(id) ON DELETE SET NULL;

-- catalog_categories
ALTER TABLE catalog_categories DROP CONSTRAINT IF EXISTS catalog_categories_org_parent_fkey;
ALTER TABLE catalog_categories ADD CONSTRAINT catalog_categories_parent_category_id_fkey
    FOREIGN KEY (parent_category_id) REFERENCES catalog_categories(id) ON DELETE SET NULL;

-- 6. Drop Composite Unique Constraints on Referenced Tables
ALTER TABLE supplier_quotations DROP CONSTRAINT IF EXISTS uq_supplier_quotations_org_id;
ALTER TABLE suppliers DROP CONSTRAINT IF EXISTS uq_suppliers_org_id;
ALTER TABLE catalog_services DROP CONSTRAINT IF EXISTS uq_catalog_services_org_id;
ALTER TABLE catalog_products DROP CONSTRAINT IF EXISTS uq_catalog_products_org_id;
ALTER TABLE catalog_categories DROP CONSTRAINT IF EXISTS uq_catalog_categories_org_id;
