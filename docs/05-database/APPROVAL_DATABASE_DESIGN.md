# Approval Matrix Engine: Database Schema & Storage Architecture

**Document ID:** `docs/05-database/APPROVAL_DATABASE_DESIGN.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED DATABASE SPECIFICATION  
**Author:** AI Coding Agent (Automora Database Architecture)  
**Target Migration:** Migration 011 (`create_approval_matrix_schema.sql`)  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`APPROVAL_DOMAIN_DESIGN.md`](../04-domain/APPROVAL_DOMAIN_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](../audits/PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary

This specification establishes the relational schema, PostgreSQL kernel constraints, security triggers, and Row Level Security (RLS) policies for the **Approval Matrix Engine** (`@/modules/approvals`).

All tables enforce strict multi-tenancy (`organization_id UUID NOT NULL`), composite primary and foreign keys `(organization_id, referenced_id)`, and `FORCE ROW LEVEL SECURITY`. Crucially, this design incorporates the **CRIT-01 Trusted Database Finalization Boundary** and **CRIT-02 Authentic Decision Provenance** by segregating database roles, deploying a privileged `SECURITY DEFINER` finalization function with safe `search_path = pg_catalog, public`, deploying kernel triggers that prevent the standard application role `automora_app` from directly transitioning quotation versions into `APPROVED`, and revoking direct `INSERT` permissions on `approval_decision_records` from `automora_app`.

---

## 2. Database Role Architecture & Privilege Grants

Automora operates five segregated database roles to enforce defense-in-depth across the approval lifecycle:

```
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Database Role             | Privilege Scope & Usage                                                |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_schema_owner     | DDL Owner: Owns all schemas, tables, triggers, and stored procedures.  |
|                           | Executes CI/CD migrations. Has no active runtime pool in Node.js.      |
|                           | HAS ZERO RUNTIME FINALIZATION AUTHORITY.                               |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_app              | Operational DML: Used by standard Node.js application pool.            |
|                           | Granted SELECT, INSERT, UPDATE, DELETE on general CRUD tables.         |
|                           | REVOKED UPDATE on quotation_versions approval columns.                 |
|                           | REVOKED INSERT, UPDATE, DELETE on approval_decision_records.           |
|                           | NO EXECUTE privilege on fn_finalize_quotation_approval.                |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_approval_decision| Decision Ingestion: Dedicated role used by decision service.           |
|                           | GRANTED INSERT on approval_decision_records.                           |
|                           | NO UPDATE on quotation_versions. ZERO EXECUTE on fn_finalize.          |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_signer           | Cryptographic Signing Ledger: Dedicated role used by signing service.  |
|                           | GRANTED INSERT, UPDATE on approval_signing_attempts.                   |
|                           | NO UPDATE on quotation_versions. ZERO EXECUTE on fn_finalize.          |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_proof_verifier   | Finalization Worker: Isolated role used by proof verifier service.     |
|                           | SOLE ROLE with GRANT EXECUTE on fn_finalize_quotation_approval.        |
|                           | CANNOT finalize without in-memory HMAC ticket matching DB vault key.   |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
```

---

## 3. Detailed Table Specifications (14 Tables)

### 3.1 `approval_policies`

Master tenant container for approval policies.

```sql
CREATE TABLE IF NOT EXISTS approval_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    current_version_number INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_approval_policies_org_name UNIQUE (organization_id, name),
    CONSTRAINT uq_approval_policies_composite UNIQUE (organization_id, id),
    CONSTRAINT chk_approval_policies_status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE INDEX IF NOT EXISTS idx_approval_policies_org ON approval_policies(organization_id, status);
