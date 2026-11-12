# API Design Standards & Guidelines: Automora

## 1. RESTful URL Hierarchy & Resource Naming

Automora APIs adhere to RESTful conventions with predictable, resource-oriented URLs.

- **Nouns over Verbs:** Use plural nouns for resource collections (`/quotations`, `/leads`, `/approvals`).
- **Hierarchical Nesting:** Nest sub-resources logically:
  - `/api/v1/quotations/:quotationId/revisions`
  - `/api/v1/quotations/:quotationId/revisions/:rev/items`
- **Actions & State Transitions:** When an operation does not map neatly to CRUD, model it as a sub-resource action:
  - `POST /api/v1/quotations/:id/revisions/:rev/submit`
  - `POST /api/v1/quotations/:id/revisions/:rev/approve`
  - `POST /api/v1/quotations/:id/revisions/:rev/reject`

---

## 2. Standard HTTP Methods & Status Codes

| Method       | Purpose                                         | Success Status Code         | Idempotent                                    |
| :----------- | :---------------------------------------------- | :-------------------------- | :-------------------------------------------- |
| **`GET`**    | Retrieve resource or collection                 | `200 OK`                    | Yes                                           |
| **`POST`**   | Create new resource or execute state transition | `201 Created` / `200 OK`    | No (Requires `Idempotency-Key` for mutations) |
| **`PUT`**    | Full replacement of mutable resource            | `200 OK`                    | Yes                                           |
| **`PATCH`**  | Partial update of specific fields               | `200 OK`                    | Yes                                           |
| **`DELETE`** | Soft delete or archive resource                 | `204 No Content` / `200 OK` | Yes                                           |

---

## 3. Idempotency on State-Modifying Endpoints

All critical commercial endpoints (`POST .../submit`, `POST .../approve`, `POST .../convert-to-order`) MUST support the `Idempotency-Key` header:

- The server stores the idempotency key in Redis/PostgreSQL alongside the cached response for 24 hours.
- If a client retries due to network failure, the server returns the cached response without re-executing business logic.

---

## 4. Pagination, Sorting & Filtering

Collections return paginated envelopes:

```json
{
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 142,
    "totalPages": 6
  },
  "links": {
    "self": "/api/v1/quotations?page=1&limit=25",
    "next": "/api/v1/quotations?page=2&limit=25",
    "prev": null
  }
}
```
