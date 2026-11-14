-- Migration: 008_create_quotation_schema
-- Up Migration: Quotation Aggregates, Versioning, BOM Line Items, Activities, RLS, and Immutability Triggers

-- ============================================================================
-- 1. COMPOSITE UNIQUE CONSTRAINTS ON REFERENCED TABLES FOR TENANT INTEGRITY
-- ============================================================================
ALTER TABLE customers ADD CONSTRAINT uq_customers_org_id UNIQUE (organization_id, id);
ALTER TABLE customer_contacts ADD CONSTRAINT uq_customer_contacts_org_id UNIQUE (organization_id, id);
ALTER TABLE leads ADD CONSTRAINT uq_leads_org_id UNIQUE (organization_id, id);
ALTER TABLE enquiries ADD CONSTRAINT uq_enquiries_org_id UNIQUE (organization_id, id);
ALTER TABLE supplier_quotation_items ADD CONSTRAINT uq_supplier_quotation_items_org_id UNIQUE (organization_id, id);

-- ============================================================================
-- 2. QUOTATIONS TABLE (AGGREGATE ROOT CONTAINER)
-- ============================================================================
CREATE TABLE IF NOT EXISTS quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_number VARCHAR(100) NOT NULL,
    customer_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    enquiry_id UUID,
    lead_id UUID,
    current_version_id UUID,
    current_version_number INT NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_quotations_org_id UNIQUE (organization_id, id),
    CONSTRAINT fk_quotations_customer FOREIGN KEY (organization_id, customer_id)
        REFERENCES customers(organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_quotations_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES customer_contacts(organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_quotations_enquiry FOREIGN KEY (organization_id, enquiry_id)
        REFERENCES enquiries(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_quotations_lead FOREIGN KEY (organization_id, lead_id)
        REFERENCES leads(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT chk_quotations_status CHECK (
        status IN ('DRAFT', 'UNDER_REVIEW', 'APPROVED', 'SENT', 'REVISED', 'WON', 'LOST', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_quotations_org_number ON quotations(organization_id, quotation_number) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_quotations_org_customer ON quotations(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_quotations_org_enquiry ON quotations(organization_id, enquiry_id);
CREATE INDEX IF NOT EXISTS idx_quotations_org_status ON quotations(organization_id, status);

ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations FORCE ROW LEVEL SECURITY;

CREATE POLICY quotations_base_permissive ON quotations AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY quotations_tenant_isolation ON quotations AS RESTRICTIVE FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ============================================================================
-- 3. QUOTATION VERSIONS TABLE (IMMUTABLE REVISION SNAPSHOTS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS quotation_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    version_number INT NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    exchange_rate NUMERIC(15, 6) NOT NULL DEFAULT 1.000000,
    exchange_rate_buffer_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    change_reason TEXT,
    previous_version_id UUID,
    source_enquiry_review_id UUID,
    pricing_mode VARCHAR(50) NOT NULL DEFAULT 'MARGIN_DRIVEN',
    tax_treatment VARCHAR(50) NOT NULL DEFAULT 'EXCLUSIVE',
    target_gross_margin_percent NUMERIC(5, 2) NOT NULL DEFAULT 25.00,
    target_markup_percent NUMERIC(5, 2) NOT NULL DEFAULT 33.33,
    project_discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    project_discount_amount NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    outbound_freight NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    validity_days INT NOT NULL DEFAULT 30,
    valid_until DATE NOT NULL,
    payment_terms VARCHAR(255),
    delivery_terms VARCHAR(255),
    warranty_terms VARCHAR(255),
    base_subtotal NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    optional_items_subtotal NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    base_taxes NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    optional_items_taxes NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    base_grand_total NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    combined_indicative_total NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    total_cost NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    true_gross_profit NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    true_gross_margin_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    true_markup_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    technical_scope_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    commercial_terms_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    financial_calculation_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    approval_proof_digest VARCHAR(255),
    approval_proof JSONB,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    CONSTRAINT uq_quotation_versions_org_id UNIQUE (organization_id, id),
    CONSTRAINT uq_quotation_version_number UNIQUE (organization_id, quotation_id, version_number),
    CONSTRAINT fk_quotation_versions_parent FOREIGN KEY (organization_id, quotation_id)
        REFERENCES quotations(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quotation_versions_previous FOREIGN KEY (organization_id, previous_version_id)
        REFERENCES quotation_versions(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT chk_quotation_versions_status CHECK (
        status IN ('DRAFT', 'UNDER_REVIEW', 'APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST', 'CANCELLED')
    ),
    CONSTRAINT chk_quotation_versions_pricing_mode CHECK (
        pricing_mode IN ('MARGIN_DRIVEN', 'MARKUP_DRIVEN', 'FIXED_PRICE')
    ),
    CONSTRAINT chk_quotation_versions_tax_treatment CHECK (
        tax_treatment IN ('EXCLUSIVE', 'INCLUSIVE')
    ),
    CONSTRAINT chk_quotation_versions_project_discount CHECK (
        project_discount_percent >= 0 AND project_discount_percent <= 100 AND project_discount_amount >= 0
    ),
    CONSTRAINT chk_quotation_versions_totals CHECK (
        base_subtotal >= 0 AND optional_items_subtotal >= 0 AND
        base_taxes >= 0 AND optional_items_taxes >= 0 AND
        base_grand_total >= 0 AND combined_indicative_total >= 0 AND total_cost >= 0
    )
);

CREATE INDEX IF NOT EXISTS idx_quotation_versions_org_quote ON quotation_versions(organization_id, quotation_id);
CREATE INDEX IF NOT EXISTS idx_quotation_versions_status ON quotation_versions(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_quotation_versions_valid_until ON quotation_versions(organization_id, valid_until);

ALTER TABLE quotation_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_versions FORCE ROW LEVEL SECURITY;

CREATE POLICY quotation_versions_base_permissive ON quotation_versions AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY quotation_versions_tenant_isolation ON quotation_versions AS RESTRICTIVE FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Self-reference from quotations to active version
ALTER TABLE quotations ADD CONSTRAINT fk_quotations_active_version
    FOREIGN KEY (organization_id, current_version_id)
    REFERENCES quotation_versions(organization_id, id) ON DELETE SET NULL;

-- ============================================================================
-- 4. QUOTATION LINE ITEMS TABLE (BOM, SERVICES, BUYOUTS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS quotation_line_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_version_id UUID NOT NULL,
    parent_item_id UUID,
    assembly_pricing_mode VARCHAR(50) NOT NULL DEFAULT 'NONE',
    sort_order INT NOT NULL DEFAULT 0,
    item_group VARCHAR(150) NOT NULL DEFAULT 'GENERAL',
    item_type VARCHAR(50) NOT NULL,
    catalog_product_id UUID,
    catalog_service_id UUID,
    supplier_id UUID,
    supplier_quotation_item_id UUID,
    part_number VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    technical_tag VARCHAR(100),
    quantity NUMERIC(12, 3) NOT NULL DEFAULT 1.000,
    unit_of_measure VARCHAR(20) NOT NULL DEFAULT 'EA',
    unit_cost NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    unit_selling_price NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    markup_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    gross_margin_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    line_discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    discount_eligibility VARCHAR(20) NOT NULL DEFAULT 'ELIGIBLE',
    allocated_project_discount NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    effective_selling_price NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    tax_code VARCHAR(50) NOT NULL DEFAULT 'STANDARD',
    tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    line_tax_amount NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    is_tax_exempt BOOLEAN NOT NULL DEFAULT false,
    tax_exemption_reason TEXT,
    line_total_selling_price NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    line_total_cost NUMERIC(15, 4) NOT NULL DEFAULT 0.0000,
    is_optional BOOLEAN NOT NULL DEFAULT false,
    is_client_selected BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_quotation_line_items_org_id UNIQUE (organization_id, id),
    CONSTRAINT fk_quotation_line_items_version FOREIGN KEY (organization_id, quotation_version_id)
        REFERENCES quotation_versions(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quotation_line_items_parent FOREIGN KEY (organization_id, parent_item_id)
        REFERENCES quotation_line_items(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quotation_line_items_product FOREIGN KEY (organization_id, catalog_product_id)
        REFERENCES catalog_products(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_quotation_line_items_service FOREIGN KEY (organization_id, catalog_service_id)
        REFERENCES catalog_services(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_quotation_line_items_supplier FOREIGN KEY (organization_id, supplier_id)
        REFERENCES suppliers(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_quotation_line_items_quote_item FOREIGN KEY (organization_id, supplier_quotation_item_id)
        REFERENCES supplier_quotation_items(organization_id, id) ON DELETE SET NULL,
    CONSTRAINT chk_quotation_items_assembly_mode CHECK (
        assembly_pricing_mode IN ('NONE', 'ROLLED_UP', 'FIXED_KIT')
    ),
    CONSTRAINT chk_quotation_items_item_type CHECK (
        item_type IN ('PRODUCT', 'SERVICE', 'BUYOUT', 'CUSTOM')
    ),
    CONSTRAINT chk_quotation_items_discount_eligibility CHECK (
        discount_eligibility IN ('ELIGIBLE', 'EXCLUDED')
    ),
    CONSTRAINT chk_quotation_items_quantity CHECK (quantity > 0),
    CONSTRAINT chk_quotation_items_costs CHECK (unit_cost >= 0 AND line_total_cost >= 0),
    CONSTRAINT chk_quotation_items_prices CHECK (unit_selling_price >= 0 AND line_total_selling_price >= 0),
    CONSTRAINT chk_quotation_items_discounts CHECK (
        line_discount_percent >= 0 AND line_discount_percent <= 100 AND allocated_project_discount >= 0
    ),
    CONSTRAINT chk_quotation_items_tax CHECK (tax_rate_percent >= 0 AND line_tax_amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_quotation_items_org_ver ON quotation_line_items(organization_id, quotation_version_id);
CREATE INDEX IF NOT EXISTS idx_quotation_items_parent ON quotation_line_items(organization_id, parent_item_id);
CREATE INDEX IF NOT EXISTS idx_quotation_items_product ON quotation_line_items(organization_id, catalog_product_id);
CREATE INDEX IF NOT EXISTS idx_quotation_items_service ON quotation_line_items(organization_id, catalog_service_id);

ALTER TABLE quotation_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_line_items FORCE ROW LEVEL SECURITY;

CREATE POLICY quotation_line_items_base_permissive ON quotation_line_items AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY quotation_line_items_tenant_isolation ON quotation_line_items AS RESTRICTIVE FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ============================================================================
-- 5. QUOTATION ACTIVITIES TABLE (IMMUTABLE AUDIT TRAIL)
-- ============================================================================
CREATE TABLE IF NOT EXISTS quotation_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    quotation_version_id UUID,
    activity_type VARCHAR(50) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_quotation_activities_quote FOREIGN KEY (organization_id, quotation_id)
        REFERENCES quotations(organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_quotation_activities_org_quote ON quotation_activities(organization_id, quotation_id);

ALTER TABLE quotation_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_activities FORCE ROW LEVEL SECURITY;

CREATE POLICY quotation_activities_base_permissive ON quotation_activities AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY quotation_activities_tenant_isolation ON quotation_activities AS RESTRICTIVE FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ============================================================================
-- 6. IMMUTABILITY TRIGGER (KERNEL-LEVEL ENFORCEMENT)
-- ============================================================================
CREATE OR REPLACE FUNCTION enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Cannot delete quotation version % with status %: Version is permanently immutable.', OLD.id, OLD.status;
        ELSIF TG_OP = 'UPDATE' THEN
            -- Only allow transition between finalized states (e.g., SENT -> WON, SENT -> SUPERSEDED, SENT -> LOST)
            IF NEW.status = OLD.status AND (
                NEW.base_grand_total <> OLD.base_grand_total OR
                NEW.total_cost <> OLD.total_cost OR
                NEW.currency <> OLD.currency OR
                NEW.financial_calculation_snapshot <> OLD.financial_calculation_snapshot OR
                NEW.commercial_terms_snapshot <> OLD.commercial_terms_snapshot
            ) THEN
                RAISE EXCEPTION 'Cannot modify financial or commercial values on locked quotation version % (status %)', OLD.id, OLD.status;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_quotation_version_immutability ON quotation_versions;
CREATE TRIGGER trg_enforce_quotation_version_immutability
    BEFORE UPDATE OR DELETE ON quotation_versions
    FOR EACH ROW
    EXECUTE FUNCTION enforce_quotation_version_immutability();

-- ============================================================================
-- 7. SEED QUOTATION PERMISSIONS AND ROLE MAPPINGS
-- ============================================================================
INSERT INTO permissions (code, name, description, category) VALUES
    ('quotation:read_commercial', 'View Commercial Quotations', 'View quotation headers, client selling prices, and commercial terms', 'QUOTATION'),
    ('quotation:read_cost_margin', 'View Cost & Profit Margins', 'View internal buyout purchase costs, labor rates, and gross profit margins', 'QUOTATION'),
    ('quotation:create', 'Create Quotations', 'Initialize new quotations from enquiry or catalogue', 'QUOTATION'),
    ('quotation:update_draft', 'Update Draft Quotations', 'Add, modify, and delete line items and terms in draft revisions', 'QUOTATION'),
    ('quotation:create_revision', 'Branch Quotation Revisions', 'Create new version (Rev N+1) from existing quotation', 'QUOTATION'),
    ('quotation:submit_approval', 'Submit for Approval', 'Submit draft revision for commercial management approval', 'QUOTATION'),
    ('quotation:dispatch', 'Dispatch Quotation', 'Release approved quotation proposal to customer', 'QUOTATION'),
    ('quotation:cancel', 'Cancel Quotation', 'Abandon or cancel a quotation draft', 'QUOTATION')
ON CONFLICT (code) DO NOTHING;

-- ORG_ADMIN & MANAGING_DIRECTOR get all quotation permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR')
  AND r.is_system = true
  AND p.category = 'QUOTATION'
ON CONFLICT DO NOTHING;

-- ESTIMATION_ENGINEER gets commercial, cost_margin, create, update, revision, submit, cancel
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ESTIMATION_ENGINEER'
  AND r.is_system = true
  AND p.code IN (
      'quotation:read_commercial',
      'quotation:read_cost_margin',
      'quotation:create',
      'quotation:update_draft',
      'quotation:create_revision',
      'quotation:submit_approval',
      'quotation:cancel'
  )
ON CONFLICT DO NOTHING;

-- SALES_MANAGER gets all quotation permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_MANAGER'
  AND r.is_system = true
  AND p.category = 'QUOTATION'
ON CONFLICT DO NOTHING;

-- SALES_ENGINEER gets commercial, create, update, revision, submit, dispatch, cancel (cost_margin is masked by default)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_ENGINEER'
  AND r.is_system = true
  AND p.code IN (
      'quotation:read_commercial',
      'quotation:create',
      'quotation:update_draft',
      'quotation:create_revision',
      'quotation:submit_approval',
      'quotation:dispatch',
      'quotation:cancel'
  )
ON CONFLICT DO NOTHING;

-- FINANCE_CONTROLLER gets read_commercial and read_cost_margin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'FINANCE_CONTROLLER'
  AND r.is_system = true
  AND p.code IN ('quotation:read_commercial', 'quotation:read_cost_margin')
ON CONFLICT DO NOTHING;

-- READ_ONLY_AUDITOR gets read_commercial
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'READ_ONLY_AUDITOR'
  AND r.is_system = true
  AND p.code = 'quotation:read_commercial'
ON CONFLICT DO NOTHING;
