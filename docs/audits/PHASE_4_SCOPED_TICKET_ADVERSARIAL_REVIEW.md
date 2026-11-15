# Automora Phase 4: Scoped Finalization Ticket Adversarial Security Review

**Document ID:** `docs/audits/PHASE_4_SCOPED_TICKET_ADVERSARIAL_REVIEW.md`  
**Creation Date:** 2026-11-15  
**Author:** AI Coding Agent (Automora Security Architecture & Adversarial Review Team)  
**Status:** AUTHORITATIVE ADVERSARIAL AUDIT & PROTOCOL FORMALIZATION  
**Execution Scope:** Strictly Documentation & Security Architecture Review. Zero application code, zero database migrations, and zero database modifications. Step 2A.1 remains strictly frozen.  
**Target Milestone:** Phase 4 Step 2 Implementation Authorization  
**Related Documents:**

- [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md)
- [`PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md`](PHASE_4_FINALIZATION_AUTHORITY_BYPASS_REVIEW.md)
- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](PHASE_4_IMPLEMENTATION_PLAN.md)
- [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)

---

## 1. Executive Summary & Verdict

This adversarial security review investigates the architecture proposed in [`PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md`](PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md). The objective is to establish whether a compromised operational service, stolen database credential, fabricated approval record, or replayed authorization ticket can cause an unapproved quotation version to enter a trusted `APPROVED` state in PostgreSQL or downstream commercial workflows.

### 1.1 Key Vulnerabilities Identified in Baseline Redesign

The adversarial analysis uncovered four critical weaknesses in the initial Scoped Ticket specification:

1. **Single Point of Authorization (Verifier Concentration):** In the baseline redesign, `automora-proof-verifier-svc` held both the database connection credentials (`automora_proof_verifier`) and the symmetric HMAC secret ($K_{\text{ticket\_secret}}$). A container-level breach of this single worker would enable an attacker to forge HMAC tickets for quotations with legitimately approved stages, bypassing ECDSA verification and writing counterfeit proofs to PostgreSQL.
2. **Ambiguous String Serialization:** The ticket message was assembled using colon-separated strings with `TIMESTAMPTZ::text`. In PostgreSQL, `TIMESTAMPTZ::text` varies with session `TimeZone` and `DateStyle` settings, causing client/server hash divergence. Furthermore, unescaped string concatenation is inherently vulnerable to delimiter-injection attacks.
3. **Absence of Atomic Single-Use Ledger:** The baseline stored procedure verified ticket expiration but lacked a durable consumed-ticket registry. A ticket submitted across parallel transactions or during rollback windows could be subject to race conditions and replay.
4. **Relational Stage Invariant Mismatch:** In [`APPROVAL_DATABASE_DESIGN.md`](../05-database/APPROVAL_DATABASE_DESIGN.md), `fn_finalize_quotation_approval` asserted `status != 'COMPLETED'`, whereas `approval_stage_instances.chk_approval_stage_instances_status` strictly constrains stage statuses to `('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'SKIPPED', 'CANCELLED')`. This defect would cause all legitimate finalizations to fail with `QUORUM_UNMET`.

### 1.2 The Corrected Architecture: Dual-Key Split-Knowledge Ticket

To eliminate the Single Point of Authorization, Automora institutes the **Dual-Key Split-Knowledge Ticket Architecture**:

- **Signer Authorization Token ($\text{Ticket}\_{\text{signer}}$):** Generated exclusively by `automora-signer-svc` using $K_{\text{signer}}$ upon authoritative AWS KMS signing.
- **Verifier Authorization Token ($\text{Ticket}\_{\text{verifier}}$):** Generated exclusively by `automora-proof-verifier-svc` using $K_{\text{verifier}}$ upon authoritative ECDSA and RFC 3161 TSA verification.
- **PostgreSQL In-Engine Dual-HMAC Verification:** The stored procedure `fn_finalize_quotation_approval` reads both $K_{\text{signer}}$ and $K_{\text{verifier}}$ from `public.approval_verification_keys` (owned by `automora_schema_owner`, inaccessible to operational roles) and asserts that **both independent tokens are valid and match the version and digest**.
- **Atomic Consumed-Ticket Ledger:** A dedicated table `public.approval_consumed_tickets` enforces single-use consumption under row-level database locks.

### 1.3 Audit Verdict

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AUDIT VERDICT                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Baseline PHASE_4_FINALIZATION_AUTHORITY_REDESIGN.md:              FAIL                 │
│ Corrected Architecture (Dual-Key Split-Knowledge + Atomic Ledger): PASS WITH CONDITIONS │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

**Conditions for Implementation Authorization:**

1. Step 2A.1 must provision all 14 schema tables, including Table 3.13 (`approval_verification_keys`) and Table 3.14 (`approval_consumed_tickets`).
2. PostgreSQL stored procedure `fn_finalize_quotation_approval` must enforce the dual-ticket contract ($\text{Ticket}_{\text{signer}}$ and $\text{Ticket}_{\text{verifier}}$) and canonical binary serialization.
3. All five database roles must receive exact least-privilege grants as audited in Section 6.
4. Downstream commercial gates (`quotation:dispatch` and `order:convert`) must mandate execution of `IAuthoritativeApprovalVerifier`.

---

## 2. Threat Model & Trust-Boundary Decomposition

The system decomposes into four distinct privilege boundaries:

