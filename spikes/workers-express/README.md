# Automora: Express on Cloudflare Workers Runtime Compatibility Spike

> **Phase 4 — Step 4.1: Isolated Native HTTP Bridge Proof of Concept**  
> **Investigation Target:** Cloudflare Workers `nodejs_compat` Native HTTP Bridge (`cloudflare:node`)  
> **Status:** **COMPLETE — VERIFIED PASS** (Step 4.2 remains FROZEN pending review)

---

## 1. Executive Summary & Status Breakdown

This spike investigates whether Automora's standardized backend architecture—**Express.js modular monolith in TypeScript deployed to Cloudflare Workers**—is technically viable using Cloudflare's native Node.js HTTP bridge (`httpServerHandler` and `handleAsNodeRequest` from `cloudflare:node`).

### Capability Status Breakdown

| Capability / Evaluation Target                 |                 Status                  | Evidence / Verification Details                                                                                                                         |
| :--------------------------------------------- | :-------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Native `workerd` HTTP Bridge**               |                **PASS**                 | Verified inside live `workerd` isolate via Wrangler v4.86 (`unstable_dev`); 8 tests passing (`__tests__/native-workerd.test.ts`).                       |
| **Kernel Database RLS Isolation**              |                **PASS**                 | Verified under restricted role `automora_app` (`rolsuper=false`, `rolbypassrls=false`) with `FORCE RLS`; 9 tests (`__tests__/adversarial-rls.test.ts`). |
| **RBAC & Authentic Pipeline**                  |                **PASS**                 | Authentic `AuthGuard`, `TenantContextMiddleware` (TX 1), `RbacGuard`, and `QuotationController` (TX 2); 11 tests (`__tests__/spike-pipeline.test.ts`).  |
| **Express Application Endpoints & Errors**     |                **PASS**                 | Standardized Automora error envelopes, 400 `INVALID_JSON`, chunked streaming; 12 tests (`__tests__/spike-http.test.ts`).                                |
| **`iconv-lite` Scoped Runtime Shim**           |                **PASS**                 | Scoped UTF-8, ASCII, Latin-1 shim; streaming multibyte handling; unsupported encodings trigger 415; 7 tests (`__tests__/iconv-shim.test.ts`).           |
| **Connection Cleanup & Transaction Semantics** |                **PASS**                 | Empirically verified PostgreSQL transaction-local GUC cleanup on COMMIT/ROLLBACK; pool eviction verified; 6 tests (`connection-cleanup.test.ts`).       |
| **Cloudflare Hyperdrive Connection Pooling**   |      **NOT TESTED** _(Unapproved)_      | Neutrality preserved pending comparative latency and connection concurrency evaluation in Step 4.2.                                                     |
| **Production Edge Latency & Benchmarking**     | **NOT TESTED** _(Blocked for Step 4.2)_ | Local workerd isolate execution verified; deployed Cloudflare global edge performance deferred to authorized Step 4.2 testing.                          |

### Governance Boundaries

- **Strict Isolation:** All spike code, dependencies, and shims are confined exclusively to `spikes/workers-express/`.
- **Zero Production Mutation:** No files under `src/` or `migrations/` were modified. Root `package.json` and root `pnpm-lock.yaml` remain untouched.
- **Freeze Status:** Phase 4 Step 2A.1 (Approval Matrix Engine implementation) and Step 4.2 remain strictly frozen until this spike report is approved.

---

## 2. PostgreSQL Transaction Semantics & Connection Cleanup

### 2.1 Correction of the `RESET ALL` Security Claim

In `src/shared/infrastructure/database/tenant-transaction.ts`, tenant context is established using:

```sql
SELECT set_config('app.current_tenant_id', $1, true);
```

The third parameter specifies `is_local = true`. In PostgreSQL's core transaction manager:

- A transaction-local configuration parameter exists **only** during the transaction block.
- Upon `COMMIT` or `ROLLBACK`, PostgreSQL automatically and immediately reverts `app.current_tenant_id` to its prior session-level value (empty string / NULL).
- This occurs inside the PostgreSQL kernel **before** the `finally` block executes.

**Empirical Verification:**
Direct queries against PostgreSQL confirmed that immediately after `COMMIT` or `ROLLBACK` (without executing `RESET ALL`), `current_setting('app.current_tenant_id', true)` evaluates to `''` (empty string). A failed `RESET ALL` therefore **does not** leave the prior tenant context bound to the connection.

