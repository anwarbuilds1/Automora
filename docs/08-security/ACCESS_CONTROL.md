# Access Control Architecture: Automora

## 1. Multi-Tenant Role-Based Access Control (RBAC)

Automora enforces a three-tier access control model:

```mermaid
flowchart TD
    REQ["Incoming API Request"] --> AUTH["Authenticate Identity (JWT Claims)"]
    AUTH --> TENANT["Assert Tenant Membership (Organization Context)"]
    TENANT --> ROLES["Evaluate Role Permissions (RBAC Guard)"]
    ROLES --> RES["Evaluate Resource Ownership (e.g., Lead Owner / Approver Assignment)"]
    RES --> EXEC["Execute Domain Action"]
```

---

## 2. Access Control Principles

1. **Deny by Default:** All routes and endpoints require explicit authentication and authorization unless decorated with `@PublicRoute()`.
2. **Contextual Permission Checks:** In addition to broad role checks (e.g. `SALES_ENGINEER`), users may only edit resources they own or that belong to their assigned branch unless elevated by `SALES_MANAGER` or `ORG_ADMIN` role.
3. **Immutability Protection:** Roles cannot approve their own submitted requests even if granted elevated permissions.