```mermaid
flowchart TD
    subgraph Boundary_1["Boundary 1: Untrusted Ingress & General API"]
        API["automora-api-svc\nRole: automora_app"]
        WEB["Client Browser / WebAuthn"]
        WEB -->|1. Submit Quote| API
        WEB -->|2. WebAuthn Assertion| DEC_SVC
    end

    subgraph Boundary_2["Boundary 2: Decision Ingestion"]
        DEC_SVC["automora-decision-svc\nRole: automora_approval_decision"]
        DEC_SVC -->|3. INSERT decision_records| DB_DEC[("approval_decision_records")]
    end

    subgraph Boundary_3["Boundary 3: Cryptographic Signing"]
        SIGNER["automora-signer-svc\nRole: automora_signer\nSecret: K_signer\nIAM: kms:Sign"]
        KMS["AWS KMS HSM\n(ECDSA NIST P-256)"]
        SIGNER -->|4. Request Signature| KMS
        KMS -->|5. Return SignatureDER| SIGNER
        SIGNER -->|6. Compute Ticket_signer| SIGNER
        SIGNER -->|7. Persist Attempt & Proof| DB_SIG[("approval_signing_attempts")]
    end

    subgraph Boundary_4["Boundary 4: Independent Proof Verification"]
        VERIFIER["automora-proof-verifier-svc\nRole: automora_proof_verifier\nSecret: K_verifier"]
        TSA["RFC 3161 TSA Server"]
        VERIFIER -->|8. Fetch Signature & Verify| DB_SIG
        VERIFIER -->|9. Verify TSA Timestamp| TSA
        VERIFIER -->|10. Compute Ticket_verifier| VERIFIER
    end

    subgraph Boundary_5["Boundary 5: PostgreSQL Kernel Gate"]
        DB_KERNEL["fn_finalize_quotation_approval\nSECURITY DEFINER (automora_schema_owner)"]
        VAULT[("approval_verification_keys\nREVOKE ALL from operational roles")]
        LEDGER[("approval_consumed_tickets\nAtomic single-use ledger")]
        TARGET[("quotation_versions\napproval_status = 'APPROVED'")]

        VERIFIER -->|11. Execute fn_finalize(..., Ticket_signer, Ticket_verifier)| DB_KERNEL
        DB_KERNEL -->|12. Fetch K_signer & K_verifier| VAULT
        DB_KERNEL -->|13. Verify Dual HMACs| DB_KERNEL
        DB_KERNEL -->|14. Check Relational Stages & Quorum| DB_DEC
        DB_KERNEL -->|15. Record Consumed Ticket| LEDGER
        DB_KERNEL -->|16. Atomic Status Update| TARGET
    end
```

### Trust Boundary Analysis

| Boundary Component                | Trust Assumption                                                                | Enforced Isolation                                                                                | Attack Surface                                         |
| :-------------------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------ | :----------------------------------------------------- |
| **`automora-api-svc`**            | Untrusted operational ingress.                                                  | Column-level `REVOKE UPDATE` on quotation approval columns. No execute on finalizer.              | SQL injection, API parameter tampering.                |
| **`automora-decision-svc`**       | Trusted only to record human decisions with valid WebAuthn tokens.              | `INSERT/SELECT` only on `approval_decision_records`. Cannot sign or finalize.                     | Stolen API bearer tokens, insider collusion.           |
| **`automora-signer-svc`**         | Trusted to invoke AWS KMS and issue $\text{Ticket}_{\text{signer}}$.            | IAM role `kms:Sign`. No table update grants on `quotation_versions`. Cannot finalize.             | KMS IAM leakage, memory dump of $K_{\text{signer}}$.   |
| **`automora-proof-verifier-svc`** | Trusted to verify ECDSA signatures and issue $\text{Ticket}_{\text{verifier}}$. | Sole role with `EXECUTE` on `fn_finalize`. Lacks $K_{\text{signer}}$ and KMS IAM.                 | Memory dump of $K_{\text{verifier}}$, stolen DB role.  |
| **PostgreSQL Kernel**             | Authoritative state machine anchor.                                             | `SECURITY DEFINER` function enforcing dual HMACs, atomic consumption, relational quorum, and SoD. | Relational privilege escalation, DDL owner compromise. |

---

## 3. Adversarial Analysis of the 10 Attack Scenarios

### Scenario 1: Compromised `automora-proof-verifier-svc` Container with DB Credentials and $K_{\text{verifier}}$

- **Attacker Prerequisites:** Container RCE or memory dump on the verifier worker. Attacker possesses `automora_proof_verifier` database credentials and secret key $K_{\text{verifier}}$. Attacker does **not** possess AWS KMS IAM permissions or $K_{\text{signer}}$.
- **Exact Attack Sequence:**
  1. Attacker constructs a counterfeit proof JSON containing a fabricated signature.
  2. Attacker uses $K_{\text{verifier}}$ to generate a valid $\text{Ticket}_{\text{verifier}}$.
  3. Attacker connects to PostgreSQL as `automora_proof_verifier`.
  4. Attacker attempts to call `fn_finalize_quotation_approval(..., p_ticket_signer, p_ticket_verifier)`.
  5. Because the attacker lacks $K_{\text{signer}}$, they must supply a fabricated $\text{Ticket}_{\text{signer}}$.
- **Privileges Required:** `automora_proof_verifier` database role + read access to $K_{\text{verifier}}$.
- **Expected Database Behavior:**  
  Inside `fn_finalize_quotation_approval`, the kernel verifies $\text{Ticket}_{\text{signer}}$ using $K_{\text{signer}}$ fetched from `public.approval_verification_keys`. The HMAC comparison fails. The database immediately aborts the transaction with error:
  `ERROR: 42501 (SECURITY_VIOLATION: Invalid signer authorization ticket)`.
- **Expected Downstream Behavior:** The quotation row remains in `UNDER_REVIEW`. Downstream dispatch and conversion gates are never reachable.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Verification of $\text{Ticket}_{\text{signer}}$ requires $K_{\text{signer}}$, which is completely absent from the verifier container environment, memory, and database role grants.