### 2.2 Distinguishing GUC Levels and Broken Socket Eviction

1. **Transaction-Local GUCs (`is_local = true`):** Automatically discarded by PostgreSQL upon `COMMIT` or `ROLLBACK`.
2. **Session-Level Configurations (`is_local = false`):** Persist across transaction boundaries until cleared by `RESET ALL` or connection termination.
3. **Aborted Transaction State (`25P02`):** When a statement fails inside a transaction block, all subsequent commands fail until `ROLLBACK` is issued. `ROLLBACK` restores the connection to the ready state and clears transaction-local GUCs.
4. **Connection Pool Eviction (`client.release(true)`):** In `pg.PoolClient`, calling `client.release(true)` or `client.release(err)` instructs the pool to destroy the client socket and spawn a fresh connection on subsequent acquisition.
5. **Defensive Hardening Recommendation:** If `RESET ALL` or connection teardown throws an error (indicating a severed socket or corrupt state), the connection should be evicted using `client.release(true)` rather than released into the idle pool. This is a **defensive connection health and reliability hardening measure**, not a tenant context leakage vulnerability.

---

## 3. RLS Test Identity & Restricted Application Role Verification

Adversarial testing in `__tests__/adversarial-rls.test.ts` was audited to verify that test connections execute under the restricted application role and cannot bypass Row-Level Security:

### 3.1 Role Metadata Evidence

```sql
SELECT current_user, session_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user;
```

- `current_user`: `automora_app`
- `session_user`: `automora_app`
- `rolsuper`: `false` (Non-superuser)
- `rolbypassrls`: `false` (Cannot bypass RLS)

### 3.2 Relation Security Invariants

```sql
SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('quotations', ...);
```

- `quotations`: `relrowsecurity = true`, `relforcerowsecurity = true`
- `quotation_versions`: `relrowsecurity = true`, `relforcerowsecurity = true`
- `quotation_line_items`: `relrowsecurity = true`, `relforcerowsecurity = true`
- `quotation_activities`: `relrowsecurity = true`, `relforcerowsecurity = true`

Because `relforcerowsecurity = true` (`FORCE ROW LEVEL SECURITY`), RLS policies are applied unconditionally, even if the table owner were to execute queries.

---

## 4. Scoped `iconv-lite` Runtime Shim

### 4.1 Implementation Scope & Architecture

During esbuild bundling of Express under `nodejs_compat`, Express's body parser transitively depends on `iconv-lite`. `iconv-lite`'s `package.json` contains a `"browser"` field that remaps `./streams.js` to `false`. When running in `nodejs_compat`, `process.versions.node` is defined, causing `iconv-lite` to attempt `require('./streams')(iconv)`, triggering a fatal runtime error: `TypeError: require_streams(...) is not a function`.

To resolve this without modifying production dependencies, an isolated shim was authored at `spikes/workers-express/src/shims/iconv-lite.ts` (88 LOC) and aliased via `wrangler.toml`:

- **Supported Encodings:** Explicitly scoped to UTF-8 (`utf8`, `utf-8`), ASCII (`ascii`, `us-ascii`), and Latin-1 (`latin1`, `iso-8859-1`).
- **No Unsupported Claim:** Does **not** implement legacy non-Unicode encodings (e.g. `windows-1251`, `shift_jis`, `gb2312`).
- **Fail-Fast Error Handling:** Any unrecognized encoding throws `new Error("Encoding not recognized: '" + enc + "' (searched as: '" + clean + "')")`.
- **HTTP 415 Integration:** Express's `raw-body` catches this error format and automatically responds with HTTP 415 `specified encoding unsupported`, preventing silent fallback or data corruption.
- **Multibyte Streaming:** `SimpleDecoder.write()` uses `TextDecoder.decode(buf, { stream: true })`, ensuring multibyte characters split across chunk boundaries (e.g. Euro `€`, CJK characters) are preserved without corruption.

---

## 5. File Structure & LOC Compliance

Every implementation file adheres strictly to the <= 250 LOC governance limit:

