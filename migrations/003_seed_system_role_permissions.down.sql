-- Migration: 003_seed_system_role_permissions
-- Down Migration: Remove baseline capability mappings for non-admin system roles

DELETE FROM role_permissions
WHERE role_id IN (
    SELECT id FROM roles 
    WHERE is_system = true 
    AND code IN (
        'MANAGING_DIRECTOR',
        'SALES_MANAGER',
        'SALES_ENGINEER',
        'ESTIMATION_ENGINEER',
        'PROJECT_MANAGER',
        'FINANCE_CONTROLLER',
        'READ_ONLY_AUDITOR'
    )
);