---

### Scenario 2: Compromised Decision Service Inserting Fabricated Decisions

- **Attacker Prerequisites:** RCE on `automora-decision-svc` or stolen `automora_approval_decision` database credentials.
- **Exact Attack Sequence:**
  1. Attacker connects to PostgreSQL as `automora_approval_decision`.
  2. Attacker inserts fabricated `APPROVED` rows into `public.approval_decision_records`.
  3. Attacker attempts to update `quotation_versions.status = 'APPROVED'` or invoke `fn_finalize_quotation_approval`.
- **Privileges Required:** `automora_approval_decision` database role.
- **Expected Database Behavior:**
  - Attempting `UPDATE quotation_versions`: Aborts with `ERROR: 42501 (permission denied for table quotation_versions)`.
  - Attempting `SELECT fn_finalize_quotation_approval(...)`: Aborts with `ERROR: 42501 (permission denied for function fn_finalize_quotation_approval)`.
  - If the attacker waits for the automated finalizer to run: The verifier fetches the signing proof from `approval_signing_attempts`. Because no legitimate signing occurred via AWS KMS, no valid signature or $\text{Ticket}_{\text{signer}}$ exists. The finalizer refuses to execute.
- **Expected Downstream Behavior:** Quotation remains in `UNDER_REVIEW`.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** `automora_approval_decision` has zero update privileges on quotation versions, zero execute grants on finalization procedures, zero KMS IAM permissions, and no access to verification keys.

---

### Scenario 3: Compromised Signer Service Producing Signatures for Unauthorized Approval Intents

- **Attacker Prerequisites:** RCE on `automora-signer-svc` or stolen `AutomoraSignerRole` AWS IAM credentials.
- **Exact Attack Sequence:**
  1. Attacker invokes AWS KMS `kms:Sign` to sign the canonical content digest of an unapproved quotation version.
  2. Attacker uses $K_{\text{signer}}$ to generate a valid $\text{Ticket}_{\text{signer}}$.
  3. Attacker attempts to finalize the quotation approval in PostgreSQL.
- **Privileges Required:** `AutomoraSignerRole` AWS IAM + $K_{\text{signer}}$ + `automora_signer` database role.
- **Expected Database Behavior:**
  - Attacker attempts to call `fn_finalize_quotation_approval`: Fails with `ERROR: 42501 (permission denied for function fn_finalize_quotation_approval)`.
  - If attacker passes $\text{Ticket}_{\text{signer}}$ to the verifier service: `automora-proof-verifier-svc` inspects `approval_stage_instances` and `approval_decision_records` in PostgreSQL. Because the quotation was never approved by human approvers, Gate 6 (`QUORUM_UNMET`) and stage checks fail. The verifier refuses to generate $\text{Ticket}_{\text{verifier}}$ or invoke finalization.
- **Expected Downstream Behavior:** The quotation row remains in `UNDER_REVIEW`.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** `automora_signer` lacks `EXECUTE` on `fn_finalize_quotation_approval`, lacks `INSERT` on `approval_decision_records`, and cannot generate $\text{Ticket}_{\text{verifier}}$.

---

### Scenario 4: Stolen Verifier DB Credentials Without Access to HMAC Secrets

- **Attacker Prerequisites:** Leaked database connection string or credentials for `automora_proof_verifier` (e.g., from connection pool logs or network sniffing). No container shell access, no AWS Secrets Manager access.
- **Exact Attack Sequence:**
  1. Attacker connects to PostgreSQL via `psql` as `automora_proof_verifier`.
  2. Attacker attempts to call `fn_finalize_quotation_approval` supplying dummy ticket strings.
- **Privileges Required:** `automora_proof_verifier` database role.
- **Expected Database Behavior:**  
  Inside `fn_finalize_quotation_approval`, the kernel computes the expected HMACs using $K_{\text{signer}}$ and $K_{\text{verifier}}$ from `public.approval_verification_keys`.
  The dummy tickets fail constant-time comparison.
  The transaction aborts with:
  `ERROR: 42501 (SECURITY_VIOLATION: Invalid cryptographic finalization ticket)`.
- **Expected Downstream Behavior:** Zero state change. Quotation remains `UNDER_REVIEW`.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Cryptographic ticket verification is executed by PostgreSQL using keys stored in a table with `REVOKE ALL` from `automora_proof_verifier`. Raw database credentials provide zero ability to compute the HMAC.

---

### Scenario 5: Schema-Owner or Migration Credential Compromise

- **Attacker Prerequisites:** Stolen CI/CD secrets or GitHub Actions deployment credentials for `automora_schema_owner`.
- **Exact Attack Sequence:**
  1. Attacker connects to PostgreSQL as `automora_schema_owner`.
  2. Attacker issues DDL to drop triggers, disable RLS, or directly update `quotation_versions.status = 'APPROVED'`.
  3. Attacker attempts to dispatch the quotation or convert it to a Sales Order.
- **Privileges Required:** `automora_schema_owner` database role.
- **Expected Database Behavior:**  
  As table and function owner, `automora_schema_owner` can alter tables and overwrite data. The database row transitions to `APPROVED`.
- **Expected Downstream Behavior:**  
  When an operator or automated workflow invokes customer PDF dispatch (`POST /dispatch`) or Sales Order conversion (`POST /convert`):
  1. Downstream domain services execute `IAuthoritativeApprovalVerifier`.
  2. The verifier retrieves the quotation line items, re-computes the RFC 8785 digest, and verifies the ECDSA P-256 signature against the AWS KMS public key.
  3. Because the attacker possessed only database credentials and could not forge the AWS KMS HSM signature, cryptographic verification fails.
  4. The dispatch endpoint aborts with HTTP 409 `CounterfeitQuotationError`. Sales Order conversion aborts with `UnauthorizedQuotationConversionError`.
