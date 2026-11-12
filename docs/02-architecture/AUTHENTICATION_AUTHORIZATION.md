# Authentication & Authorization Architecture: Automora

## 1. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client App (Web / Mobile)
    participant Gateway as Auth Middleware
    participant JWT as Token Validator
    participant RBAC as Role & Permission Guard
    participant Controller as Module API Controller
    participant DB as PostgreSQL (RLS Context)

    Client->>Gateway: API Request with Bearer Token & org_id header
    Gateway->>JWT: Verify Token Signature & Expiry
    alt Token Invalid / Expired
        JWT-->>Client: HTTP 401 Unauthorized
    else Token Valid
        JWT-->>Gateway: Claims: { userId, orgId, role, permissions }
        Gateway->>RBAC: Assert Required Permission for Endpoint
        alt Insufficient Permission
            RBAC-->>Client: HTTP 403 Forbidden
        else Permission Granted
            RBAC->>Gateway: Authorized
            Gateway->>Controller: Route to Handler with TenantContext
            Controller->>DB: Set Session Parameter: SET LOCAL app.current_org_id = '...'
            Controller->>DB: Execute Query (RLS Enforced)
            DB-->>Controller: Scoped Data Rows
            Controller-->>Client: HTTP 200 OK Response
        end
    end
```

---

## 2. Authentication Mechanics

- **Token Type:** Signed JSON Web Tokens (JWT) using asymmetric `RS256` or secure `HS256` with rotating keys.
- **Payload Claims:**
  ```json
  {
    "sub": "user_uuid_here",
    "org_id": "organization_uuid_here",
    "email": "engineer@aztecautomation.com",
    "role": "SALES_ENGINEER",
    "iat": 1773480000,
    "exp": 1773483600
  }
  ```
- **Password Hashing:** Passwords hashed using **Argon2id** (memory-hard, resistant to GPU attacks).
- **Session Duration:** Access tokens expire in 15 minutes; refresh tokens (stored in secure HTTP-only cookies) expire in 7 days with rotation.

---

## 3. Authorization (RBAC) & Tenant Binding

1. **Role Verification:** Endpoints are decorated with role guards (e.g., `@RequireRoles('ORG_ADMIN', 'MANAGING_DIRECTOR')`).
2. **Tenant Context Binding:** Every database connection obtained from the connection pool is tagged with the user's `organization_id` using PostgreSQL `SET LOCAL app.current_org_id = :orgId`, activating database-level Row-Level Security.
