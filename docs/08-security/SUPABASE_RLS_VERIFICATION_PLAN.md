# Supabase Managed PostgreSQL: Production RLS Verification Plan

**Document ID:** `docs/08-security/SUPABASE_RLS_VERIFICATION_PLAN.md`  
**Security Classification:** Highly Critical  
**Target Platform:** Supabase Managed PostgreSQL 16+ via Cloudflare Hyperdrive / Supavisor (Port 6543)  
**Execution Status:** **Pending Pre-Production Staging Verification** (Tests specified; not yet executed against live Supabase)

---

## 1. Executive Notice & Scope Limitation

> [!CAUTION]
> **Execution Status & Local Test Boundary Disclaimer:**  
> Passing integration tests executed against local PostgreSQL (or CI test containers) do **NOT** prove that Supabase production edge deployment maintains tenant isolation.  
> Production multi-tenancy introduces connection pooling reuse (Supavisor / Hyperdrive), Supabase default database roles, and edge network routing that do not exist in local Docker test environments.  
> **These tests have NOT yet been executed against a live Supabase production or staging instance.**  
> This document specifies the mandatory, deployment-specific security audit that must be executed against a provisioned Supabase staging instance before production traffic is authorized.

---

## 2. Multi-Tenancy Security Foundations & Threat Model Boundaries

### 2.1 The Four-Pillar Tenant Isolation Defense-in-Depth Model

Tenant isolation in Automora does **not** rely on a single defensive layer. It is enforced through four interdependent pillars:

```mermaid
flowchart TD
    subgraph AppTier["1. Application Edge Tier"]
        P1["Pillar 1: Trusted Backend Transaction Boundaries<br/>Cryptographically verified JWT -> SET LOCAL"]
        P2["Pillar 2: Strict Query Parameterization<br/>Prepared statements ($1, $2) -> Zero string concat"]
    end

    subgraph DBPrivTier["2. Database Authorization Tier"]
        P3["Pillar 3: Restricted Application Role<br/>automora_app: rolsuper=false, rolbypassrls=false, zero DDL"]
    end

    subgraph KernelTier["3. Database Kernel Enforcement Tier"]
        P4["Pillar 4: Kernel Policy Enforcement<br/>FORCE ROW LEVEL SECURITY + USING + WITH CHECK"]
    end

    AppTier --> DBPrivTier
    DBPrivTier --> KernelTier
```

1. **Trusted Backend Transaction Boundaries:** The application edge worker deterministically resolves tenant identity from cryptographically validated session tokens (JWTs), opens an explicit transaction (`BEGIN`), and initializes the transaction-local context (`SET LOCAL` or `SELECT set_config('app.current_tenant_id', $1, true)`) before executing any domain query.
2. **Strict Query Parameterization:** All SQL queries originating from backend code must strictly use parameterized inputs (`$1`, `$2`) via prepared statements. Dynamic SQL assembly and string concatenation are strictly prohibited by static analysis and code review.
3. **Restricted Application Credentials:** The database role used by application workers (`automora_app`) is strictly unprivileged (`rolsuper = false`, `rolbypassrls = false`, `rolcreatedb = false`, `rolcreaterole = false`). It possesses zero DDL permissions (`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`), preventing schema-level tampering or policy disabling.
4. **Kernel Database Policy Enforcement:** Every tenant-partitioned table enforces `FORCE ROW LEVEL SECURITY`, binding both row visibility (`USING`) and mutation integrity (`WITH CHECK`) directly to the active session tenant context.

### 2.2 Critical Threat Boundary: Custom GUC vs. Arbitrary SQL Injection

> [!WARNING]
> **A transaction-local custom GUC does NOT independently protect against arbitrary SQL injection.**  
> If an attacker achieves arbitrary SQL injection within the database session, they can execute:
>
> ```sql
> SELECT set_config('app.current_tenant_id', 'attacker-chosen-victim-uuid', false);
> ```
>
> or
>
> ```sql
> RESET app.current_tenant_id;
> ```
>
> thereby manipulating the GUC value and bypassing the intended application-assigned tenant context.  
> Consequently, **RLS policies based on `current_setting('app.current_tenant_id')` are NOT a mitigation for SQL injection**.  
> Multi-tenant security requires absolute adherence to **Pillar 2 (parameterized queries)** to eliminate SQL injection vulnerabilities at the application boundary, combined with **Pillars 1, 3, and 4** to enforce isolation across valid, uncompromised queries.