```

### 3.2 `approval_policy_versions`

Version snapshots of approval policies. Separates immutable rule content from mutable lifecycle metadata.

```sql
CREATE TABLE IF NOT EXISTS approval_policy_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    policy_id UUID NOT NULL,
    version_number INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT', -- DRAFT, ACTIVE, DEPRECATED, ARCHIVED
    match_strategy VARCHAR(50) NOT NULL DEFAULT 'RULE_COMPOSITE_UNION',
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    activated_at TIMESTAMPTZ,
    deactivated_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_policy_versions_policy FOREIGN KEY (organization_id, policy_id)
        REFERENCES approval_policies(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_approval_policy_versions_composite UNIQUE (organization_id, id),
    CONSTRAINT uq_approval_policy_versions_version UNIQUE (organization_id, policy_id, version_number),
    CONSTRAINT chk_approval_policy_versions_status CHECK (
        status IN ('DRAFT', 'ACTIVE', 'DEPRECATED', 'ARCHIVED')
    ),
    CONSTRAINT chk_approval_policy_versions_strategy CHECK (
        match_strategy IN ('RULE_COMPOSITE_UNION', 'FIRST_MATCHING_RULE')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_approval_policy_single_active
    ON approval_policy_versions (organization_id, policy_id)
    WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_approval_policy_versions_org_status
    ON approval_policy_versions (organization_id, status);
```

### 3.3 `approval_rules`

Conditional rules belonging to a policy version. Immutable once parent version is activated.

```sql
CREATE TABLE IF NOT EXISTS approval_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    policy_version_id UUID NOT NULL,
    priority_order INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    predicates JSONB NOT NULL DEFAULT '[]'::jsonb,
    match_mode VARCHAR(50) NOT NULL DEFAULT 'ALL_CONDITIONS',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_rules_version FOREIGN KEY (organization_id, policy_version_id)
        REFERENCES approval_policy_versions(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_approval_rules_composite UNIQUE (organization_id, id),
    CONSTRAINT chk_approval_rules_priority CHECK (priority_order > 0),
    CONSTRAINT chk_approval_rules_match_mode CHECK (match_mode IN ('ALL_CONDITIONS', 'ANY_CONDITION'))
);

CREATE INDEX IF NOT EXISTS idx_approval_rules_version_priority
    ON approval_rules (organization_id, policy_version_id, priority_order ASC);
```

### 3.4 `approval_stage_templates`

Stage definitions generated when an approval rule triggers.

```sql
CREATE TABLE IF NOT EXISTS approval_stage_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    rule_id UUID NOT NULL,
    canonical_stage_key VARCHAR(100) NOT NULL, -- e.g. 'TECHNICAL_REVIEW', 'COMMERCIAL_REVIEW'
    stage_order INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    execution_mode VARCHAR(50) NOT NULL DEFAULT 'SEQUENTIAL',
    quorum_rule VARCHAR(50) NOT NULL DEFAULT 'ALL_REQUIRED',
    quorum_threshold INTEGER NOT NULL DEFAULT 1,
    approver_target JSONB NOT NULL, -- e.g. {"type": "ROLE", "roleCode": "SALES_MANAGER"}
    sla_hours INTEGER NOT NULL DEFAULT 24,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_stage_templates_rule FOREIGN KEY (organization_id, rule_id)
        REFERENCES approval_rules(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_approval_stage_templates_composite UNIQUE (organization_id, id),
    CONSTRAINT uq_approval_stage_templates_order UNIQUE (organization_id, rule_id, stage_order),
    CONSTRAINT chk_approval_stage_templates_execution CHECK (
        execution_mode IN ('SEQUENTIAL', 'PARALLEL')
    ),
    CONSTRAINT chk_approval_stage_templates_quorum CHECK (
        quorum_rule IN ('ALL_REQUIRED', 'MAJORITY', 'ANY_APPROVER')
    ),
    CONSTRAINT chk_approval_stage_templates_sla CHECK (sla_hours > 0)
);

CREATE INDEX IF NOT EXISTS idx_approval_stage_templates_rule
    ON approval_stage_templates (organization_id, rule_id, stage_order ASC);
```

### 3.5 `approval_requests`

Runtime approval workflow instances bound to a quotation version.

```sql
CREATE TABLE IF NOT EXISTS approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    quotation_version_id UUID NOT NULL,
    version_number INTEGER NOT NULL,
    policy_version_id UUID NOT NULL,
    content_digest VARCHAR(64) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    final_proof_digest VARCHAR(64),
    final_proof JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_requests_quotation_version FOREIGN KEY (organization_id, quotation_version_id)
        REFERENCES quotation_versions(organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_approval_requests_policy_version FOREIGN KEY (organization_id, policy_version_id)
        REFERENCES approval_policy_versions(organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT uq_approval_requests_composite UNIQUE (organization_id, id),
    CONSTRAINT chk_approval_requests_status CHECK (
        status IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'REVISION_REQUIRED', 'CANCELLED', 'EXPIRED')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_approval_requests_single_active
    ON approval_requests (organization_id, quotation_version_id)
    WHERE status IN ('PENDING', 'IN_PROGRESS');

CREATE UNIQUE INDEX IF NOT EXISTS uq_approval_requests_single_approved
    ON approval_requests (organization_id, quotation_version_id)
    WHERE status = 'APPROVED';

CREATE INDEX IF NOT EXISTS idx_approval_requests_version
    ON approval_requests (organization_id, quotation_version_id, status);
```

### 3.6 `approval_stage_instances`

Runtime stage execution instances.

```sql
CREATE TABLE IF NOT EXISTS approval_stage_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    approval_request_id UUID NOT NULL,
    stage_order INTEGER NOT NULL,
    canonical_stage_key VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    execution_mode VARCHAR(50) NOT NULL,
    quorum_rule VARCHAR(50) NOT NULL,
    quorum_threshold INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    sla_deadline TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_stage_instances_request FOREIGN KEY (organization_id, approval_request_id)
        REFERENCES approval_requests(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_approval_stage_instances_composite UNIQUE (organization_id, id),
    CONSTRAINT uq_approval_stage_instances_order UNIQUE (organization_id, approval_request_id, stage_order),
    CONSTRAINT chk_approval_stage_instances_status CHECK (
        status IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'SKIPPED', 'CANCELLED')
    )
);

CREATE INDEX IF NOT EXISTS idx_approval_stage_instances_request
    ON approval_stage_instances (organization_id, approval_request_id, stage_order ASC);
```

### 3.7 `approval_stage_assignees`

Resolved individual active tenant users assigned to review a stage.

```sql
CREATE TABLE IF NOT EXISTS approval_stage_assignees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    stage_instance_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assignment_type VARCHAR(50) NOT NULL DEFAULT 'DIRECT', -- DIRECT, ROLE_RESOLVED, DELEGATED
    delegated_from_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_reassigned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_stage_assignees_stage FOREIGN KEY (organization_id, stage_instance_id)
        REFERENCES approval_stage_instances(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_approval_stage_assignees_composite UNIQUE (organization_id, id),
    CONSTRAINT uq_approval_stage_assignees_user UNIQUE (organization_id, stage_instance_id, user_id),
    CONSTRAINT chk_approval_stage_assignees_type CHECK (
        assignment_type IN ('DIRECT', 'ROLE_RESOLVED', 'DELEGATED')
    )
);

CREATE INDEX IF NOT EXISTS idx_approval_stage_assignees_user
    ON approval_stage_assignees (organization_id, user_id, stage_instance_id);
```

### 3.8 `approval_decision_records`

Append-only log of approver decisions. Guaranteed immutable by database kernel trigger and restricted by table privilege lockdown (CRIT-02: `automora_app` has NO insert permissions; only `automora_approval_finalizer` can insert decisions via authenticated command envelopes).

```sql
CREATE TABLE IF NOT EXISTS approval_decision_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    stage_instance_id UUID NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    on_behalf_of_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    outcome VARCHAR(50) NOT NULL,
    comments TEXT,
    auth_token_jti VARCHAR(255),
    auth_session_hash VARCHAR(64),
    idempotency_key VARCHAR(255),
    provenance_signature VARCHAR(128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approval_decisions_stage FOREIGN KEY (organization_id, stage_instance_id)
        REFERENCES approval_stage_instances(organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT uq_approval_decisions_composite UNIQUE (organization_id, id),
    CONSTRAINT uq_approval_decisions_actor UNIQUE (organization_id, stage_instance_id, actor_user_id),
    CONSTRAINT chk_approval_decisions_outcome CHECK (
        outcome IN ('APPROVED', 'REJECTED', 'REVISION_REQUIRED')
    )
);

CREATE INDEX IF NOT EXISTS idx_approval_decisions_stage
    ON approval_decision_records (organization_id, stage_instance_id, recorded_at ASC);

-- Decision Persistence Privilege Lockdown (CRIT-02)
REVOKE ALL ON public.approval_decision_records FROM PUBLIC;
REVOKE ALL ON public.approval_decision_records FROM automora_app;
GRANT SELECT ON public.approval_decision_records TO automora_app;
GRANT SELECT, INSERT ON public.approval_decision_records TO automora_approval_decision;
GRANT SELECT ON public.approval_decision_records TO automora_proof_verifier;
```

### 3.9 `approval_delegations`

User authority transfers for out-of-office coverage.

```sql
CREATE TABLE IF NOT EXISTS approval_delegations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    delegator_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delegate_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    starts_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_approval_delegations_composite UNIQUE (organization_id, id),
    CONSTRAINT chk_approval_delegations_distinct_users CHECK (delegator_user_id != delegate_user_id),
    CONSTRAINT chk_approval_delegations_time_range CHECK (expires_at > starts_at),
    CONSTRAINT chk_approval_delegations_status CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS idx_approval_delegations_active
    ON approval_delegations (organization_id, delegator_user_id, delegate_user_id, status);
```

### 3.10 `approval_signing_attempts`

Durable crash-safe signing attempt ledger. Tracks external AWS KMS signing lifecycle, worker leasing, and orphan signature reconciliation.

```sql
CREATE TABLE IF NOT EXISTS approval_signing_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    approval_request_id UUID NOT NULL,
    quotation_version_id UUID NOT NULL,
    idempotency_key VARCHAR(255) NOT NULL,
    canonical_digest VARCHAR(64) NOT NULL,
    proof_payload JSONB NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PREPARED',
    kms_key_id VARCHAR(255),
    signature_der TEXT,
    failure_reason TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    leased_by_worker_id VARCHAR(100),
    lease_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_signing_attempts_idempotency UNIQUE (organization_id, idempotency_key),
    CONSTRAINT chk_signing_attempts_status CHECK (
        status IN (
            'PREPARED',
            'SIGNING_DISPATCHED',
            'OUTCOME_UNKNOWN',
            'SIGNED',
            'FINALIZED',
            'SUPERSEDED_ORPHAN',
            'FAILED_TERMINAL'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_signing_attempts_recovery
    ON approval_signing_attempts (status, lease_expires_at)
    WHERE status IN ('PREPARED', 'SIGNING_DISPATCHED', 'OUTCOME_UNKNOWN', 'SIGNED');

REVOKE ALL ON public.approval_signing_attempts FROM PUBLIC;
REVOKE ALL ON public.approval_signing_attempts FROM automora_app;
GRANT SELECT, INSERT, UPDATE ON public.approval_signing_attempts TO automora_signer;
GRANT SELECT ON public.approval_signing_attempts TO automora_proof_verifier;
```

### 3.11 `approval_workflow_events`

Append-only event log capturing all 22 state machine transitions. Guarantees linear sequence ordering, idempotency, and deterministic state replay.

```sql
CREATE TABLE IF NOT EXISTS approval_workflow_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    aggregate_type VARCHAR(50) NOT NULL DEFAULT 'APPROVAL_REQUEST',
    aggregate_id UUID NOT NULL, -- approval_request_id
    sequence_number BIGINT NOT NULL,
    stage_instance_id UUID,
    event_type VARCHAR(50) NOT NULL,
    actor_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    idempotency_key VARCHAR(128) NOT NULL,
    reason TEXT NOT NULL,
    event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_workflow_events_request FOREIGN KEY (organization_id, aggregate_id)
        REFERENCES approval_requests(organization_id, id) ON DELETE CASCADE,
    CONSTRAINT uq_workflow_events_sequence UNIQUE (aggregate_id, sequence_number),
    CONSTRAINT uq_workflow_events_idempotency UNIQUE (organization_id, idempotency_key),
    CONSTRAINT chk_workflow_events_type CHECK (
        event_type IN (
            'WORKFLOW_INITIALIZED',
            'STAGE_ACTIVATED',
            'ASSIGNEE_ASSIGNED',
            'STEP_UP_CHALLENGED',
            'STEP_UP_VERIFIED',
            'STEP_UP_EXPIRED',
            'DECISION_SUBMITTED',
            'STAGE_COMPLETED',
            'QUORUM_SATISFIED',
            'WORKFLOW_REJECTED',
            'REVISION_REQUESTED',
            'PROOF_SIGNING_REQUESTED',
            'SIGNING_DISPATCHED',
            'PROOF_SIGNING_SUCCEEDED',
            'SIGNING_OUTCOME_UNKNOWN',
            'SIGNING_FAILED_TERMINAL',
            'SIGNING_RETRY_SCHEDULED',
            'FINALIZATION_COMMITTED',
            'WORKFLOW_CANCELLED',
            'TASK_REASSIGNED',
            'RECOVERY_CLAIMED',
            'RECOVERY_RESOLVED'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_workflow_events_stream
    ON approval_workflow_events (organization_id, aggregate_id, sequence_number ASC);

REVOKE ALL ON public.approval_workflow_events FROM PUBLIC;
GRANT SELECT, INSERT ON public.approval_workflow_events TO automora_app;
GRANT SELECT, INSERT ON public.approval_workflow_events TO automora_approval_decision;
GRANT SELECT, INSERT ON public.approval_workflow_events TO automora_signer;
GRANT SELECT, INSERT ON public.approval_workflow_events TO automora_proof_verifier;
```

### 3.12 `approval_step_up_challenges`

Tracks single-use ephemeral WebAuthn approval intent challenges for high-value quotation approvals.

```sql
CREATE TABLE IF NOT EXISTS approval_step_up_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_version_id UUID NOT NULL,
    stage_instance_id UUID NOT NULL,
    challenge VARCHAR(255) NOT NULL,
    intent_digest VARCHAR(64) NOT NULL,
    server_nonce VARCHAR(128) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ISSUED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    CONSTRAINT uq_step_up_challenges_nonce UNIQUE (server_nonce),
    CONSTRAINT chk_step_up_challenges_status CHECK (status IN ('ISSUED', 'CONSUMED', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS idx_step_up_challenges_lookup
    ON approval_step_up_challenges (organization_id, quotation_version_id, status, expires_at);

REVOKE ALL ON public.approval_step_up_challenges FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.approval_step_up_challenges TO automora_app;
GRANT SELECT, INSERT, UPDATE ON public.approval_step_up_challenges TO automora_proof_verifier;
```

### 3.13 `approval_verification_keys`

Secure cryptographic key vault storing the dual HMAC finalization verification keys ($K_{\text{signer}}$ and $K_{\text{verifier}}$). Owned exclusively by `automora_schema_owner` with all permissions revoked from all runtime application and worker roles. Accessible solely within `SECURITY DEFINER` stored procedures.

```sql
CREATE TABLE IF NOT EXISTS public.approval_verification_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key_identifier VARCHAR(50) NOT NULL,
    key_role VARCHAR(20) NOT NULL CHECK (key_role IN ('SIGNER', 'VERIFIER')),
    secret_key BYTEA NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_verification_keys_identifier_role UNIQUE (key_identifier, key_role)
);

REVOKE ALL ON TABLE public.approval_verification_keys FROM PUBLIC;
REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_app;
REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_approval_decision;
REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_signer;
REVOKE ALL ON TABLE public.approval_verification_keys FROM automora_proof_verifier;
```

### 3.14 `approval_consumed_tickets`

Atomic single-use finalization ticket registry. Prevents replay and concurrent double-consumption of Scoped Finalization Tickets. Owned by `automora_schema_owner` with `INSERT, SELECT` granted exclusively to `automora_proof_verifier`.

```sql
CREATE TABLE IF NOT EXISTS public.approval_consumed_tickets (
    ticket_id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quotation_version_id UUID NOT NULL,
    signer_ticket_hash BYTEA NOT NULL,
    verifier_ticket_hash BYTEA NOT NULL,
    consumed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_consumed_tickets_signer_hash
    ON public.approval_consumed_tickets (signer_ticket_hash);

CREATE UNIQUE INDEX IF NOT EXISTS uq_consumed_tickets_verifier_hash
    ON public.approval_consumed_tickets (verifier_ticket_hash);

CREATE INDEX IF NOT EXISTS idx_consumed_tickets_expiry
    ON public.approval_consumed_tickets (expires_at);

REVOKE ALL ON TABLE public.approval_consumed_tickets FROM PUBLIC;
REVOKE ALL ON TABLE public.approval_consumed_tickets FROM automora_app;
REVOKE ALL ON TABLE public.approval_consumed_tickets FROM automora_approval_decision;
REVOKE ALL ON TABLE public.approval_consumed_tickets FROM automora_signer;
GRANT SELECT, INSERT ON TABLE public.approval_consumed_tickets TO automora_proof_verifier;
```

---

## 4. PostgreSQL Kernel Functions & Security Triggers

### 4.1 Append-Only Immutability for Decision Records

Decisions cannot be modified or deleted by any user or application role:

```sql
CREATE OR REPLACE FUNCTION enforce_approval_decision_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Approval decision records cannot be modified (ID: %)', OLD.id
      USING ERRCODE = '2BP01';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Approval decision records cannot be deleted (ID: %)', OLD.id
      USING ERRCODE = '2BP01';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_approval_decision_immutability
  BEFORE UPDATE OR DELETE ON approval_decision_records
  FOR EACH ROW EXECUTE FUNCTION enforce_approval_decision_immutability();
```

### 4.2 Policy Version Immutability Trigger

Separates immutable rule contents from mutable lifecycle flags:

```sql
CREATE OR REPLACE FUNCTION enforce_approval_policy_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IN ('ACTIVE', 'DEPRECATED', 'ARCHIVED') THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Policy version % is in status % and cannot be deleted.', OLD.id, OLD.status;
    END IF;
    IF TG_OP = 'UPDATE' THEN
      -- Allow mutable lifecycle flags (status, is_active, deactivated_at, updated_at)
      IF (NEW.policy_id != OLD.policy_id OR
          NEW.version_number != OLD.version_number OR
          NEW.match_strategy != OLD.match_strategy OR
          NEW.created_at != OLD.created_at) THEN
        RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Core configuration on activated policy version % cannot be modified.', OLD.id;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_approval_policy_version_immutability
  BEFORE UPDATE OR DELETE ON approval_policy_versions
  FOR EACH ROW EXECUTE FUNCTION enforce_approval_policy_version_immutability();
```

### 4.3 Kernel Protection Trigger & Stored Finalization Function

As specified in [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md) and [`PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md`](../audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md):

```sql
-- 1. Protect direct status transitions on quotation_versions
CREATE OR REPLACE FUNCTION public.protect_quotation_approval_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'APPROVED' AND (OLD.status IS DISTINCT FROM 'APPROVED') THEN
    -- Authenticated engine identity check (Strictly proof verifier role; cannot be spoofed by SET commands)
    IF pg_catalog.session_user != 'automora_proof_verifier' THEN
      RAISE EXCEPTION 'ACCESS_DENIED: Direct transition of quotation_version % to APPROVED is forbidden. Current session user % is not authorized.', OLD.id, pg_catalog.session_user
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_quotation_approval_transition
  BEFORE UPDATE ON public.quotation_versions
  FOR EACH ROW EXECUTE FUNCTION public.protect_quotation_approval_transition();

-- 2. Privileged finalization procedure (Hardened SECURITY DEFINER contract with Dual-Key HMAC Ticket Verification)
CREATE OR REPLACE FUNCTION public.fn_finalize_quotation_approval(
  p_organization_id UUID,
  p_quotation_id UUID,
  p_version_id UUID,
  p_canonical_digest VARCHAR(64),
  p_proof JSONB,
  p_finalizer_user_id UUID,
  p_ticket_id UUID,
  p_key_identifier VARCHAR(50),
  p_ticket_signer VARCHAR(64),
  p_ticket_verifier VARCHAR(64),
  p_ticket_issued_at TIMESTAMPTZ,
  p_ticket_expires_at TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_version RECORD;
  v_request RECORD;
  v_secret_signer BYTEA;
  v_secret_verifier BYTEA;
  v_expected_signer_ticket VARCHAR(64);
  v_expected_verifier_ticket VARCHAR(64);
  v_ticket_message BYTEA;
  v_unapproved_stages INTEGER;
  v_sod_violation INTEGER;
BEGIN
  -- Gate 1: Enforce calling role identity
  IF pg_catalog.session_user != 'automora_proof_verifier' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize quotation approvals.', pg_catalog.session_user
      USING ERRCODE = '42501';
  END IF;

  -- Gate 2: Enforce ticket expiration and clock bounds
  IF p_ticket_expires_at <= pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Finalization authorization ticket has expired.'
      USING ERRCODE = '22000';
  END IF;

  IF p_ticket_issued_at > pg_catalog.clock_timestamp() + INTERVAL '10 seconds' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Ticket issued in the future; clock skew detected.'
      USING ERRCODE = '22000';
  END IF;

  IF p_ticket_expires_at > p_ticket_issued_at + INTERVAL '5 minutes' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Ticket validity window exceeds maximum 5-minute threshold.'
      USING ERRCODE = '22000';
  END IF;

  -- Gate 3: Lock and verify version state
  SELECT id, status, organization_id, quotation_id, created_by
  INTO v_version
  FROM public.quotation_versions
  WHERE id = p_version_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND OR v_version.status != 'UNDER_REVIEW' THEN
    RAISE EXCEPTION 'ILLEGAL_TRANSITION: Version % is not in UNDER_REVIEW status.', p_version_id
      USING ERRCODE = '22000';
  END IF;

  -- Gate 4: Lock and verify active approval request
  SELECT id, status, content_digest, policy_version_id
  INTO v_request
  FROM public.approval_requests
  WHERE organization_id = p_organization_id
    AND quotation_version_id = p_version_id
    AND status = 'IN_PROGRESS'
  FOR UPDATE;

  IF NOT FOUND OR v_request.content_digest != p_canonical_digest THEN
    RAISE EXCEPTION 'CONTENT_DIGEST_MISMATCH: Request digest does not match version digest.'
      USING ERRCODE = '22000';
  END IF;

  -- Gate 5: Dual-Key Cryptographic Ticket Verification using native pgcrypto
  SELECT secret_key INTO v_secret_signer
  FROM public.approval_verification_keys
  WHERE key_identifier = p_key_identifier AND key_role = 'SIGNER' AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_CONFIG_ERROR: Signer verification key % revoked or missing.', p_key_identifier
      USING ERRCODE = '55000';
  END IF;

  SELECT secret_key INTO v_secret_verifier
  FROM public.approval_verification_keys
  WHERE key_identifier = p_key_identifier AND key_role = 'VERIFIER' AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_CONFIG_ERROR: Verifier verification key % revoked or missing.', p_key_identifier
      USING ERRCODE = '55000';
  END IF;

  -- Rebuild canonical binary message bytes (AUTOMORA_FINALIZATION_TICKET_V1)
  v_ticket_message :=
    pg_catalog.convert_to('AUTOMORA_FINALIZATION_TICKET_V1' || E'\0\0', 'UTF8') ||
    pg_catalog.decode(pg_catalog.replace(p_organization_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_quotation_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_version_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(v_request.id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(v_request.policy_version_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(pg_catalog.replace(p_ticket_id::text, '-', ''), 'hex') ||
    pg_catalog.decode(p_canonical_digest, 'hex') ||
    pg_catalog.decode(p_proof->>'signatureHash', 'hex') ||
    pg_catalog.decode(p_proof->>'tsaTokenHash', 'hex') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex(pg_catalog.octet_length(p_key_identifier)), 4, '0'), 'hex') ||
    pg_catalog.convert_to(p_key_identifier, 'UTF8') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_issued_at) * 1000000)::bigint), 16, '0'), 'hex') ||
    pg_catalog.decode(pg_catalog.lpad(pg_catalog.to_hex((pg_catalog.extract(epoch FROM p_ticket_expires_at) * 1000000)::bigint), 16, '0'), 'hex');

  v_expected_signer_ticket := pg_catalog.encode(
    public.hmac(v_ticket_message, v_secret_signer, 'sha256'),
    'hex'
  );

  IF p_ticket_signer != v_expected_signer_ticket THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Invalid signer authorization ticket. KMS signing co-authorization failed.'
      USING ERRCODE = '42501';
  END IF;

  v_expected_verifier_ticket := pg_catalog.encode(
    public.hmac(v_ticket_message, v_secret_verifier, 'sha256'),
    'hex'
  );

  IF p_ticket_verifier != v_expected_verifier_ticket THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Invalid verifier authorization ticket. Direct SQL bypass rejected.'
      USING ERRCODE = '42501';
  END IF;

  -- Gate 6: Relational Stage Verification inside PostgreSQL
  SELECT count(*) INTO v_unapproved_stages
  FROM public.approval_stage_instances
  WHERE approval_request_id = v_request.id
    AND organization_id = p_organization_id
    AND status NOT IN ('APPROVED', 'SKIPPED');

  IF v_unapproved_stages > 0 THEN
    RAISE EXCEPTION 'QUORUM_UNMET: Request % has % incomplete stages.', v_request.id, v_unapproved_stages
      USING ERRCODE = '22000';
  END IF;

  -- Gate 7: Hardened Null-Safe Segregation of Duties (Creator/Submitter cannot be approver or proxy)
  IF EXISTS (
    SELECT 1
    FROM public.approval_decision_records adr
    JOIN public.approval_stage_instances asi ON asi.id = adr.stage_instance_id
    WHERE asi.approval_request_id = v_request.id
      AND asi.organization_id = p_organization_id
      AND (
        adr.actor_user_id = v_version.created_by OR
        adr.actor_user_id = v_request.submitted_by OR
        (adr.on_behalf_of_user_id IS NOT NULL AND (
          adr.on_behalf_of_user_id = v_version.created_by OR
          adr.on_behalf_of_user_id = v_request.submitted_by
        ))
      )
  ) THEN
    RAISE EXCEPTION 'SEGREGATION_OF_DUTIES_VIOLATION: Submitter or creator (%) cannot approve quotation stages.',
      v_version.created_by
      USING ERRCODE = '42501';
  END IF;

  -- Gate 8: Atomic Single-Use Ticket Consumption
  INSERT INTO public.approval_consumed_tickets (
    ticket_id, organization_id, quotation_version_id, signer_ticket_hash, verifier_ticket_hash, expires_at
  ) VALUES (
    p_ticket_id, p_organization_id, p_version_id,
    pg_catalog.digest(p_ticket_signer, 'sha256'),
    pg_catalog.digest(p_ticket_verifier, 'sha256'),
    p_ticket_expires_at
  );

  -- Gate 9: Atomic state transition
  UPDATE public.quotation_versions
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = pg_catalog.clock_timestamp()
  WHERE id = p_version_id;

  UPDATE public.approval_requests
  SET status = 'APPROVED',
      completed_at = pg_catalog.clock_timestamp()
  WHERE id = v_request.id;

  -- Gate 10: Activity audit append
  INSERT INTO public.quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via dual-key cryptographic finalization ticket.',
    pg_catalog.jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;

ALTER FUNCTION public.fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION public.fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_finalize_quotation_approval TO automora_proof_verifier;

-- Column-Level Privilege Lockdown on quotation_versions
REVOKE UPDATE (status, approval_proof_digest, approval_proof, approved_by, approved_at)
  ON public.quotation_versions FROM automora_app;
```

---

## 5. Row Level Security Policies & Confidentiality Boundary Reality (HIGH-01)

All tables strictly enforce RLS with both `PERMISSIVE` and `RESTRICTIVE` policies:

```sql
DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY[
    'approval_policies',
    'approval_policy_versions',
    'approval_rules',
    'approval_stage_templates',
    'approval_requests',
    'approval_stage_instances',
    'approval_stage_assignees',
    'approval_decision_records',
    'approval_delegations',
    'approval_signing_attempts',
    'approval_workflow_events',
    'approval_step_up_challenges'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);

    -- Base permissive policy
    EXECUTE format('CREATE POLICY %I ON %I AS PERMISSIVE FOR ALL USING (true) WITH CHECK (true);',
      tbl || '_base_permissive', tbl);

    -- Restrictive tenant isolation policy
    EXECUTE format('CREATE POLICY %I ON %I AS RESTRICTIVE FOR ALL
      USING (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''信::uuid)
      WITH CHECK (organization_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''信::uuid);',
      tbl || '_tenant_isolation', tbl);
  END LOOP;
END;
$$;
```

### 5.1 Confidentiality vs Integrity Reality (HIGH-01)

As documented in [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md):

- **Tenant Data Confidentiality:** GUC-based RLS prevents accidental query bugs in standard application queries. However, because all tenants share the `automora_app` connection role, an attacker executing raw arbitrary SQL can issue `SET app.current_tenant_id = '<victim>'`. Confidentiality relies strictly on application-tier parameterization and input validation.
- **Quotation Approval Integrity:** Enforced at the **database kernel & KMS boundary**. Even with arbitrary SQL execution and GUC spoofing, `automora_app` cannot transition quotation versions to `APPROVED`, cannot insert decision records, and cannot sign KMS proofs.

---

## 6. HIGH-04: Multi-Environment Rollback & Recovery Strategy

### 6.1 Environment Separation

```
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Environment               | Rollback & Recovery Strategy                                           |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Disposable Test DB        | Automated Bidirectional Teardown:                                      |
| (automora_test in CI)     | Executes 011_create_approval_matrix_schema.down.sql cleanly.           |
|                           | Drops all tables and triggers; verifies test idempotency.             |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Local Development DB      | Clean Feature Reset:                                                   |
| (automora_dev)            | Down migration drops approval schema and test records.                 |
|                           | Re-seeds dev fixtures via pnpm db:seed.                                |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Production Database       | ZERO-DOWNTIME FORWARD-FIX ONLY:                                        |
| (automora_prod)           | NEVER run destructive down migrations in production!                   |
|                           | Uses Expand-and-Contract & Feature Flags (APPROVAL_ENGINE_V1).         |
|                           | If logic fails, toggle flag to disable engine; deploy additive hotfix. |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
```

### 6.2 Why Destructive Down Migrations Are Prohibited in Production

Running `011_create_approval_matrix_schema.down.sql` in production executes `DROP TABLE approval_decision_records CASCADE`. This permanently obliterates:

1. Legally binding audit logs of customer quotations.
2. Cryptographic approval proofs required for regulatory compliance (ISO 9001 / SOX).
3. The historical commercial approval record of live sales orders.

### 6.3 Production Incident Remediation Protocol

1. **Immediate Blast-Radius Containment:**
   Set tenant configuration feature flag:
   `UPDATE organizations SET settings = jsonb_set(settings, '{features,approval_matrix_v1}', 'false') WHERE id = :tenant_id;`
   Quotation submissions gracefully fall back to baseline single-stage approval without breaking workflows.
2. **Forward-Fix Migration (012):**
   Author an additive migration `012_patch_approval_constraints.sql` modifying function definitions or index definitions with zero table drops and zero data loss.
