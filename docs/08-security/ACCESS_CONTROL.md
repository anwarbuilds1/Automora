# Access Control Architecture: Automora

## 1. Multi-Tenant Role-Based Access Control (RBAC)

Automora enforces a three-tier access control model:

```mermaid
flowchart TD
    REQ["Incoming API Request"] --> AUTH["Authenticate Identity (AuthGuard Bearer JWT)"]
    AUTH --> TENANT["Assert Tenant Membership (TenantContextMiddleware)"]
    TENANT --> ROLES["Evaluate Role Permissions (RbacGuard)"]
    ROLES --> RES["Evaluate Resource Ownership (e.g., Creator / Approver)"]
    RES --> EXEC["Execute Domain Action in Transactional RLS Context"]
```

---

## 2. Hybrid Role Model Architecture Decision (Phase 1)

Automora implements a hybrid role hierarchy balancing standard industrial workflows with tenant customizations:

### 2.1 Global System Roles (`organization_id IS NULL`, `is_system = true`)

Predefined platform roles common across industrial businesses:

1. `ORG_ADMIN`: Full administrative authority within the tenant.
2. `MANAGING_DIRECTOR`: Full executive and final commercial approval authority.
3. `SALES_MANAGER`: Sales team management and Level 1 commercial approvals.
4. `SALES_ENGINEER`: Prospect management, RFQ reception, and quotation preparation.
5. `ESTIMATION_ENGINEER`: Technical sizing, BOM calculations, and cost preparation.
6. `PROJECT_MANAGER`: Order execution, procurement tracking, and commissioning.
7. `FINANCE_CONTROLLER`: Commercial credit verification and milestone payment rules.
8. `READ_ONLY_AUDITOR`: Read-only compliance auditor across commercial transactions.

### 2.2 Tenant Custom Roles (`organization_id = tenant_id`, `is_system = false`)

Tenants may define custom roles tailored to their specific operational hierarchy (e.g. "Senior Proposal Specialist", "Field Service Technician") without affecting other tenants or global system definitions.

### 2.3 Row-Level Security Rules on Roles

- **SELECT Policy:** Allows querying global system roles (`organization_id IS NULL`) plus custom roles belonging strictly to the current tenant (`organization_id = current_tenant_id`).
- **INSERT/UPDATE/DELETE Policies:** Strictly scoped to the tenant context. Global system roles cannot be modified or deleted by individual tenants.

---

## 3. Access Control Principles

1. **Deny by Default:** All routes and endpoints require explicit authentication and authorization unless explicitly annotated as public.
2. **Contextual Permission Checks:** In addition to broad role checks (e.g. `SALES_ENGINEER`), users may only edit resources they own or that belong to their tenant context.
3. **Approval Separation of Concerns:** In accordance with commercial invariants, quotation creators cannot approve their own quotation submissions, even if they hold elevated roles.