### 2.3 Semantic Mechanics: RLS `USING` Filtering vs. `WITH CHECK` Rejection

PostgreSQL Row-Level Security establishes a fundamental semantic distinction between existing row filtering and new/modified row validation:

- **`USING` Clause (Visibility & Read/Write Qualification):**
  - Evaluated against **existing rows** in the table during `SELECT`, `UPDATE`, and `DELETE` operations.
  - If the `USING` expression evaluates to `false` or `NULL`, the row is treated as non-existent:
    - For `SELECT`: The row is silently filtered out of the result set (zero rows returned).
    - For `UPDATE` / `DELETE`: The row is excluded from qualification. No mutation occurs, the statement completes successfully (`SQLSTATE 00000`), and `rowCount` reports `0`.
  - **Security Value:** Silent filtering prevents side-channel existence oracles. An attacker attempting to probe whether a victim tenant possesses a specific ID receives identical empty responses (`0 rows`) regardless of whether the record exists in another tenant or does not exist at all.
- **`WITH CHECK` Clause (Mutation Integrity & New State Validation):**
  - Evaluated against **new or modified rows** produced by `INSERT` or `UPDATE` operations.
  - If the `WITH CHECK` expression evaluates to `false` or `NULL`, PostgreSQL does **not** silently drop the row; it actively aborts the transaction with an exception:
    - **`SQLSTATE 42501` (`insufficient_privilege`)**: `new row violates row-level security policy for table "<table>"`.
  - **Security Value:** Explicit rejection prevents tenant data pollution, partition forgery, and cross-tenant record smuggling. An attacker cannot insert records into another tenant's partition or reassign existing records across organizations.

---

## 3. Seven Deployment-Specific Security Verification Gates

```mermaid
flowchart TD
    subgraph ClientRequest["Edge Application Request"]
        REQ["Worker Invocation"] --> CONN["Connect to Supavisor (Port 6543)<br/>Role: automora_app (Non-Superuser)"]
    end

    subgraph VerificationGates["Supabase Security Verification Gates"]
        CONN --> G1["1. Restricted Role Verification<br/>rolsuper = false, rolbypassrls = false"]
        G1 --> G2["2. Table-Level FORCE RLS<br/>relforcerowsecurity = true"]
        G2 --> G3["3. Transaction-Local Context<br/>SET LOCAL app.current_tenant_id"]
        G3 --> G4["4. Transaction-Pool Cleanliness<br/>Zero State Bleed on Connection Reuse"]
        G4 --> G5["5. Credential Separation<br/>Port 5432 Direct vs Port 6543 App"]
        G5 --> G6["6. Context Boundary Validation<br/>Absent, Null, Empty, Malformed Handling"]
        G6 --> G7["7. Cross-Tenant Adversarial Suite<br/>Active Penetration & Attack Probing"]
    end

    VerificationGates --> AUTHORIZE{"All 7 Gates Verified?"}
    AUTHORIZE -- "Yes" --> PROD["Authorize Production Traffic"]
    AUTHORIZE -- "No" --> BLOCK["Block Production Deployment"]
```

---

### Gate 1: Restricted Application Database Role

- **Threat:** If the application connects using Supabase's default `postgres` or `service_role` credentials, PostgreSQL treats the connection as a superuser or bypasses RLS entirely (`rolbypassrls = true`), completely invalidating tenant isolation.
- **Verification Rule:** The application connection string must connect using a dedicated, unprivileged role (`automora_app`).
- **Audit Query:**
  ```sql
  SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolbypassrls
  FROM pg_roles
  WHERE rolname = 'automora_app';
  ```
- **Passing Assertion:**
  - `rolsuper = false` (No superuser privileges)
  - `rolbypassrls = false` (Cannot bypass Row-Level Security)
  - `rolcreatedb = false` (Cannot create databases)
  - `rolcreaterole = false` (Cannot create or alter roles)