| File                                   | LOC | Purpose                                                                     |
| :------------------------------------- | :-- | :-------------------------------------------------------------------------- |
| `src/app.ts`                           | 148 | Express application factory mounting authentic pipeline & controllers       |
| `src/index.ts`                         | 45  | Worker entry point exporting native bridge (`httpServerHandler`)            |
| `src/bridge.ts`                        | 31  | Dynamic runtime loader resolving `cloudflare:node` or local shim            |
| `src/cloudflare-node-mock.ts`          | 41  | Node.js test environment polyfill for `cloudflare:node`                     |
| `src/cloudflare-node.d.ts`             | 16  | Ambient TypeScript definitions for native `cloudflare:node` APIs            |
| `src/types.ts`                         | 24  | Environment bindings and typed request extensions                           |
| `src/middleware/auth-middleware.ts`    | 18  | Express adapter for domain `AuthGuard`                                      |
| `src/middleware/tenant-middleware.ts`  | 19  | Express adapter for domain `TenantContextMiddleware`                        |
| `src/middleware/error-middleware.ts`   | 61  | Standardized Automora error serialization & PostgreSQL RLS 42501 mapper     |
| `src/shims/iconv-lite.ts`              | 88  | Scoped UTF-8/ASCII/Latin-1 stream decoding shim for Express body-parser     |
| `__tests__/native-workerd.test.ts`     | 165 | Live `workerd` isolate verification via Wrangler `unstable_dev` (8 tests)   |
| `__tests__/adversarial-rls.test.ts`    | 236 | Verified restricted role `automora_app` and kernel PostgreSQL RLS (9 tests) |
| `__tests__/connection-cleanup.test.ts` | 195 | PostgreSQL transaction semantics, GUC cleanup, and pool eviction (6 tests)  |
| `__tests__/iconv-shim.test.ts`         | 95  | Scoped encoding, streaming multibyte, and 415 error behavior (7 tests)      |
| `__tests__/spike-pipeline.test.ts`     | 207 | Authentic AuthGuard, TenantContext (TX 1), and RbacGuard suite (11 tests)   |
| `__tests__/spike-http.test.ts`         | 140 | Express HTTP endpoints, error envelopes, and streaming suite (12 tests)     |
| `__tests__/test-helpers.ts`            | 118 | Seed fixtures, bcrypt hashing, and HS256 JWT generators                     |
| `vitest.config.ts`                     | 24  | Spike-isolated test configuration and database environment mappings         |
| `wrangler.toml`                        | 9   | Cloudflare Worker deployment manifest (`nodejs_compat`, 2025-09-01)         |

---

## 6. Verification Commands

All checks execute within `spikes/workers-express/`:

```bash
# 1. Typecheck the spike workspace (strict mode, all files)
npm run typecheck

# 2. Run the isolated spike test suite (53 tests across 6 suites)
npm test

# 3. Test Cloudflare Worker bundling & asset sizing via Wrangler dry-run
npm run bundle:check && rm -rf dist-worker
```

---

## 7. Test Traceability Matrix (53 Passed Tests Across 6 Suites)

### Suite 1: Live `workerd` Isolate Verification (`__tests__/native-workerd.test.ts` - 8 tests)

| #   | Test Description                                           | Target / Assertion                                              | Status   |
| :-- | :--------------------------------------------------------- | :-------------------------------------------------------------- | :------- |
| 1   | Worker startup and native bridge initialization in workerd | `unstable_dev` boots cleanly without runtime errors             | **PASS** |
| 2   | GET request dispatch through native bridge to Express      | `worker.fetch('/health')` -> 200 `{ status: "ok" }`             | **PASS** |
| 3   | POST request and JSON body parsing inside workerd isolate  | `POST /api/v1/echo` with JSON payload echoes correctly          | **PASS** |
| 4   | Malformed JSON rejection in workerd isolate                | Invalid JSON body -> 400 `{ error: { code: "INVALID_JSON" } }`  | **PASS** |
| 5   | Typed domain error serialization in workerd isolate        | Domain errors mapped to standard Automora error envelope        | **PASS** |
| 6   | HTTP headers and status codes for unregistered routes      | `GET /api/v1/unknown` -> 404 `{ error: { code: "NOT_FOUND" } }` | **PASS** |
| 7   | Concurrent request dispatch across distinct routes         | Simultaneous `/health`, `/echo`, and 404 dispatches succeed     | **PASS** |
| 8   | Chunked streaming responses through native bridge          | `GET /api/v1/stream` returns multi-chunk response in workerd    | **PASS** |

### Suite 2: Adversarial PostgreSQL RLS Verification (`__tests__/adversarial-rls.test.ts` - 9 tests)

