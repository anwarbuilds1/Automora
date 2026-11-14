-- Migration: 006_create_catalog_and_suppliers
-- Up Migration: Catalogue and Supplier Master Data, Row-Level Security, and Permissions

-- 1. Catalog Categories Table
CREATE TABLE IF NOT EXISTS catalog_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    parent_category_id UUID REFERENCES catalog_categories(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_catalog_categories_org_code UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_catalog_categories_org_id ON catalog_categories(organization_id);

ALTER TABLE catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_categories FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_categories_tenant_isolation ON catalog_categories
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. Catalog Products Table
CREATE TABLE IF NOT EXISTS catalog_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    category_id UUID REFERENCES catalog_categories(id) ON DELETE SET NULL,
    sku VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'GENERAL',
    manufacturer VARCHAR(150) NOT NULL,
    model_series VARCHAR(150),
    part_number VARCHAR(150) NOT NULL,
    technical_description TEXT,
    unit_of_measure VARCHAR(20) NOT NULL DEFAULT 'EA',
    standard_list_price NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_catalog_products_org_sku UNIQUE (organization_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_catalog_products_org_id ON catalog_products(organization_id);
CREATE INDEX IF NOT EXISTS idx_catalog_products_manufacturer ON catalog_products(organization_id, manufacturer);
CREATE INDEX IF NOT EXISTS idx_catalog_products_part_number ON catalog_products(organization_id, part_number);
CREATE INDEX IF NOT EXISTS idx_catalog_products_category ON catalog_products(organization_id, category);

ALTER TABLE catalog_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_products FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_products_tenant_isolation ON catalog_products
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Catalog Product Price History Table
CREATE TABLE IF NOT EXISTS catalog_product_price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES catalog_products(id) ON DELETE CASCADE,
    previous_price NUMERIC(15, 4) NOT NULL,
    new_price NUMERIC(15, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    change_reason TEXT,
    changed_by UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    effective_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_price_hist_org_prod ON catalog_product_price_history(organization_id, product_id);

ALTER TABLE catalog_product_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_product_price_history FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_product_price_hist_tenant_isolation ON catalog_product_price_history
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 4. Catalog Services Table
CREATE TABLE IF NOT EXISTS catalog_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    service_code VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    service_type VARCHAR(50) NOT NULL,
    description TEXT,
    unit_of_measure VARCHAR(20) NOT NULL DEFAULT 'HOUR',
    standard_hourly_rate NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_catalog_services_org_code UNIQUE (organization_id, service_code)
);

CREATE INDEX IF NOT EXISTS idx_catalog_services_org_id ON catalog_services(organization_id);
CREATE INDEX IF NOT EXISTS idx_catalog_services_service_type ON catalog_services(organization_id, service_type);

ALTER TABLE catalog_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_services FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_services_tenant_isolation ON catalog_services
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 5. Catalog Service Rate History Table
CREATE TABLE IF NOT EXISTS catalog_service_rate_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    service_id UUID NOT NULL REFERENCES catalog_services(id) ON DELETE CASCADE,
    previous_rate NUMERIC(15, 4) NOT NULL,
    new_rate NUMERIC(15, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    change_reason TEXT,
    changed_by UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    effective_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_service_rate_hist_org_serv ON catalog_service_rate_history(organization_id, service_id);

ALTER TABLE catalog_service_rate_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_service_rate_history FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_service_rate_hist_tenant_isolation ON catalog_service_rate_history
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 6. Catalog Activities Table
CREATE TABLE IF NOT EXISTS catalog_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    activity_type VARCHAR(50) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_catalog_activities_org_entity ON catalog_activities(organization_id, entity_type, entity_id);

ALTER TABLE catalog_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_activities FORCE ROW LEVEL SECURITY;

CREATE POLICY catalog_activities_tenant_isolation ON catalog_activities
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 7. Suppliers Table
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(100) NOT NULL,
    supplier_type VARCHAR(50) NOT NULL DEFAULT 'AUTHORIZED_DISTRIBUTOR',
    tax_id VARCHAR(100),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    payment_terms VARCHAR(100) NOT NULL DEFAULT 'NET_30',
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    rating NUMERIC(3, 2),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_suppliers_org_code UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_suppliers_org_id ON suppliers(organization_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_status ON suppliers(organization_id, status);

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers FORCE ROW LEVEL SECURITY;

CREATE POLICY suppliers_tenant_isolation ON suppliers
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 8. Supplier Contacts Table
CREATE TABLE IF NOT EXISTS supplier_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    designation VARCHAR(100),
    department VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    is_primary BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_supplier_contacts_org_supplier ON supplier_contacts(organization_id, supplier_id);

ALTER TABLE supplier_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_contacts FORCE ROW LEVEL SECURITY;

CREATE POLICY supplier_contacts_tenant_isolation ON supplier_contacts
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 9. Supplier Product Mappings Table
CREATE TABLE IF NOT EXISTS supplier_product_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    catalog_product_id UUID NOT NULL REFERENCES catalog_products(id) ON DELETE CASCADE,
    supplier_part_number VARCHAR(150),
    standard_discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    standard_lead_time_days INT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_supplier_product_org UNIQUE (organization_id, supplier_id, catalog_product_id)
);

CREATE INDEX IF NOT EXISTS idx_supplier_prod_map_org_supp ON supplier_product_mappings(organization_id, supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_prod_map_org_prod ON supplier_product_mappings(organization_id, catalog_product_id);

ALTER TABLE supplier_product_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_product_mappings FORCE ROW LEVEL SECURITY;

CREATE POLICY supplier_product_mappings_tenant_isolation ON supplier_product_mappings
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 10. Supplier Quotations Table (Special Price Agreements & Buyouts)
CREATE TABLE IF NOT EXISTS supplier_quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    quotation_reference_number VARCHAR(150) NOT NULL,
    revision_number INT NOT NULL DEFAULT 0,
    previous_quotation_id UUID REFERENCES supplier_quotations(id) ON DELETE SET NULL,
    enquiry_reference VARCHAR(150),
    valid_until DATE NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    payment_terms VARCHAR(100),
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    storage_reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_supplier_quotation_ref UNIQUE (organization_id, supplier_id, quotation_reference_number, revision_number)
);

CREATE INDEX IF NOT EXISTS idx_supplier_quotes_org_id ON supplier_quotations(organization_id);
CREATE INDEX IF NOT EXISTS idx_supplier_quotes_supplier ON supplier_quotations(organization_id, supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_quotes_valid_until ON supplier_quotations(organization_id, valid_until);
CREATE INDEX IF NOT EXISTS idx_supplier_quotes_status ON supplier_quotations(organization_id, status);

ALTER TABLE supplier_quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_quotations FORCE ROW LEVEL SECURITY;

CREATE POLICY supplier_quotations_tenant_isolation ON supplier_quotations
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 11. Supplier Quotation Items Table
CREATE TABLE IF NOT EXISTS supplier_quotation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    supplier_quotation_id UUID NOT NULL REFERENCES supplier_quotations(id) ON DELETE CASCADE,
    catalog_product_id UUID REFERENCES catalog_products(id) ON DELETE SET NULL,
    part_number VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    quantity NUMERIC(12, 3) NOT NULL DEFAULT 1.000,
    unit_cost NUMERIC(15, 4) NOT NULL,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    net_unit_cost NUMERIC(15, 4) NOT NULL,
    lead_time_days INT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supplier_quote_items_org_quote ON supplier_quotation_items(organization_id, supplier_quotation_id);

ALTER TABLE supplier_quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_quotation_items FORCE ROW LEVEL SECURITY;

CREATE POLICY supplier_quotation_items_tenant_isolation ON supplier_quotation_items
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 12. Supplier Activities Table
CREATE TABLE IF NOT EXISTS supplier_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    activity_type VARCHAR(50) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supplier_activities_org_entity ON supplier_activities(organization_id, entity_type, entity_id);

ALTER TABLE supplier_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_activities FORCE ROW LEVEL SECURITY;

CREATE POLICY supplier_activities_tenant_isolation ON supplier_activities
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 13. Seed Catalog and Supplier Permissions
INSERT INTO permissions (code, name, description, category) VALUES
    ('catalog:read', 'View Catalogue', 'View products, services, categories, and list prices', 'CATALOG'),
    ('catalog:create', 'Create Catalogue Items', 'Create new products, services, and categories', 'CATALOG'),
    ('catalog:update', 'Update Catalogue Items', 'Modify existing catalogue items and prices', 'CATALOG'),
    ('catalog:delete', 'Archive Catalogue Items', 'Archive or delete products and services', 'CATALOG'),
    ('supplier:read', 'View Suppliers', 'View supplier records, contacts, and quotation buyouts', 'SUPPLIER'),
    ('supplier:create', 'Create Suppliers', 'Create new suppliers, contacts, and SPA quotations', 'SUPPLIER'),
    ('supplier:update', 'Update Suppliers', 'Modify supplier details and mappings', 'SUPPLIER'),
    ('supplier:delete', 'Archive Suppliers', 'Archive or delete suppliers and contacts', 'SUPPLIER'),
    ('supplier:quote', 'Manage Supplier Quotes', 'Create and revise supplier buyout quotations', 'SUPPLIER')
ON CONFLICT (code) DO NOTHING;

-- 14. Map Permissions to System Roles
-- ORG_ADMIN & MANAGING_DIRECTOR get all catalog & supplier permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR')
  AND r.is_system = true
  AND p.category IN ('CATALOG', 'SUPPLIER')
ON CONFLICT DO NOTHING;

-- ESTIMATION_ENGINEER gets all catalog & supplier permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ESTIMATION_ENGINEER'
  AND r.is_system = true
  AND p.category IN ('CATALOG', 'SUPPLIER')
ON CONFLICT DO NOTHING;

-- SALES_MANAGER gets all catalog & supplier permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_MANAGER'
  AND r.is_system = true
  AND p.category IN ('CATALOG', 'SUPPLIER')
ON CONFLICT DO NOTHING;

-- SALES_ENGINEER, PROJECT_MANAGER, FINANCE_CONTROLLER, READ_ONLY_AUDITOR get read permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('SALES_ENGINEER', 'PROJECT_MANAGER', 'FINANCE_CONTROLLER', 'READ_ONLY_AUDITOR')
  AND r.is_system = true
  AND p.code IN ('catalog:read', 'supplier:read')
ON CONFLICT DO NOTHING;