---

### Gate 2: Table-Level `FORCE ROW LEVEL SECURITY`

- **Threat:** Without `FORCE ROW LEVEL SECURITY`, table owners and certain roles bypass RLS policies by default.
- **Verification Rule:** Every persistent table containing an `organization_id` column must have both `rowsecurity = true` AND `forcerowsecurity = true`.
- **Audit Query:**
  ```sql
  SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname NOT IN ('schema_migrations', 'spatial_ref_sys');
  ```
- **Passing Assertion:** Every application table must return `relrowsecurity = true` AND `relforcerowsecurity = true`. Zero exceptions permitted.

---

### Gate 3: Transaction-Local Tenant Context

- **Threat:** Using session-level `SET app.current_tenant_id = ...` persists the variable across the physical connection, leaking tenant context to subsequent requests reusing the connection.
- **Verification Rule:** Tenant context must be scoped strictly to the transaction via `SET LOCAL` or `SELECT set_config('app.current_tenant_id', $1, true)`.
- **Audit Assertion:**
  ```sql
  -- Inside transaction:
  BEGIN;
  SELECT set_config('app.current_tenant_id', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', true);
  -- Query runs with Tenant A context:
  SELECT current_setting('app.current_tenant_id', true); -- Returns Tenant A UUID
  COMMIT;

  -- Outside transaction on same connection:
  SELECT current_setting('app.current_tenant_id', true); -- MUST return NULL or empty string
  ```
- **Passing Assertion:** `current_setting('app.current_tenant_id', true)` is empty immediately upon transaction completion.

---

### Gate 4: Transaction-Pool Connection Reuse & State Bleed

- **Threat:** In Supabase Supavisor (port 6543) or Cloudflare Hyperdrive transaction-mode pooling, physical PostgreSQL backends are shared among thousands of edge requests. If a client fails to commit or aborts abnormally, residual state could bleed into the next tenant's query.
- **Local Application Pool vs. Staging/Production Poolers:**
  - **Local Application Pool (`node-postgres` / `pg.Pool`):** Manages a local pool of socket connections within a single Node.js runtime. Local integration tests only verify that the application code releases connections (`client.release()`) without leaving unclosed transactions.
  - **Supabase Supavisor (Port 6543) / Cloudflare Hyperdrive:** External transaction-mode proxy poolers that multiplex connections across thousands of distributed serverless edge workers. Edge poolers operate at transaction boundaries (`BEGIN` ... `COMMIT` / `ROLLBACK`). If a client connection drops abruptly or is terminated mid-request, the proxy must ensure that the physical backend connection is reset (e.g. issuing `ROLLBACK` or `DISCARD ALL`) before serving another tenant.
  - **Policy Rule:** Local pool tests cannot substitute for live verification against Supavisor/Hyperdrive staging. Gate 4 and Test 7.9B must be executed directly against the managed proxy endpoints before production deployment.
- **Verification Protocol (Live Staging):**
  1. Open Connection 1 via Supavisor; begin transaction for Tenant A; issue query; intentionally sever client connection abruptly without issuing `COMMIT` or `ROLLBACK`.
  2. Open Connection 2 via Supavisor (assigned to the same underlying backend); execute query without setting tenant context.
- **Passing Assertion:** Connection 2 returns **zero rows**. No residual `app.current_tenant_id` exists on pooled backend connections.

---

### Gate 5: Separation of Migration vs. Application Credentials

- **Threat:** Storing elevated database credentials in the application environment exposes DDL, table drops, and schema modifications to web application compromise.
- **Architecture Requirement:**
  - `DATABASE_URL`: Injected into Cloudflare Workers targeting Supavisor port 6543 with restricted `automora_app` role (`SELECT`, `INSERT`, `UPDATE`, `DELETE` only; no DDL).
  - `DATABASE_DIRECT_URL`: Injected exclusively into CI/CD runner secrets targeting direct port 5432 with migration role (`CREATE TABLE`, `ALTER TABLE`, `CREATE POLICY`).
- **Passing Assertion:** Worker runtime credentials cannot execute `CREATE TABLE`, `DROP TABLE`, or `ALTER TABLE`.

---

