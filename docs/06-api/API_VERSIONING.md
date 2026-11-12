# API Versioning & Deprecation Policy: Automora

## 1. Versioning Strategy: URI Path Versioning

Automora adopts **URI Path Versioning** for all external and internal API contracts (e.g. `/api/v1/...`).

### Rationale

- **Clarity:** Explicit in network logs, browser devtools, client code, and documentation.
- **Cache-Friendly:** Separate URLs ensure clean edge caching without complex header manipulation.
- **Tooling Support:** Seamlessly supported by OpenAPI, Swagger UI, and API gateways.

---

## 2. Breaking vs. Non-Breaking Changes

### Non-Breaking Changes (No version bump required)

- Adding new optional request parameters.
- Adding new fields to response JSON envelopes.
- Adding brand new endpoints or resources.

### Breaking Changes (Requires `/api/v2/...`)

- Removing or renaming an existing endpoint.
- Removing or renaming fields in a response payload.
- Changing validation rules to make previously optional parameters required.
- Modifying authentication schemes or error envelope structures.

---

## 3. Deprecation Process

1. **Advance Notice:** Deprecated endpoints are announced at least 6 months prior to removal.
2. **HTTP Deprecation Headers:** Responses return standard RFC headers:
   ```http
   Deprecation: @1773480000
   Sunset: Wed, 12 Nov 2027 00:00:00 GMT
   Link: <https://api.automora.io/docs/v2-migration>; rel="sunset"
   ```
3. **Telemetry & Tracking:** The API Gateway monitors usage of deprecated endpoints to alert consuming tenants directly.