| #   | Test Description                                           | Role & Kernel Mechanism / SQLSTATE                                  | Status   |
| :-- | :--------------------------------------------------------- | :------------------------------------------------------------------ | :------- |
| 1   | Tests execute under restricted role with FORCE RLS         | `current_user=automora_app`, `rolbypassrls=false`, `FORCE RLS=true` | **PASS** |
| 2   | Tenant A reads its own quotation successfully              | RLS `USING` filter matches -> returns 1 row                         | **PASS** |
| 3   | Cross-tenant SELECT: Tenant A queries Tenant B quote       | RLS `USING` filter rejects -> `rows.length === 0` (silent filter)   | **PASS** |
| 4   | Cross-tenant INSERT: Tenant A inserts with Tenant B org ID | RLS `WITH CHECK` violation -> throws PostgreSQL error `code 42501`  | **PASS** |
| 5   | Cross-tenant UPDATE: Tenant A updates Tenant B quote       | RLS `USING` filter hides row -> `rowCount === 0`                    | **PASS** |
| 6   | Cross-tenant UPDATE: Tenant A reassigns quote to Tenant B  | RLS `WITH CHECK` violation -> throws PostgreSQL error `code 42501`  | **PASS** |
| 7   | Missing tenant context fails closed across all tables      | Missing `app.current_tenant_id` -> `rows.length === 0` fails closed | **PASS** |
| 8   | Tenant context after COMMIT: verified cleared              | Transaction-local GUC cleared; subsequent query returns 0 rows      | **PASS** |
| 9   | Tenant context after ROLLBACK: verified cleared            | Transaction-local GUC cleared; subsequent query returns 0 rows      | **PASS** |

### Suite 3: Connection Lifecycle & Cleanup Verification (`__tests__/connection-cleanup.test.ts` - 6 tests)

| #   | Test Description                                         | Target / Assertion                                                  | Status   |
| :-- | :------------------------------------------------------- | :------------------------------------------------------------------ | :------- |
| 1   | COMMIT alone discards transaction-local tenant context   | Post-COMMIT GUC check is empty before any RESET ALL is run          | **PASS** |
| 2   | ROLLBACK alone discards transaction-local tenant context | Post-ROLLBACK GUC check is empty before any RESET ALL is run        | **PASS** |
| 3   | Distinguishes session-level GUCs from transaction-local  | Session GUC survives COMMIT; cleared by RESET ALL                   | **PASS** |
| 4   | Aborted transaction recovery and fail-closed state       | Error enters 25P02; ROLLBACK restores connection and clears context | **PASS** |
| 5   | `client.release(true)` evicts connection from `pg.Pool`  | Evicted client spawns new backend PID; normal release reuses PID    | **PASS** |
| 6   | Sequential transactions across distinct tenants          | Pooled connection maintains zero cross-tenant leakage               | **PASS** |

### Suite 4: `iconv-lite` Scoped Shim Verification (`__tests__/iconv-shim.test.ts` - 7 tests)

| #   | Test Description                                        | Target / Assertion                                                   | Status   |
| :-- | :------------------------------------------------------ | :------------------------------------------------------------------- | :------- |
| 1   | UTF-8 JSON encoding and decoding                        | Serializes and parses JSON payloads losslessly                       | **PASS** |
| 2   | Non-ASCII UTF-8 text (umlauts, CJK, currency symbols)   | Multibyte text (`Mängelrüge`, `日本語`, `€`) decoded losslessly      | **PASS** |
| 3   | Multibyte characters split across chunk boundaries      | Streaming decoder maintains state across buffer chunks               | **PASS** |
| 4   | Malformed UTF-8 handling produces replacement character | Invalid bytes produce `\uFFFD` without throwing or corrupting        | **PASS** |
| 5   | Unsupported encoding handling throws expected pattern   | `getDecoder('gb2312')` throws `/^Encoding not recognized: /`         | **PASS** |
| 6   | Supported encoding alias normalization                  | Normalizes `utf8`, `UTF-8`, `ascii`, `US-ASCII`, `latin1`, `ISO-...` | **PASS** |
| 7   | All required export interfaces exist for dependencies   | `decode`, `encode`, `encodingExists`, `toEncoding`, `getDecoder`...  | **PASS** |

### Suite 5: Authentic Pipeline & RBAC Verification (`__tests__/spike-pipeline.test.ts` - 11 tests)