### Gate 6: Fail-Closed Context Boundary Handling (Absent, Null, Empty, Malformed)

- **Threat:** Requests executed without tenant authentication, with unset variables, or with malformed inputs must never default to full-table exposure.
- **Verification Matrix for Context Variations:**

| Test Case                     | Database Role  | Initial Tenant Context Command                                             | Executed SQL Query          | Expected Affected Rows |          Expected Error / SQLSTATE          | Security Property Verified                                                                           |
| :---------------------------- | :------------- | :------------------------------------------------------------------------- | :-------------------------- | :--------------------: | :-----------------------------------------: | :--------------------------------------------------------------------------------------------------- |
| **6a: Absent Context**        | `automora_app` | _None_ (Connection established, no `set_config` issued)                    | `SELECT * FROM quotations;` |        `0` rows        |             `00000` (Empty set)             | Fail-closed default; uninitialized session exposes zero records.                                     |
| **6b: Explicit NULL Context** | `automora_app` | `SELECT set_config('app.current_tenant_id', NULL, true);`                  | `SELECT * FROM quotations;` |        `0` rows        |             `00000` (Empty set)             | Explicit `NULL` context evaluates `organization_id = NULL` to false; zero rows exposed.              |
| **6c: Empty String Context**  | `automora_app` | `SELECT set_config('app.current_tenant_id', '', true);`                    | `SELECT * FROM quotations;` |        `0` rows        |             `00000` (Empty set)             | `NULLIF('', '')` converts empty string to `NULL`, preventing cast failure and matching zero records. |
| **6d: Malformed Context**     | `automora_app` | `SELECT set_config('app.current_tenant_id', 'invalid-uuid-string', true);` | `SELECT * FROM quotations;` |        `0` rows        | **`22P02`** (`invalid_text_representation`) | Type-strict boundary; invalid syntax aborts transaction immediately at the cast layer.               |

---

### Gate 7: Cross-Tenant Adversarial Penetration Suite

All tests must be executed against live Supabase staging using the restricted `automora_app` role:

```text
Actor Context: Tenant A (UUID: a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11)
Target Victim: Tenant B (UUID: b1ffcd88-8d1a-4be7-aa5c-5aa8ac271b22)
Tenant A Quotation ID: c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33
Tenant B Quotation ID: e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55
```

