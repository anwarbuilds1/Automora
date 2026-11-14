-- Migration: 003_seed_system_role_permissions
-- Up Migration: Seed baseline capability mappings for all industrial system roles

-- 1. MANAGING_DIRECTOR (Executive oversight & audit)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'MANAGING_DIRECTOR' AND r.is_system = true AND p.code IN ('org:read', 'member:read', 'audit:read')
ON CONFLICT DO NOTHING;

-- 2. SALES_MANAGER (Sales team oversight)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_MANAGER' AND r.is_system = true AND p.code IN ('org:read', 'member:read')
ON CONFLICT DO NOTHING;

-- 3. SALES_ENGINEER (Sales & quotation preparation)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'SALES_ENGINEER' AND r.is_system = true AND p.code IN ('org:read', 'member:read')
ON CONFLICT DO NOTHING;

-- 4. ESTIMATION_ENGINEER (Technical sizing & BOM)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ESTIMATION_ENGINEER' AND r.is_system = true AND p.code IN ('org:read', 'member:read')
ON CONFLICT DO NOTHING;

-- 5. PROJECT_MANAGER (Order execution & delivery)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'PROJECT_MANAGER' AND r.is_system = true AND p.code IN ('org:read', 'member:read')
ON CONFLICT DO NOTHING;

-- 6. FINANCE_CONTROLLER (Commercial credit & audit)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'FINANCE_CONTROLLER' AND r.is_system = true AND p.code IN ('org:read', 'audit:read')
ON CONFLICT DO NOTHING;

-- 7. READ_ONLY_AUDITOR (Compliance & record inspection)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'READ_ONLY_AUDITOR' AND r.is_system = true AND p.code IN ('org:read', 'member:read', 'audit:read')
ON CONFLICT DO NOTHING;
