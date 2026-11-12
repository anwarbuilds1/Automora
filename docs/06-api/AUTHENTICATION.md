# API Authentication & Session Management: Automora

## 1. Authentication Scheme: Bearer JWT

All protected endpoints require an `Authorization: Bearer <token>` header containing a cryptographically verified JSON Web Token (JWT).

```http
GET /api/v1/quotations HTTP/1.1
Host: api.automora.io
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 2. Authentication Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web Browser
    participant API as Auth API (/api/v1/auth)
    participant DB as PostgreSQL (Users Table)

    Client->>API: POST /login { email, password, orgSlug }
    API->>DB: Query user by email and organization slug
    DB-->>API: User record (with Argon2 password_hash)
    API->>API: Verify password with Argon2id
    alt Invalid Credentials
        API-->>Client: HTTP 401 Unauthorized
    else Valid Credentials
        API->>API: Generate Access Token (15m expiry)
        API->>API: Generate Refresh Token (7d expiry, stored in DB)
        API-->>Client: HTTP 200 OK { accessToken } + Set-Cookie: refreshToken (HttpOnly, Secure)
    end
```

---

## 3. Token Refresh Flow

When the 15-minute access token expires, the client sends a refresh request:

```http
POST /api/v1/auth/refresh HTTP/1.1
Cookie: refreshToken=...
```

- The server validates the refresh token against the database session store.
- If valid, a new access token is returned.
- If revoked or expired, the user is redirected to re-authenticate.