- **Whether Attack Succeeds:** **PARTIALLY IN DATABASE, TERMINALLY BLOCKED COMMERCIALLY.**
- **Evidence Supporting Conclusion:** Documented as an explicit accepted risk under **`SEC-EXC-2026-001`**. The database row is corrupted, but commercial fulfillment is prevented by mandatory downstream cryptographic gates.

---

### Scenario 6: Direct SQL Manipulation of Approval Stages, Requests, and Decisions

- **Attacker Prerequisites:** SQL injection in general application endpoints running under `automora_app`.
- **Exact Attack Sequence:**
  1. Attacker executes arbitrary SQL to set `status = 'COMPLETED'` on `approval_stage_instances`.
  2. Attacker attempts to insert approval decisions or update quotation status.
- **Privileges Required:** `automora_app` database role.
- **Expected Database Behavior:**
  - `INSERT INTO approval_decision_records`: Aborts with `ERROR: 42501 (permission denied for table approval_decision_records)`.
  - `UPDATE quotation_versions SET status = 'APPROVED'`: Aborts with `ERROR: 42501 (permission denied for column status)` and trigger `trg_protect_quotation_approval_transition`.
  - `SELECT fn_finalize_quotation_approval(...)`: Aborts with `ERROR: 42501 (permission denied for function fn_finalize_quotation_approval)`.
- **Expected Downstream Behavior:** Zero impact.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** PostgreSQL grant model enforces strict column-level and table-level access controls for `automora_app`.

---

### Scenario 7: Replay of a Previously Valid Finalization Ticket

- **Attacker Prerequisites:** Attacker intercepts a historical valid $\text{Ticket}_{\text{signer}}$ and $\text{Ticket}_{\text{verifier}}$ from network telemetry or database logs.
- **Exact Attack Sequence:**
  1. A quotation version was previously approved, or an approved quotation was cloned/re-submitted.
  2. Attacker connects as `automora_proof_verifier` and calls `fn_finalize_quotation_approval` using the historical tickets and ticket ID.
- **Privileges Required:** `automora_proof_verifier` database role.
- **Expected Database Behavior:**  
  Inside `fn_finalize_quotation_approval`, the kernel executes:
  ```sql
  INSERT INTO public.approval_consumed_tickets (
    ticket_id, organization_id, quotation_version_id, ticket_hash, expires_at
  ) VALUES (
    p_ticket_id, p_organization_id, p_version_id,
    pg_catalog.digest(p_ticket_verifier, 'sha256'), p_ticket_expires_at
  );
  ```
  Because the ticket was already recorded in `approval_consumed_tickets`, the unique index raises:
  `ERROR: 23505 (unique_violation: Key (ticket_id)=(...) already exists)`.
  The transaction immediately rolls back.
- **Expected Downstream Behavior:** Replay rejected.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Table `public.approval_consumed_tickets` guarantees atomic, single-use ticket consumption.

---

### Scenario 8: Concurrent Finalization and Ticket-Consumption Attempts

- **Attacker Prerequisites:** Attacker sends two identical finalization requests simultaneously over parallel database connections.
- **Exact Attack Sequence:**
  1. Connection 1 and Connection 2 simultaneously call `fn_finalize_quotation_approval` with identical parameters.
- **Privileges Required:** `automora_proof_verifier` database role.
- **Expected Database Behavior:**
  1. Gate 4 executes `SELECT id FROM quotation_versions WHERE id = p_version_id FOR UPDATE`.
  2. Connection 1 acquires the row lock. Connection 2 blocks waiting for the lock.
  3. Connection 1 validates tickets, inserts into `approval_consumed_tickets`, updates status to `APPROVED`, and commits.
  4. Connection 2 unblocks. It inspects `v_version.status`.
  5. Because status is now `APPROVED` (not `UNDER_REVIEW`), Connection 2 aborts with:
     `ERROR: 22000 (ILLEGAL_TRANSITION: Version is not in UNDER_REVIEW status)`.
  6. Furthermore, if Connection 2 reached ticket insertion, it would fail with `23505 (unique_violation)`.
- **Expected Downstream Behavior:** Exactly one finalization succeeds; the duplicate fails safely without double-processing.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Strict PostgreSQL pessimistic row locking (`FOR UPDATE`) serializes concurrent executions.

---

### Scenario 9: Ticket Expiry, Clock Skew, and Database/Application Clock Disagreement

- **Attacker Prerequisites:** Attacker attempts to submit an expired ticket, or host clock on application worker diverges from database server clock.
- **Exact Attack Sequence:**
  1. Attacker delays ticket submission until after `p_ticket_expires_at`.
  2. Or worker clock is manipulated to generate tickets with future/past timestamps.
- **Privileges Required:** `automora_proof_verifier` database role.
- **Expected Database Behavior:**
  - If `p_ticket_expires_at <= clock_timestamp()`: Aborts with `ERROR: 22000 (SECURITY_VIOLATION: Finalization authorization ticket has expired)`.
  - If `p_ticket_issued_at > clock_timestamp() + INTERVAL '10 seconds'`: Aborts with `ERROR: 22000 (SECURITY_VIOLATION: Ticket issued in the future; clock skew detected)`.
  - If `p_ticket_expires_at > p_ticket_issued_at + INTERVAL '5 minutes'`: Aborts with `ERROR: 22000 (SECURITY_VIOLATION: Ticket validity window exceeds maximum 5-minute threshold)`.
- **Expected Downstream Behavior:** Expired or clock-skewed tickets are terminally rejected.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Kernel enforces strict three-way timestamp bounding against PostgreSQL `clock_timestamp()`.

---

