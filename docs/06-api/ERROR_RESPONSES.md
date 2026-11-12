# API Error Responses & Status Codes: Automora

## 1. RFC 7807 Problem Details Standard

Automora returns all HTTP error payloads conforming to [RFC 7807 (Problem Details for HTTP APIs)](https://datatracker.ietf.org/doc/html/rfc7807).

### Standard Error Schema

```json
{
  "type": "https://api.automora.io/errors/unauthorized-approval-action",
  "title": "Unauthorized Approval Action",
  "status": 403,
  "detail": "User lacks LEVEL_2_DIRECTOR role required to approve quotes with gross margin < 15%.",
  "instance": "/api/v1/quotations/az-q-2026-0042/revisions/1/approve",
  "timestamp": "2026-11-12T14:45:00Z",
  "code": "AUTHZ_INSUFFICIENT_APPROVAL_TIER"
}
```

---

## 2. Common HTTP Error Codes

| Status Code                 | Meaning                               | Typical Trigger in Automora                  |
| :-------------------------- | :------------------------------------ | :------------------------------------------- |
| **`400 Bad Request`**       | Malformed JSON or syntax failure      | Invalid payload format                       |
| **`401 Unauthorized`**      | Missing or expired token              | Unauthenticated user                         |
| **`403 Forbidden`**         | Insufficient RBAC permission          | Sales engineer attempting executive action   |
| **`404 Not Found`**         | Resource does not exist in tenant     | Invalid Quotation ID or Lead ID              |
| **`409 Conflict`**          | Concurrency conflict / State conflict | Concurrently editing an already-sent quote   |
| **`422 Unprocessable`**     | Schema validation failure             | Negative unit price, missing required fields |
| **`429 Too Many Requests`** | Rate limit exceeded                   | Exceeding 100 requests / minute              |
| **`500 Internal Error`**    | Unhandled server error                | Database connection failure                  |