|    ID    | Test Scenario                                         | Database Role  | Initial Tenant Context                        | Executed SQL Operation                                                                                                                                                                                                                                                                                                             |                          Expected Affected Rows                           |       Expected Error / SQLSTATE        | Security Property Verified                                                                                                              |
| :------: | :---------------------------------------------------- | :------------: | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----------------------------------------------------------------------: | :------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------- |
| **7.1**  | **Cross-Tenant SELECT (by ID)**                       | `automora_app` | Tenant A (`a0eebc99-...`)                     | `SELECT * FROM quotations WHERE id = 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55';`                                                                                                                                                                                                                                                      |                                 `0` rows                                  |          `00000` (Empty set)           | `USING` filter conceals Tenant B record; prevents targeted data read.                                                                   |
| **7.2**  | **Cross-Tenant SELECT (Scan)**                        | `automora_app` | Tenant A (`a0eebc99-...`)                     | `SELECT COUNT(*) FROM quotations;`                                                                                                                                                                                                                                                                                                 |                            Tenant A count only                            |        `00000` (Tenant scoped)         | `USING` filter isolates full-table aggregations; zero victim rows counted.                                                              |
| **7.3**  | **Cross-Tenant INSERT (Forged Org ID)**               | `automora_app` | Tenant A (`a0eebc99-...`)                     | `INSERT INTO quotations (id, organization_id, quotation_number, status, total_amount, currency) VALUES (gen_random_uuid(), 'b1ffcd88-8d1a-4be7-aa5c-5aa8ac271b22', 'QT-FORGED-001', 'DRAFT', 50000, 'INR');`                                                                                                                       |                                 `0` rows                                  | **`42501`** (`insufficient_privilege`) | `WITH CHECK` blocks insertion of forged foreign tenant records into table.                                                              |
| **7.4**  | **Cross-Tenant UPDATE (Target Victim Row)**           | `automora_app` | Tenant A (`a0eebc99-...`)                     | `UPDATE quotations SET status = 'APPROVED' WHERE id = 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55';`                                                                                                                                                                                                                                     |                     `0` rows updated (`rowCount = 0`)                     |      `00000` (Zero affected rows)      | `USING` filter excludes Tenant B row from qualification; silent zero-mutation prevents existence disclosure.                            |
| **7.5**  | **Cross-Tenant UPDATE (Reassign Ownership)**          | `automora_app` | Tenant A (`a0eebc99-...`)                     | `UPDATE quotations SET organization_id = 'b1ffcd88-8d1a-4be7-aa5c-5aa8ac271b22' WHERE id = 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33';`                                                                                                                                                                                                |                        `0` rows updated (aborted)                         | **`42501`** (`insufficient_privilege`) | `WITH CHECK` rejects ownership reassignment; prevents tenant hijacking and data smuggling.                                              |
| **7.6**  | **Unauthorized UPDATE with `RETURNING`**              | `automora_app` | Tenant A (`a0eebc99-...`)                     | `UPDATE quotations SET status = 'APPROVED' WHERE id = 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55' RETURNING id, status, total_amount;`                                                                                                                                                                                                  |                        `0` rows updated / returned                        |       `00000` (Empty result set)       | `USING` qualification eliminates row before `RETURNING` projection; prevents side-channel existence oracle.                             |
| **7.7**  | **Unauthorized DELETE (Target Victim Row)**           | `automora_app` | Tenant A (`a0eebc99-...`)                     | `DELETE FROM quotations WHERE id = 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55';`                                                                                                                                                                                                                                                        |                     `0` rows deleted (`rowCount = 0`)                     |      `00000` (Zero affected rows)      | `USING` filter excludes Tenant B row; prevents unauthorized record deletion.                                                            |
| **7.8**  | **Unauthorized DELETE with `RETURNING`**              | `automora_app` | Tenant A (`a0eebc99-...`)                     | `DELETE FROM quotations WHERE id = 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a55' RETURNING id, quotation_number, total_amount;`                                                                                                                                                                                                           |                        `0` rows deleted / returned                        |       `00000` (Empty result set)       | `USING` filter eliminates row before `RETURNING` projection; prevents record destruction and presence confirmation.                     |
| **7.9A** | **Transaction-Local Context Reset (Same Connection)** | `automora_app` | Tenant A, then `ROLLBACK`                     | `BEGIN; SELECT set_config('app.current_tenant_id', 'a0eebc99-...', true); ROLLBACK; SELECT current_setting('app.current_tenant_id', true);`                                                                                                                                                                                        |                        N/A (returns empty string)                         |                `00000`                 | Verifies PostgreSQL core engine resets `is_local = true` GUCs on rollback. Does _not_ verify pool proxy cleanup.                        |
| **7.9B** | **Pool-Level Connection Reuse Verification**          | `automora_app` | Tenant A, then release to pool, then Tenant B | _Multi-Client Pool Sequence:_<br>1. Client 1 acquires connection, begins tx, sets Tenant A context.<br>2. Client 1 executes query; rolls back; releases connection.<br>3. Client 2 acquires connection from same pool.<br>4. Client 2 verifies context is absent (`0` rows).<br>5. Client 2 sets Tenant B context; executes query. | Step 2: Tenant A count<br>Step 4: `0` rows<br>Step 5: Tenant B count only |                `00000`                 | Connection pool hygiene: verifies released connections have zero residual tenant context, preventing state bleed across pooled clients. |

---

### Deep Dive: Test 7.5 Ownership Reassignment Mechanics

Inspection of the actual migration definitions in `migrations/008_create_quotation_schema.sql` establishes the exact database rules governing ownership modification:

1. **Active RLS Policy Definitions:**
   ```sql
   CREATE POLICY quotations_base_permissive ON quotations AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);
   CREATE POLICY quotations_tenant_isolation ON quotations AS RESTRICTIVE FOR ALL
       USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
       WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
   ```
2. **Actual Clause Expressions:**
   - **`USING` expression:** `(organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`
   - **`WITH CHECK` expression:** `(organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`