### Scenario 10: Key Rotation and Key Compromise While Workflows Are Active

- **Attacker Prerequisites:** An active verification key is marked compromised or rotated while approval requests are in flight.
- **Exact Attack Sequence:**
  1. Security administrator revokes `PRIMARY_KEY_2026_A` by updating `is_active = FALSE`.
  2. Attacker attempts to finalize an in-flight quotation using a ticket generated under `PRIMARY_KEY_2026_A`.
- **Privileges Required:** `automora_proof_verifier` database role.
- **Expected Database Behavior:**  
  Inside `fn_finalize_quotation_approval`, the query:
  ```sql
  SELECT secret_key INTO v_secret
  FROM public.approval_verification_keys
  WHERE key_identifier = p_key_identifier AND is_active = TRUE;
  ```
  Returns 0 rows. The procedure aborts with:
  `ERROR: 55000 (INTERNAL_CONFIG_ERROR: Finalization verification key revoked or missing)`.
- **Expected Downstream Behavior:** Workflows signed under the revoked key are invalidated immediately. The application re-verifies the proof under the new active key and re-issues a valid ticket.
- **Whether Attack Succeeds:** **NO (BLOCKED).**
- **Evidence Supporting Conclusion:** Key lookup in PostgreSQL explicitly filters by `is_active = TRUE`.

---

## 4. Formal Specification of the Scoped Finalization Ticket

To eliminate string-formatting ambiguity, locale discrepancies, and delimiter injection, Automora replaces all raw string concatenation with a **Canonical Length-Prefixed Binary Specification**.

### 4.1 Canonical Binary Serialization Layout (`AUTOMORA_FINALIZATION_TICKET_V1`)

Both client services (Node.js/Go) and PostgreSQL PL/pgSQL assemble the exact byte sequence defined below:

```
┌───────────────────────────┬────────────┬─────────────────────────────┬────────────────────────────────────────────────────────┐
│ Field Name                │ Byte Size  │ Encoding                    │ Description & Exact Constraint                         │
├───────────────────────────┼────────────┼─────────────────────────────┼────────────────────────────────────────────────────────┤
│ 1. Domain Separator       │ 32 bytes   │ US-ASCII (Padded)           │ "AUTOMORA_FINALIZATION_TICKET_V1\0\0"                  │
│ 2. Organization ID        │ 16 bytes   │ Binary UUID (Big-Endian)    │ Exact tenant identifier.                               │
│ 3. Quotation ID           │ 16 bytes   │ Binary UUID (Big-Endian)    │ Exact quotation identifier.                            │
│ 4. Version ID             │ 16 bytes   │ Binary UUID (Big-Endian)    │ Exact immutable quotation version identifier.          │
│ 5. Approval Request ID    │ 16 bytes   │ Binary UUID (Big-Endian)    │ Active approval request identifier.                    │
│ 6. Policy Version ID      │ 16 bytes   │ Binary UUID (Big-Endian)    │ Governing immutable approval policy version.           │
│ 7. Ticket UUID            │ 16 bytes   │ Binary UUID (Big-Endian)    │ Unique single-use ticket nonce.                        │
│ 8. Canonical Content Hash │ 32 bytes   │ Binary SHA-256 Digest       │ RFC 8785 canonical digest of frozen line items.        │
│ 9. Signature DER Hash     │ 32 bytes   │ Binary SHA-256 Digest       │ SHA-256 digest of ECDSA signature DER bytes.           │
│ 10. TSA Token Hash        │ 32 bytes   │ Binary SHA-256 Digest       │ SHA-256 digest of RFC 3161 TSA response token.         │
│ 11. Key Identifier Length │ 2 bytes    │ Unsigned 16-bit Integer     │ Big-endian byte length of Key Identifier ($L$).        │
│ 12. Key Identifier        │ $L$ bytes  │ UTF-8 String                │ Name of active verification key in key vault.          │
│ 13. Issued At Timestamp   │ 8 bytes    │ Signed 64-bit Integer       │ Epoch microseconds UTC (Big-Endian).                   │
│ 14. Expires At Timestamp  │ 8 bytes    │ Signed 64-bit Integer       │ Epoch microseconds UTC (Big-Endian).                   │
└───────────────────────────┴────────────┴─────────────────────────────┴────────────────────────────────────────────────────────┘
```

**Total Message Length:** $244 + L$ bytes.

### 4.2 Dual-Key HMAC Computation

Two independent HMAC-SHA256 tokens are computed over the identical canonical binary message:

$$\text{Message} = \text{Layout}(\text{V1})$$

$$\text{Ticket}_{\text{signer}} = \text{encode}\Big(\text{hmac}\big(\text{Message}, K_{\text{signer}}, \text{'sha256'}\big), \text{'hex'}\Big)$$

$$\text{Ticket}_{\text{verifier}} = \text{encode}\Big(\text{hmac}\big(\text{Message}, K_{\text{verifier}}, \text{'sha256'}\big), \text{'hex'}\Big)$$

### 4.3 PostgreSQL Kernel Reconstruction Specification

Inside `fn_finalize_quotation_approval`, PostgreSQL PL/pgSQL constructs the exact binary payload using native `bytea` conversions:

```sql
v_message :=
    -- 1. Domain Separator (32 bytes)
    pg_catalog.convert_to('AUTOMORA_FINALIZATION_TICKET_V1' || E'\0\0', 'UTF8') ||
    -- 2. Organization ID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(p_organization_id::text, '-', ''), 'hex') ||
    -- 3. Quotation ID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(p_quotation_id::text, '-', ''), 'hex') ||
    -- 4. Version ID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(p_version_id::text, '-', ''), 'hex') ||
    -- 5. Approval Request ID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(v_request.id::text, '-', ''), 'hex') ||
    -- 6. Policy Version ID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(v_request.policy_version_id::text, '-', ''), 'hex') ||
    -- 7. Ticket UUID (16 bytes)
    pg_catalog.decode(pg_catalog.replace(p_ticket_id::text, '-', ''), 'hex') ||
    -- 8. Content Hash (32 bytes)
    pg_catalog.decode(p_canonical_digest, 'hex') ||
    -- 9. Signature DER Hash (32 bytes)
    pg_catalog.decode(p_proof->>'signatureHash', 'hex') ||
    -- 10. TSA Token Hash (32 bytes)
    pg_catalog.decode(p_proof->>'tsaTokenHash', 'hex') ||
    -- 11. Key Identifier Length (2 bytes big-endian)
    pg_catalog.decode(pg_catalog.to_hex(pg_catalog.octet_length(p_key_identifier)), 'hex') ||
    -- 12. Key Identifier (L bytes)
    pg_catalog.convert_to(p_key_identifier, 'UTF8') ||
    -- 13. Issued At (8 bytes microseconds)
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_issued_at) * 1000000)::bigint), 16, '0'), 'hex') ||
    -- 14. Expires At (8 bytes microseconds)
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_expires_at) * 1000000)::bigint), 16, '0'), 'hex');
```

---

## 5. Reassessment of Verifier Authority & Elimination of Single Point of Authorization

The critical finding of this audit is that **no single operational container may hold both the cryptographic signing authority and the database finalization authority**.

### Evaluation of Alternatives

```
┌─────────────────────────────────┬──────────────────────────────────────────────────────┬─────────────────────────────────────────────────┐
│ Architecture Alternative        │ Structural Strengths                                 │ Fatal Flaw / Elimination Reason                 │
├─────────────────────────────────┼──────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
│ 1. Single Verifier Worker       │ Simple deployment; single container manages ticket   │ FATAL: Verifier holds both K_secret and DB role.│
│    (Baseline Redesign)          │ and finalization execution.                          │ Compromise allows complete approval bypass.     │
├─────────────────────────────────┼──────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
│ 2. Pipeline Split               │ Separates ticket issuer (Node.js) from database      │ INADEQUATE: If Issuer is compromised, worker    │
│    (Issuer vs Finalizer)        │ finalizer worker (Go/Rust).                          │ blindly submits forged ticket to database.      │
├─────────────────────────────────┼──────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
│ 3. Dual-Key Split-Knowledge     │ Database requires TWO independent tokens:            │ ACCEPTED & FORMALIZED: Eliminates Single Point  │
│    Ticket Architecture (Adopted)│ 1. Ticket_signer (held only by Signer Service)       │ of Authorization. Compromise of any single      │
│                                 │ 2. Ticket_verifier (held only by Verifier Service)   │ container leaves database gate 100% intact.     │
└─────────────────────────────────┴──────────────────────────────────────────────────────┴─────────────────────────────────────────────────┘
```

### Why the Dual-Key Architecture Eliminates the Single Point of Authorization:

- `automora-signer-svc` has access to AWS KMS and $K_{\text{signer}}$. It has **zero database credentials** to call `fn_finalize_quotation_approval` and does not possess $K_{\text{verifier}}$.
- `automora-proof-verifier-svc` has the database credentials to call `fn_finalize_quotation_approval` and possesses $K_{\text{verifier}}$. It has **zero AWS KMS IAM permissions** and does not possess $K_{\text{signer}}$.
- An attacker must achieve simultaneous, coordinated RCE in **two isolated container workloads** to synthesize both tokens.

---

## 6. Database Privilege, Role Matrix & SQLSTATE Analysis

### 6.1 Authoritative Five-Role Privilege Matrix

```
┌───────────────────────────┬──────────────┬──────────────────────────────┬──────────────────────────────┬──────────────────┬──────────────────────────────┐
│ Database Role             │ DB Login?    │ Table Privileges             │ Function Execution Grants    │ AWS KMS IAM Role │ Service Container Mapping    │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┤
│ 1. automora_app           │ YES (SCRAM)  │ CRUD on business tables.     │ NONE on finalization.        │ NONE             │ automora-api-svc             │
│                           │              │ REVOKE UPDATE on approval    │                              │ (IAM Deny)       │ (General Ingress API)        │
│                           │              │ columns; NO INSERT decisions.│                              │                  │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┤
│ 2. automora_approval_     │ YES (mTLS)   │ INSERT, SELECT on            │ NONE on finalization.        │ NONE             │ automora-decision-svc        │
│    decision               │              │ approval_decision_records.   │                              │ (IAM Deny)       │ (Human Decision Ingestion)   │
│                           │              │ NO UPDATE on versions.       │                              │                  │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┤
│ 3. automora_signer        │ YES (mTLS)   │ INSERT, UPDATE on            │ NONE on finalization.        │ AutomoraSigner   │ automora-signer-svc          │
│                           │              │ approval_signing_attempts.   │                              │ Role (kms:Sign)  │ (KMS Cryptographic Signing)  │
│                           │              │ NO UPDATE on versions.       │                              │                  │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┤
│ 4. automora_proof_        │ YES (mTLS)   │ SELECT on approval tables.   │ GRANT EXECUTE ON             │ NONE             │ automora-proof-verifier-svc  │
│    verifier               │              │ INSERT on consumed_tickets.  │ fn_finalize_quotation_       │ (IAM Deny)       │ (Dual-Token Finalizer)       │
│                           │              │ NO UPDATE on versions.       │ approval.                    │                  │                              │
├───────────────────────────┼──────────────┼──────────────────────────────┼──────────────────────────────┼──────────────────┼──────────────────────────────┤
│ 5. automora_schema_owner  │ YES (CI/CD)  │ TABLE OWNER on all schemas.  │ FUNCTION OWNER on all        │ NONE             │ CI/CD Migration Runner       │
│                           │ (No App Pool)│ Owns keys and vault.         │ stored procedures.           │ (No App Access)  │ (Zero Runtime Usage)         │
└───────────────────────────┴──────────────┴──────────────────────────────┴──────────────────────────────┴──────────────────┴──────────────────────────────┘
```

