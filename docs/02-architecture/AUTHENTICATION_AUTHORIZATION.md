# Authentication & Authorization Architecture: Automora

## 1. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client App (Web / Mobile)
    participant AG as AuthGuard (Presentation)
    participant Token as JwtTokenService
    participant TC as TenantContextMiddleware
    participant RBAC as RbacGuard
    participant DB as PostgreSQL (RLS Context)

    Client->>AG: API Request with "Authorization: Bearer <token>" & "x-organization-id"
    AG->>Token: verifyToken(token)
    alt Token Invalid / Expired
        Token-->>Client: HTTP 401 UnauthorizedError
    else Token Valid
        Token-->>AG: Claims: { sub: userId, email }
        AG->>TC: resolveTenantContext(req)
        TC->>DB: Query active membership in tenant
        alt User Not Member / Inactive
            TC-->>Client: HTTP 403 ForbiddenError
        else Membership Active
            TC-->>RBAC: Resolved TenantContext: { id, roles, permissions }
            RBAC->>RBAC: assertPermission(requiredPerm)
            alt Insufficient Permission
                RBAC-->>Client: HTTP 403 ForbiddenError
            else Permission Granted
                RBAC->>DB: runInTenantTransaction (SET LOCAL app.current_tenant_id)
                DB-->>Client: Return isolated tenant data
            end
        end
    end
```

---

## 2. Implemented Authentication Mechanics (Phase 1)

### 2.1 Password Hashing Foundation

- **Algorithm:** Bcrypt with configurable salt rounds (default: 10 rounds for production).
- **Salt Generation:** Unique cryptographically random salt per user (verified: identical passwords yield completely distinct hash strings).
- **Validation:** Minimum 8 characters, maximum 100 characters. Empty or truncated passwords throw `ValidationError`.
- **Implementation:** `BcryptPasswordHasher` (`src/modules/organization/infrastructure/auth/bcrypt-password-hasher.ts`).

### 2.2 JWT Token Lifecycle

- **Algorithm:** HMAC-SHA256 (`HS256`).
- **Signature Secret:** Configured via `JWT_SECRET` environment variable (production asserts non-null with fatal halt).
- **Default Lifetime:** 24 hours (`24h`), configurable per token issuance.
- **Claims Schema:**
  ```json
  {
    "sub": "user_uuid_v4",
    "email": "engineer@aztecautomation.com",
    "iat": 1773480000,
    "exp": 1773566400
  }
  ```
- **Verification & Expiration:** Tested against live expired and forged signatures. Throws typed `UnauthorizedError`.
- **Implementation:** `JwtTokenService` (`src/modules/organization/infrastructure/auth/jwt-token-service.ts`).

---

## 3. Implemented Authorization (RBAC) & Tenant Binding

### 3.1 Tenant Context Resolution

- Incoming requests specify `x-organization-id` header.
- `TenantContextMiddleware` validates UUID syntax, verifies an `ACTIVE` record exists in `organization_memberships`, and fetches the user's assigned roles and distinct permissions.
- Inactive accounts or non-members are rejected immediately with `ForbiddenError` (HTTP 403).

### 3.2 Role-Based Access Control (`RbacGuard`)

- **System Administrator Bypass:** Users holding `ORG_ADMIN` possess comprehensive operational authority across all tenant permissions.
- **Granular Checks:** For standard roles (e.g., `SALES_ENGINEER`, `FINANCE_CONTROLLER`), `assertPermission` verifies that the specific permission code exists in the membership's aggregated capability set.
- **Implementation:** `RbacGuard` (`src/modules/organization/presentation/middleware/rbac-guard.ts`).

---

## 4. Key Security Considerations

1. **Defense-in-Depth:** RLS protects data at the SQL level even if an application guard is inadvertently bypassed.
2. **Session Bleed Prevention:** Reused pooled connections execute `RESET ALL` in a `finally` block, ensuring no tenant ID lingers between transactions.
3. **No Plaintext Passwords:** Passwords are never logged or stored in plaintext.
4. **Token Tampering Resistance:** Forged tokens signed by alternate keys are rejected with signature mismatch errors.