| #   | Test Description                                          | Target / Assertion                                                 | Status   |
| :-- | :-------------------------------------------------------- | :----------------------------------------------------------------- | :------- |
| 1   | Missing Authorization header                              | `GET /api/v1/quotations` -> 401 `UNAUTHORIZED`                     | **PASS** |
| 2   | Malformed Authorization header scheme                     | `Basic ...` -> 401 `UNAUTHORIZED`                                  | **PASS** |
| 3   | Invalid JWT signature                                     | Token signed with forged key -> 401 `UNAUTHORIZED`                 | **PASS** |
| 4   | Expired JWT token                                         | Expired timestamp -> 401 `UNAUTHORIZED`                            | **PASS** |
| 5   | Missing `x-organization-id` header                        | Missing header -> 400 `VALIDATION_ERROR`                           | **PASS** |
| 6   | Malformed `x-organization-id` header                      | Non-UUID value -> 400 `VALIDATION_ERROR`                           | **PASS** |
| 7   | Non-member tenant access                                  | Valid user attempting non-member tenant -> 403 `FORBIDDEN`         | **PASS** |
| 8   | Forbidden access for role lacking permission              | `PROJECT_MANAGER` role lacking `quotation:read` -> 403 `FORBIDDEN` | **PASS** |
| 9   | Authorized access for role with required permission       | `SALES_ENGINEER` role with `quotation:read` -> 200 OK              | **PASS** |
| 10  | Global `ORG_ADMIN` bypasses granular permission check     | `ORG_ADMIN` role -> 200 OK                                         | **PASS** |
| 11  | Concurrent requests across tenants maintain clean context | Simultaneous requests across different orgs execute cleanly        | **PASS** |

### Suite 6: Express HTTP Bridge & Server Lifecycle (`__tests__/spike-http.test.ts` - 12 tests)

| #   | Test Description                            | Target / Assertion                          | Status   |
| :-- | :------------------------------------------ | :------------------------------------------ | :------- |
| 1   | Health check endpoint                       | `GET /health` -> 200 `{ status: "ok" }`     | **PASS** |
| 2   | JSON body parser validation                 | `POST /api/v1/echo` -> 200 echo payload     | **PASS** |
| 3   | Malformed JSON handling                     | Malformed body -> 400 `INVALID_JSON`        | **PASS** |
| 4   | Chunked streaming response                  | `GET /api/v1/stream` -> 200 chunked text    | **PASS** |
| 5   | Unregistered route handling                 | `GET /api/v1/unknown` -> 404 `NOT_FOUND`    | **PASS** |
| 6   | `UnauthorizedError` serialization           | Domain 401 envelope format                  | **PASS** |
| 7   | `ForbiddenError` serialization              | Domain 403 envelope format                  | **PASS** |
| 8   | `ValidationError` serialization             | Domain 400 envelope format                  | **PASS** |
| 9   | `ConflictError` serialization               | Domain 409 envelope format                  | **PASS** |
| 10  | PostgreSQL RLS SQLSTATE 42501 mapping       | 403 `INSUFFICIENT_PRIVILEGE` mapping        | **PASS** |
| 11  | Internal server fallback                    | 500 `INTERNAL_SERVER_ERROR`                 | **PASS** |
| 12  | Worker bridge `fetch()` and `ctx.waitUntil` | Background task execution on Worker isolate | **PASS** |

---

## 8. Bundle Analysis & Runtime Measurement Integrity

### 8.1 Static Bundle Analysis (Wrangler Dry-Run)

Generated via `wrangler deploy --dry-run --outdir dist-worker` (Wrangler v4.86.0):

- **Uncompressed Worker Bundle:** `1,499.75 KiB` (1.46 MB)
- **Gzip Compressed Bundle:** `259.65 KiB`
- **Quota Consumption:**
  - Cloudflare Workers Free Limit (3 MB): ~48.8%
  - Cloudflare Workers Paid Limit (10 MB): ~14.6%

### 8.2 Measurement Environment & Edge Disclaimer

- **Measurement Tool:** Wrangler v4.86.0 `unstable_dev` local `workerd` isolate.
- **Host Platform:** Linux x86_64, Node.js v20.17.0.
- **Run Count:** 53 tests executed across 6 suites; startup initialization under local `workerd` averages ~303ms (one-time isolate boot).
- **Edge Performance Disclaimer:** These local measurements evaluate bundle size and isolate runtime correctness only. Deployed Cloudflare global edge network latencies, Hyperdrive connection handshake times, and multi-region routing are **NOT TESTED** in Step 4.1 and will be measured empirically during authorized Step 4.2 benchmarking.