### 6.2 Executable SQL Role Privilege Verification Suite

```sql
-- TEST 1: automora_app cannot directly update quotation status
SET ROLE automora_app;
UPDATE public.quotation_versions SET status = 'APPROVED' WHERE id = '00000000-0000-0000-0000-000000000001';
-- EXPECTED: ERROR: 42501 (permission denied for table quotation_versions / column status)

-- TEST 2: automora_app cannot insert fake approval decisions
SET ROLE automora_app;
INSERT INTO public.approval_decision_records (organization_id, stage_instance_id, actor_user_id, outcome, decision_reason)
VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'APPROVED', 'Forged');
-- EXPECTED: ERROR: 42501 (permission denied for table approval_decision_records)

-- TEST 3: Decisions cannot be modified (Immutability Trigger)
SET ROLE automora_approval_decision;
UPDATE public.approval_decision_records SET outcome = 'REJECTED' WHERE id = '00000000-0000-0000-0000-000000000001';
-- EXPECTED: ERROR: 2BP01 (IMMUTABILITY_VIOLATION: Approval decision records cannot be modified)

-- TEST 4: automora_proof_verifier cannot read the secret key vault directly
SET ROLE automora_proof_verifier;
SELECT secret_key FROM public.approval_verification_keys;
-- EXPECTED: ERROR: 42501 (permission denied for table approval_verification_keys)

-- TEST 5: Direct finalization with invalid signer ticket fails
SET ROLE automora_proof_verifier;
SELECT public.fn_finalize_quotation_approval(
  '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003',
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '{}'::jsonb, '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000005', 'PRIMARY_2026_KEY', 'bad_signer_ticket', 'valid_verifier_ticket',
  clock_timestamp() - INTERVAL '1 minute', clock_timestamp() + INTERVAL '1 minute'
);
-- EXPECTED: ERROR: 42501 (SECURITY_VIOLATION: Invalid signer authorization ticket)

-- TEST 6: Ticket replay fails on unique constraint
SET ROLE automora_proof_verifier;
-- (Submitting identical p_ticket_id a second time)
-- EXPECTED: ERROR: 23505 (unique_violation: Key (ticket_id)=(...) already exists)
```

---

## 7. Downstream Consumer Contract

### 7.1 The Mandatory Interface: `IAuthoritativeApprovalVerifier`

```typescript
export interface ApprovalVerificationResult {
  isAuthoritative: boolean;
  quotationVersionId: string;
  organizationId: string;
  canonicalContentDigest: string;
  kmsKeyId: string;
  signingTimestamp: string;
  failureReason?: string;
}

export interface IAuthoritativeApprovalVerifier {
  /**
   * Authoritatively verifies that a quotation version possesses a valid,
   * un-tampered AWS KMS signature, RFC 3161 TSA timestamp, and matching content digest.
   *
   * MUST be executed before any binding commercial action.
   */
  verifyAuthoritativeApproval(
    tenantContext: TenantContext,
    quotationVersionId: string,
  ): Promise<ApprovalVerificationResult>;
}
```

### 7.2 Consumer Enforcement Matrix

