-- Migration: 007_remediate_catalog_and_suppliers
-- Up Migration: Fix Cross-Tenant Referential Integrity, Compose RESTRICTIVE RLS Policies,
-- Soft-Delete Partial Unique Indexes, Numeric Bounds, and Seed catalog:manage_prices

-- ============================================================================
-- 1. COMPOSITE UNIQUE CONSTRAINTS FOR REFERENCED TABLES (CRIT-01)
-- ============================================================================
ALTER TABLE catalog_categories ADD CONSTRAINT uq_catalog_categories_org_id UNIQUE (organization_id, id);
ALTER TABLE catalog_products ADD CONSTRAINT uq_catalog_products_org_id UNIQUE (organization_id, id);
ALTER TABLE catalog_services ADD CONSTRAINT uq_catalog_services_org_id UNIQUE (organization_id, id);
ALTER TABLE suppliers ADD CONSTRAINT uq_suppliers_org_id UNIQUE (organization_id, id);
ALTER TABLE supplier_quotations ADD CONSTRAINT uq_supplier_quotations_org_id UNIQUE (organization_id, id);

-- ============================================================================
-- 2. COMPOSITE FOREIGN KEYS (CRIT-01)
-- ============================================================================

-- catalog_categories: parent_category_id
ALTER TABLE catalog_categories DROP CONSTRAINT IF EXISTS catalog_categories_parent_category_id_fkey;
ALTER TABLE catalog_categories ADD CONSTRAINT catalog_categories_org_parent_fkey
    FOREIGN KEY (organization_id, parent_category_id)
    REFERENCES catalog_categories (organization_id, id) ON DELETE SET NULL;

-- catalog_products: category_id
ALTER TABLE catalog_products DROP CONSTRAINT IF EXISTS catalog_products_category_id_fkey;
ALTER TABLE catalog_products ADD CONSTRAINT catalog_products_org_category_fkey
    FOREIGN KEY (organization_id, category_id)
    REFERENCES catalog_categories (organization_id, id) ON DELETE SET NULL;

-- catalog_product_price_history: product_id
ALTER TABLE catalog_product_price_history DROP CONSTRAINT IF EXISTS catalog_product_price_history_product_id_fkey;
ALTER TABLE catalog_product_price_history ADD CONSTRAINT catalog_product_price_hist_org_prod_fkey
    FOREIGN KEY (organization_id, product_id)
    REFERENCES catalog_products (organization_id, id) ON DELETE CASCADE;

-- catalog_service_rate_history: service_id
ALTER TABLE catalog_service_rate_history DROP CONSTRAINT IF EXISTS catalog_service_rate_history_service_id_fkey;
ALTER TABLE catalog_service_rate_history ADD CONSTRAINT catalog_service_rate_hist_org_serv_fkey
    FOREIGN KEY (organization_id, service_id)
    REFERENCES catalog_services (organization_id, id) ON DELETE CASCADE;

-- supplier_contacts: supplier_id
ALTER TABLE supplier_contacts DROP CONSTRAINT IF EXISTS supplier_contacts_supplier_id_fkey;
ALTER TABLE supplier_contacts ADD CONSTRAINT supplier_contacts_org_supplier_fkey
    FOREIGN KEY (organization_id, supplier_id)
    REFERENCES suppliers (organization_id, id) ON DELETE CASCADE;

-- supplier_product_mappings: supplier_id & catalog_product_id
ALTER TABLE supplier_product_mappings DROP CONSTRAINT IF EXISTS supplier_product_mappings_supplier_id_fkey;
ALTER TABLE supplier_product_mappings ADD CONSTRAINT supplier_prod_map_org_supplier_fkey
    FOREIGN KEY (organization_id, supplier_id)
    REFERENCES suppliers (organization_id, id) ON DELETE CASCADE;

ALTER TABLE supplier_product_mappings DROP CONSTRAINT IF EXISTS supplier_product_mappings_catalog_product_id_fkey;
ALTER TABLE supplier_product_mappings ADD CONSTRAINT supplier_prod_map_org_prod_fkey
    FOREIGN KEY (organization_id, catalog_product_id)
    REFERENCES catalog_products (organization_id, id) ON DELETE CASCADE;

-- supplier_quotations: supplier_id & previous_quotation_id
ALTER TABLE supplier_quotations DROP CONSTRAINT IF EXISTS supplier_quotations_supplier_id_fkey;
ALTER TABLE supplier_quotations ADD CONSTRAINT supplier_quotations_org_supplier_fkey
    FOREIGN KEY (organization_id, supplier_id)
    REFERENCES suppliers (organization_id, id) ON DELETE RESTRICT;