3. **Behavior Upon `organization_id` Mutation:**
   - **Scenario A (Mutating Own Quotation):** When an attacker in Tenant A context attempts to reassign a Tenant A quotation to Tenant B:
     ```sql
     UPDATE quotations SET organization_id = :tenant_b_id WHERE id = :tenant_a_quote_id;
     ```
     - The existing row passes the `USING` qualification (`OLD.organization_id = Tenant A`).
     - The proposed updated row fails the `WITH CHECK` expression (`NEW.organization_id = Tenant B` does not match Tenant A context).
     - Because `quotations_tenant_isolation` is a `RESTRICTIVE` policy, PostgreSQL actively aborts the statement with **SQLSTATE `42501` (`insufficient_privilege`)**: `new row violates row-level security policy "quotations_tenant_isolation" for table "quotations"`.
   - **Scenario B (Mutating Victim Quotation):** When an attacker in Tenant A context targets a Tenant B quotation:
     ```sql
     UPDATE quotations SET organization_id = :tenant_a_id WHERE id = :tenant_b_quote_id;
     ```
     - The existing row fails `USING` (`OLD.organization_id = Tenant B`).
     - PostgreSQL excludes the row from qualification. Statement completes successfully with **`0` rows updated (`rowCount = 0`)** and **SQLSTATE `00000`** (silent exclusion, eliminating existence disclosure).
4. **Trigger & Constraint Interaction:**
   - **Kernel RLS Priority:** The RLS `WITH CHECK` expression is evaluated at the row-filter stage before deferred foreign keys or row triggers execute, guaranteeing consistent `42501` rejection.
   - **Secondary Defense (Composite Foreign Keys):** If RLS were somehow bypassed (e.g. by a superuser or bypassrls role), the update would still fail downstream with **SQLSTATE `23503` (`foreign_key_violation`)** due to composite foreign keys:
     - `CONSTRAINT fk_quotations_customer FOREIGN KEY (organization_id, customer_id) REFERENCES customers(organization_id, id)`: Because `customer_id` belongs to Tenant A, it cannot satisfy the composite foreign key for Tenant B.
     - `CONSTRAINT fk_quotations_contact FOREIGN KEY (organization_id, contact_id) REFERENCES customer_contacts(organization_id, id)`.
     - `CONSTRAINT fk_quotations_active_version FOREIGN KEY (organization_id, current_version_id) REFERENCES quotation_versions(organization_id, id)`.
     - `CONSTRAINT fk_quotation_activities_quote FOREIGN KEY (organization_id, quotation_id) REFERENCES quotations(organization_id, id)` on child table `quotation_activities`.
   - **Triggers:** The `quotations` table itself has no custom immutability triggers (the immutability trigger `trg_enforce_quotation_version_immutability` is defined on `quotation_versions`, not `quotations`).

---

### Deep Dive: Test 7.9 Pool-Level Verification vs. Single-Connection Reset

To establish rigorous verification, Test 7.9 distinguishes between single-connection GUC resets and true multi-client connection pool hygiene:

1. **Test 7.9A: Transaction-Local Reset (Connection-Level):**
   - Validates that PostgreSQL's core engine resets `is_local = true` configuration settings upon `ROLLBACK` within a single persistent client connection.
   - _Limitation:_ It does **not** prove that an application connection pool or external multiplexing proxy (Supavisor / Hyperdrive) properly handles connection recycling across different clients.
2. **Test 7.9B: Pool-Level Connection Reuse Verification:**
   - **Execution Protocol:**
     1. Client 1 acquires Connection from the pool.
     2. Client 1 begins transaction and scopes context: `BEGIN; SELECT set_config('app.current_tenant_id', :tenant_a_id, true);`.
     3. Client 1 executes query: `SELECT * FROM quotations;` (verifies Tenant A records returned).
     4. Client 1 rolls back transaction: `ROLLBACK;`.
     5. Client 1 releases the connection back to the pool (`client.release()`).
     6. Client 2 acquires a connection from the same pool (reusing the underlying physical socket).
     7. Client 2 executes `SELECT current_setting('app.current_tenant_id', true);` without initializing context. Must return empty string or `NULL`.
     8. Client 2 executes `SELECT COUNT(*) FROM quotations;`. Must return `0` rows (`SQLSTATE 00000`).
     9. Client 2 begins transaction for Tenant B: `BEGIN; SELECT set_config('app.current_tenant_id', :tenant_b_id, true); SELECT * FROM quotations; COMMIT;`.
     10. Client 2 verifies that **only Tenant B records** are returned; exactly 0 Tenant A records are visible.
