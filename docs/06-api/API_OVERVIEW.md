# API Overview & Architecture: Automora

## 1. API Architecture Principles

Automora exposes a secure, high-performance RESTful JSON API adhering to modern enterprise API standards:

- **Transport Security:** Enforced over HTTPS (TLS 1.3).
- **Stateless Operation:** Requests carry all necessary authentication and tenancy context in JWT claims.
- **Idempotency:** State-modifying endpoints support `Idempotency-Key` headers.
- **Content Negotiation:** Requests and responses use `Content-Type: application/json`.
- **OpenAPI 3.1 Specification:** API contracts are maintained and validated against machine-readable OpenAPI specifications.

---

## 2. API Endpoint Taxonomy

| Base URL Pattern         | Module       | Description                                                    |
| :----------------------- | :----------- | :------------------------------------------------------------- |
| `/api/v1/auth/*`         | Identity     | Authentication, login, refresh token, password reset           |
| `/api/v1/organization/*` | Organization | Tenant settings, user invitations, branch configuration        |
| `/api/v1/crm/leads/*`    | CRM          | Lead capture, follow-ups, conversion to customer               |
| `/api/v1/enquiries/*`    | Enquiries    | Technical RFQs, specification sheets, sizing parameters        |
| `/api/v1/quotations/*`   | Quotations   | Quotes, revisions, BOM items, margin calculations, PDF exports |
| `/api/v1/approvals/*`    | Approvals    | Approval matrices, pending requests, sign-off actions          |
| `/api/v1/orders/*`       | Orders       | Sales orders, PO reconciliation, project initialization        |

---

## 3. Standard Request Headers

```http
Authorization: Bearer <jwt_access_token>
X-Tenant-ID: <organization_uuid>
Idempotency-Key: <unique_uuid_for_mutation>
Content-Type: application/json
Accept: application/json
```