ALTER TABLE supplier_quotations DROP CONSTRAINT IF EXISTS supplier_quotations_previous_quotation_id_fkey;
ALTER TABLE supplier_quotations ADD CONSTRAINT supplier_quotations_org_prev_quote_fkey
    FOREIGN KEY (organization_id, previous_quotation_id)
    REFERENCES supplier_quotations (organization_id, id) ON DELETE SET NULL;

-- supplier_quotation_items: supplier_quotation_id & catalog_product_id
ALTER TABLE supplier_quotation_items DROP CONSTRAINT IF EXISTS supplier_quotation_items_supplier_quotation_id_fkey;
ALTER TABLE supplier_quotation_items ADD CONSTRAINT supplier_quote_items_org_quote_fkey
    FOREIGN KEY (organization_id, supplier_quotation_id)
    REFERENCES supplier_quotations (organization_id, id) ON DELETE CASCADE;

ALTER TABLE supplier_quotation_items DROP CONSTRAINT IF EXISTS supplier_quotation_items_catalog_product_id_fkey;
ALTER TABLE supplier_quotation_items ADD CONSTRAINT supplier_quote_items_org_prod_fkey
    FOREIGN KEY (organization_id, catalog_product_id)
    REFERENCES catalog_products (organization_id, id) ON DELETE SET NULL;

-- ============================================================================
-- 3. SOFT-DELETE PARTIAL UNIQUE INDEXES (HIGH-02)
-- ============================================================================
ALTER TABLE catalog_products DROP CONSTRAINT IF EXISTS uq_catalog_products_org_sku;
CREATE UNIQUE INDEX IF NOT EXISTS uq_catalog_products_org_sku ON catalog_products (organization_id, sku) WHERE deleted_at IS NULL;

ALTER TABLE catalog_services DROP CONSTRAINT IF EXISTS uq_catalog_services_org_code;
CREATE UNIQUE INDEX IF NOT EXISTS uq_catalog_services_org_code ON catalog_services (organization_id, service_code) WHERE deleted_at IS NULL;

ALTER TABLE suppliers DROP CONSTRAINT IF EXISTS uq_suppliers_org_code;
CREATE UNIQUE INDEX IF NOT EXISTS uq_suppliers_org_code ON suppliers (organization_id, code) WHERE deleted_at IS NULL;

-- ============================================================================
-- 4. NUMERIC INTEGRITY CHECK CONSTRAINTS (HIGH-01)
-- ============================================================================
ALTER TABLE supplier_quotation_items
    ADD CONSTRAINT chk_supplier_quote_items_discount CHECK (discount_percent >= 0 AND discount_percent <= 100),
    ADD CONSTRAINT chk_supplier_quote_items_quantity CHECK (quantity > 0),
    ADD CONSTRAINT chk_supplier_quote_items_unit_cost CHECK (unit_cost >= 0),
    ADD CONSTRAINT chk_supplier_quote_items_net_cost CHECK (net_unit_cost >= 0);

ALTER TABLE supplier_product_mappings
    ADD CONSTRAINT chk_supplier_prod_map_discount CHECK (standard_discount_percent >= 0 AND standard_discount_percent <= 100);

-- ============================================================================
-- 5. RECONSTITUTE RLS POLICIES AS RESTRICTIVE (CRIT-02)
-- ============================================================================

-- Macro-style recreation for all 12 tables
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
        
        -- Base permissive policy to satisfy PostgreSQL permissive requirement
        EXECUTE format('CREATE POLICY %I_base_permissive ON %I AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);', tbl, tbl);
        
        -- Restrictive tenant isolation policy (always ANDed, impossible to bypass with other permissive policies)
        EXECUTE format('CREATE POLICY %I_tenant_isolation ON %I AS RESTRICTIVE FOR ALL USING (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid) WITH CHECK (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid);', tbl, tbl);
    END LOOP;
END $$;

-- ============================================================================
-- 6. SEED MISSING PERMISSION catalog:manage_prices (MED-01)
-- ============================================================================
INSERT INTO permissions (code, name, description, category) VALUES
    ('catalog:manage_prices', 'Manage Catalogue Prices', 'Adjust product list prices and service hourly rates', 'CATALOG')
ON CONFLICT (code) DO NOTHING;

-- Map catalog:manage_prices to ORG_ADMIN, MANAGING_DIRECTOR, and FINANCE_CONTROLLER
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR', 'FINANCE_CONTROLLER')
  AND r.is_system = true
  AND p.code = 'catalog:manage_prices'
ON CONFLICT DO NOTHING;