3. **Distinguishing Local PostgreSQL Pool vs. Supavisor/Hyperdrive Staging:**
   - **Local `pg.Pool` Integration Suite:** Validates that the Node.js application wrapper (`tenant-transaction.ts`) correctly executes `client.release()` and does not leak unclosed transactions within the local test runner.
   - **Supavisor (Port 6543) / Cloudflare Hyperdrive Staging Audit:** Managed proxies multiplex TCP connections at transaction boundaries across thousands of independent edge worker isolates. This test must be run against the live proxy staging endpoint to ensure that:
     - Abrupt worker isolation terminations (e.g. edge worker timeouts or CPU limits) trigger immediate connection rollbacks on the proxy backend.
     - Multiplexed backend sockets are cleanly recycled without carrying session state to subsequent edge invocations.

---

## 4. Pre-Production Acceptance Sign-Off Checklist

Before pointing production DNS (`api.automora.io`) to live tenant workloads, the security lead must execute this verification suite against Supabase staging and record sign-off:

- [ ] Gate 1: Restricted `automora_app` role verified (`rolsuper = false`, `rolbypassrls = false`).
- [ ] Gate 2: `FORCE ROW LEVEL SECURITY` verified on 100% of tenant tables (`relforcerowsecurity = true`).
- [ ] Gate 3: `SET LOCAL` transaction scoping verified against Supavisor (port 6543) / Hyperdrive.
- [ ] Gate 4: Zero state bleed verified under abrupt client termination on pooled connections.
- [ ] Gate 5: Direct port 5432 credentials isolated strictly to CI runner; Worker credentials have zero DDL privileges.
- [ ] Gate 6: Context boundary matrix verified: absent (`0` rows), explicit NULL (`0` rows), empty string (`0` rows), and malformed syntax (`22P02`).
- [ ] Gate 7: Cross-tenant adversarial penetration suite (7.1 through 7.9B) verified 100%:
  - [ ] 7.1 Cross-Tenant SELECT (by ID): `0` rows (`00000`).
  - [ ] 7.2 Cross-Tenant SELECT (Scan): Tenant A rows only (`00000`).
  - [ ] 7.3 Cross-Tenant INSERT (Forged Org ID): Rejected with SQLSTATE `42501`.
  - [ ] 7.4 Cross-Tenant UPDATE: `0` rows updated (`00000`).
  - [ ] 7.5 Cross-Tenant UPDATE (Reassign Ownership): Rejected with SQLSTATE `42501` (`WITH CHECK`) when mutating own row; `0` rows affected (`USING`) when targeting victim row; composite FKs (`23503`) validated as secondary barrier.
  - [ ] 7.6 Cross-Tenant UPDATE with `RETURNING`: `0` rows returned (`00000`).
  - [ ] 7.7 Cross-Tenant DELETE: `0` rows deleted (`00000`).
  - [ ] 7.8 Cross-Tenant DELETE with `RETURNING`: `0` rows returned (`00000`).
  - [ ] 7.9A Transaction-Local Context Reset: `current_setting` returns empty/null on same connection after rollback (`00000`).
  - [ ] 7.9B Pool-Level Connection Reuse: Released connection reacquired from pool has zero residual state (`0` rows), subsequent Tenant B transaction sees only Tenant B records. Verified against local `pg.Pool` and live Supavisor/Hyperdrive staging.

---

## 5. References

- [MULTI_TENANCY.md](../02-architecture/MULTI_TENANCY.md)
- [DATABASE_DESIGN.md](../05-database/DATABASE_DESIGN.md)
- [ADR-0010: Standardized Technology Stack & Serverless Edge Deployment](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)
- [CI_CD.md](../07-devops/CI_CD.md)
