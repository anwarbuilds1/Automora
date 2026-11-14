-- Migration: 005_create_enquiry_schema
-- Up Migration: Technical Enquiry Management Schema, Row-Level Security, and Permissions

-- 1. Enquiries Table (Technical RFQ Container)
CREATE TABLE IF NOT EXISTS enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_number VARCHAR(100) NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    contact_id UUID REFERENCES customer_contacts(id) ON DELETE RESTRICT,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    source VARCHAR(100) NOT NULL DEFAULT 'DIRECT',
    title VARCHAR(255) NOT NULL,
    description TEXT,
    application_type VARCHAR(100),
    plant_site_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    required_delivery_date DATE,
    sales_owner_id UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    technical_reviewer_id UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'RECEIVED',
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_enquiries_org_number UNIQUE (organization_id, enquiry_number)
);

CREATE INDEX IF NOT EXISTS idx_enquiries_org_id ON enquiries(organization_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_enquiries_customer_id ON enquiries(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_lead_id ON enquiries(organization_id, lead_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_sales_owner ON enquiries(organization_id, sales_owner_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_reviewer ON enquiries(organization_id, technical_reviewer_id);

ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiries FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiries_tenant_isolation ON enquiries
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. Enquiry Requirements Table (Structured Technical Parameters)
CREATE TABLE IF NOT EXISTS enquiry_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    technical_parameter VARCHAR(150) NOT NULL,
    required_value TEXT NOT NULL,
    unit VARCHAR(50),
    data_type VARCHAR(50) NOT NULL DEFAULT 'STRING',
    is_mandatory BOOLEAN NOT NULL DEFAULT true,
    source_reference VARCHAR(150),
    remarks TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'SPECIFIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_requirements_org_id ON enquiry_requirements(organization_id);
CREATE INDEX IF NOT EXISTS idx_requirements_enquiry_id ON enquiry_requirements(organization_id, enquiry_id);

ALTER TABLE enquiry_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_requirements FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiry_requirements_tenant_isolation ON enquiry_requirements
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Enquiry Technical Reviews Table
CREATE TABLE IF NOT EXISTS enquiry_technical_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT,
    review_status VARCHAR(50) NOT NULL DEFAULT 'IN_PROGRESS',
    technical_observations TEXT,
    feasibility_assessment VARCHAR(50) NOT NULL DEFAULT 'FEASIBLE',
    missing_information TEXT,
    review_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    outcome VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reviews_org_id ON enquiry_technical_reviews(organization_id);
CREATE INDEX IF NOT EXISTS idx_reviews_enquiry_id ON enquiry_technical_reviews(organization_id, enquiry_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer ON enquiry_technical_reviews(organization_id, reviewer_id);

ALTER TABLE enquiry_technical_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_technical_reviews FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiry_technical_reviews_tenant_isolation ON enquiry_technical_reviews
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 4. Enquiry Clarifications Table
CREATE TABLE IF NOT EXISTS enquiry_clarifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    requirement_id UUID REFERENCES enquiry_requirements(id) ON DELETE SET NULL,
    question TEXT NOT NULL,
    raised_by UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT,
    assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL,
    customer_response TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_clarifications_org_id ON enquiry_clarifications(organization_id);
CREATE INDEX IF NOT EXISTS idx_clarifications_enquiry_id ON enquiry_clarifications(organization_id, enquiry_id);
CREATE INDEX IF NOT EXISTS idx_clarifications_status ON enquiry_clarifications(organization_id, status);

ALTER TABLE enquiry_clarifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_clarifications FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiry_clarifications_tenant_isolation ON enquiry_clarifications
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 5. Enquiry Documents Table (Metadata Only — No Binaries in Database)
CREATE TABLE IF NOT EXISTS enquiry_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(50) NOT NULL DEFAULT 'OTHER',
    storage_reference VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_documents_org_id ON enquiry_documents(organization_id);
CREATE INDEX IF NOT EXISTS idx_documents_enquiry_id ON enquiry_documents(organization_id, enquiry_id);

ALTER TABLE enquiry_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_documents FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiry_documents_tenant_isolation ON enquiry_documents
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 6. Enquiry Activities Table (Immutable Timeline)
CREATE TABLE IF NOT EXISTS enquiry_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    activity_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_enquiry_activities_org_id ON enquiry_activities(organization_id);
CREATE INDEX IF NOT EXISTS idx_enquiry_activities_enquiry_id ON enquiry_activities(organization_id, enquiry_id);
CREATE INDEX IF NOT EXISTS idx_enquiry_activities_created ON enquiry_activities(organization_id, created_at DESC);

ALTER TABLE enquiry_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_activities FORCE ROW LEVEL SECURITY;

CREATE POLICY enquiry_activities_tenant_isolation ON enquiry_activities
    FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 7. Seed Enquiry Capabilities in Permissions Catalog
INSERT INTO permissions (code, name, description, category) VALUES
    ('enquiry:read', 'View Enquiries', 'View technical RFQ enquiries, specs, and reviews', 'ENQUIRY'),
    ('enquiry:create', 'Create Enquiries', 'Create new technical enquiries and requirements', 'ENQUIRY'),
    ('enquiry:update', 'Update Enquiries', 'Modify enquiry specifications and assignments', 'ENQUIRY'),
    ('enquiry:review', 'Conduct Technical Review', 'Perform technical feasibility evaluation and signoff', 'ENQUIRY'),
    ('enquiry:clarify', 'Manage Clarifications', 'Raise and answer technical RFQ clarification requests', 'ENQUIRY'),
    ('enquiry:delete', 'Archive Enquiries', 'Archive or soft delete enquiries', 'ENQUIRY')
ON CONFLICT (code) DO NOTHING;

-- 8. Map Enquiry Permissions to System Roles
-- ORG_ADMIN & MANAGING_DIRECTOR get all enquiry permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR')
  AND r.is_system = true
  AND p.category = 'ENQUIRY'
ON CONFLICT DO NOTHING;

-- SALES_MANAGER gets all enquiry management permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_MANAGER'
  AND r.is_system = true
  AND p.category = 'ENQUIRY'
ON CONFLICT DO NOTHING;

-- SALES_ENGINEER gets read, create, update, clarify
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_ENGINEER'
  AND r.is_system = true
  AND p.code IN ('enquiry:read', 'enquiry:create', 'enquiry:update', 'enquiry:clarify')
ON CONFLICT DO NOTHING;

-- ESTIMATION_ENGINEER gets read, update, review, clarify
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ESTIMATION_ENGINEER'
  AND r.is_system = true
  AND p.code IN ('enquiry:read', 'enquiry:update', 'enquiry:review', 'enquiry:clarify')
ON CONFLICT DO NOTHING;

-- PROJECT_MANAGER, FINANCE_CONTROLLER, READ_ONLY_AUDITOR get read
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('PROJECT_MANAGER', 'FINANCE_CONTROLLER', 'READ_ONLY_AUDITOR')
  AND r.is_system = true
  AND p.code = 'enquiry:read'
ON CONFLICT DO NOTHING;