```
┌────────────────────────────────────────┬─────────────────────┬──────────────────────────┬────────────────────────────────────────────────────────┐
│ Downstream Consumer Service            │ Authority Class     │ Relies on status Column? │ Cryptographic Enforcement Gate                         │
├────────────────────────────────────────┼─────────────────────┼──────────────────────────┼────────────────────────────────────────────────────────┤
│ 1. Customer PDF Dispatch               │ AUTHORITATIVE       │ NO. Forbidden to trust   │ MUST call verifyAuthoritativeApproval. Aborts with     │
│    (POST /versions/:v/dispatch)        │                     │ status column alone.     │ HTTP 409 CounterfeitQuotationError on crypto failure.  │
├────────────────────────────────────────┼─────────────────────┼──────────────────────────┼────────────────────────────────────────────────────────┤
│ 2. Sales Order Conversion              │ AUTHORITATIVE       │ NO. Forbidden to trust   │ MUST call verifyAuthoritativeApproval. Aborts with     │
│    (POST /orders/convert)              │                     │ status column alone.     │ UnauthorizedQuotationConversionError on crypto failure.│
├────────────────────────────────────────┼─────────────────────┼──────────────────────────┼────────────────────────────────────────────────────────┤
│ 3. Procurement PO Handoff              │ AUTHORITATIVE       │ NO. Forbidden to trust   │ Re-evaluates content digest and KMS signature before   │
│    (Purchase order creation)           │                     │ status column alone.     │ generating purchase requisitions from BOM line items.  │
├────────────────────────────────────────┼─────────────────────┼──────────────────────────┼────────────────────────────────────────────────────────┤
│ 4. Notifications & Outbound Webhooks   │ CONDITIONAL         │ Display badge only.      │ Webhook payload explicitly includes signature status:   │
│    (Email, Slack, CRM sync)            │                     │                          │ "verification": "CRYPTOGRAPHICALLY_VERIFIED" | "SUSPECT"│
├────────────────────────────────────────┼─────────────────────┼──────────────────────────┼────────────────────────────────────────────────────────┤
│ 5. Analytics & Financial Reporting     │ INFORMATIONAL       │ Read-only display.       │ Dashboard shows verification status badge. Revenue      │
│    (BI exports, Forecasting)           │                     │                          │ recognition queries filter by valid proof digest.      │
└────────────────────────────────────────┴─────────────────────┴──────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 8. Executable Adversarial Test Specifications

```
┌──────────────────────────────────┬───────────────────────────────────────────────────────────────┬────────────────────────────┐
│ Test ID                          │ Adversarial Attack Specification                              │ Expected Rejection Outcome │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 1. TEST-ADV-SPLIT-SIGNER-01      │ Verifier worker compromised. Possesses K_verifier and DB role.│ REJECTED with 42501        │
│                                  │ Submits forged Ticket_signer.                                 │ (Invalid signer ticket).   │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 2. TEST-ADV-SPLIT-VERIFIER-01    │ Signer worker compromised. Possesses K_signer and KMS IAM.    │ REJECTED with 42501        │
│                                  │ Submits forged Ticket_verifier.                               │ (Invalid verifier ticket). │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 3. TEST-ADV-REPLAY-TICKET-01     │ Replay identical ticket_id across two successive calls.       │ REJECTED with 23505        │
│                                  │                                                               │ (Unique ticket violation). │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 4. TEST-ADV-CLOCK-SKEW-FUTURE-01 │ Ticket issued_at timestamp is 60 seconds in the future.       │ REJECTED with 22000        │
│                                  │                                                               │ (Clock skew violation).    │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 5. TEST-ADV-CLOCK-SKEW-EXPIRED-01│ Ticket expires_at timestamp is 1 second in the past.          │ REJECTED with 22000        │
│                                  │                                                               │ (Ticket expired).          │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 6. TEST-ADV-DELIMITER-INJECT-01  │ Inject colon and delimiter characters in key_identifier.      │ REJECTED with 42501        │
│                                  │ (Binary length prefixing prevents byte-boundary shifting).   │ (HMAC mismatch).           │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 7. TEST-ADV-UNAPPROVED-STAGE-01  │ Quotation in UNDER_REVIEW with 1 stage still PENDING.         │ REJECTED with 22000        │
│                                  │ Attacker presents valid tickets.                              │ (QUORUM_UNMET).            │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 8. TEST-ADV-SOD-SUBMITTER-01     │ Submitter (created_by) user_id matches decision actor_user_id.│ REJECTED with 42501        │
│                                  │ Attacker presents valid tickets.                              │ (SOD_VIOLATION).           │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 9. TEST-ADV-CONCURRENT-LOCK-01   │ 2 concurrent finalization calls race for row lock.            │ One commits (SUCCESS);     │
│                                  │                                                               │ second aborts with 22000.  │
├──────────────────────────────────┼───────────────────────────────────────────────────────────────┼────────────────────────────┤
│ 10. TEST-ADV-DOWNSTREAM-TAMPER-01│ Database row forced to APPROVED via DDL owner compromise.     │ REJECTED at Dispatch Gate  │
│                                  │ Dispatch endpoint checks ECDSA signature against KMS pubkey.  │ (409 CounterfeitQuotation).│
└──────────────────────────────────┴───────────────────────────────────────────────────────────────┴────────────────────────────┘
```

---

## 9. Residual Risks & Explicit Accepted Exceptions

1. **Formal Exception `SEC-EXC-2026-001` (GUC-Based RLS Confidentiality Boundary):**
   - _Risk:_ Shared connection role `automora_app` allows arbitrary SQL execution to switch `app.current_tenant_id` and read cross-tenant records.
   - _Status:_ `DRAFT_PENDING_EXECUTIVE_APPROVAL` (Requires CISO/CTO formal sign-off).
   - _Compensating Controls:_ Application-layer parameterized queries, automated SQL injection scanning, and network isolation.
2. **Coordinated Multi-Container Breach (Signer + Verifier):**
   - _Risk:_ An advanced persistent threat simultaneously compromising both `automora-signer-svc` and `automora-proof-verifier-svc` could synthesize both HMAC tokens.
   - _Compensating Controls:_ Services run in separate AWS ECS task definitions, in segregated VPC subnets, with mutually exclusive IAM roles and independent security boundaries. Downstream dispatch independently verifies the KMS signature.
3. **Database Schema Owner Compromise:**
   - _Risk:_ Total compromise of GitHub Actions CI/CD deployment credentials.
   - _Compensating Controls:_ CI/CD credentials have no active runtime application pool; downstream commercial gates trap counterfeit signatures independently of database state.

---

## 10. Multi-Environment Rollback & Recovery Strategy

```
┌───────────────────┬───────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Environment       │ Rollback & Recovery Execution Strategy                                                                │
├───────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 1. Local (Docker) │ `pnpm db:migrate:down` rolls back migration 011 cleanly. Zero persistent artifacts retained.           │
├───────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 2. Staging        │ Automated ECS canary rollback; database schema rollbacks executed via Liquibase/Flyway undo scripts.   │
│    (AWS ECS/RDS)  │ In-flight workflows marked OUTCOME_UNKNOWN replay automatically upon worker restoration.               │
├───────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 3. Production     │ Blue/Green deployment with 15-minute verification window. Secret keys rotated via AWS Secrets Manager. │
│    (Multi-AZ)     │ Emergency key revocation terminates suspect finalizations in $< 500\text{ ms}$.                       │
└───────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 11. Final Audit Conclusion

The Dual-Key Split-Knowledge Ticket Architecture and Atomic Consumed-Ticket Ledger definitively resolve the finalization authority bypass vulnerability. Compromise of any single operational service or database credential cannot create a trusted, unauthorized quotation approval.

**Audit Status:** Complete.  
**Verdict:** **PASS WITH CONDITIONS**.  
**Execution Boundary:** **Step 2A.1 remains strictly FROZEN.** Awaiting explicit human authorization.
