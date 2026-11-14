# Approval Matrix Engine: Database Schema & Storage Architecture

**Document ID:** `docs/05-database/APPROVAL_DATABASE_DESIGN.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED DATABASE SPECIFICATION  
**Author:** AI Coding Agent (Automora Database Architecture)  
**Target Migration:** Migration 011 (`create_approval_matrix_schema.sql`)  
**Related Documents:**

- [`APPROVAL_DOMAIN_DESIGN.md`](file:///home/anwar/Workspace/personal/automora/docs/04-domain/APPROVAL_DOMAIN_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](file:///home/anwar/Workspace/personal/automora/docs/08-security/APPROVAL_SECURITY_MODEL.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary

This specification establishes the relational schema, PostgreSQL kernel constraints, security triggers, and Row Level Security (RLS) policies for the **Approval Matrix Engine** (`@/modules/approvals`).

All tables enforce strict multi-tenancy (`organization_id UUID NOT NULL`), composite primary and foreign keys `(organization_id, referenced_id)`, and `FORCE ROW LEVEL SECURITY`. Crucially, this design incorporates the **CRIT-01 Trusted Database Finalization Boundary** by segregating database roles, deploying a privileged `SECURITY DEFINER` finalization function, and deploying kernel triggers that prevent the standard application role `automora_app` from directly transitioning quotation versions into `APPROVED`.

---

## 2. Database Role Architecture & Privilege Grants

Automora operates three database roles to enforce defense-in-depth:

```
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| Database Role             | Privilege Scope & Usage                                                |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_schema_owner     | DDL Owner: Owns all schemas, tables, triggers, and stored procedures.  |
|                           | Executes CI/CD migrations. Has no active runtime pool in Node.js.      |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_app              | Operational DML: Used by standard Node.js application pool.            |
|                           | Granted SELECT, INSERT, UPDATE, DELETE on operational tables.          |
|                           | BLOCKED by kernel trigger from directly setting status = 'APPROVED'.   |
|                           | NO EXECUTE privilege on fn_finalize_quotation_approval.                |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
| automora_approval_finalizer| Trusted Service Role: Minimal isolated pool (max 2 conns) used solely  |
|                           | by the Approval Finalizer worker.                                      |
|                           | Has GRANT EXECUTE on fn_finalize_quotation_approval.                   |
+───────────────────────────+────────────────────────────────────────────────────────────────────────+
```

---

## 3. Detailed Table Specifications (9 Tables)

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

Append-only log of approver decisions. Guaranteed immutable by database kernel trigger.

```sql
CREATE TABLE IF NOT EXISTS approval_decision_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    stage_instance_id UUID NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    on_behalf_of_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    outcome VARCHAR(50) NOT NULL,
    comments TEXT,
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

As specified in [PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_4_FINAL_TRUST_BOUNDARY_REVIEW.md):

```sql
-- 1. Protect direct status transitions on quotation_versions
CREATE OR REPLACE FUNCTION protect_quotation_approval_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'APPROVED' AND (OLD.status IS DISTINCT FROM 'APPROVED') THEN
    -- Authenticated engine identity check (Cannot be spoofed by SET commands)
    IF SESSION_USER != 'automora_approval_finalizer' AND SESSION_USER != 'automora_schema_owner' THEN
      RAISE EXCEPTION 'ACCESS_DENIED: Direct transition of quotation_version % to APPROVED is forbidden. Current session user % is not authorized.', OLD.id, SESSION_USER
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_quotation_approval_transition
  BEFORE UPDATE ON quotation_versions
  FOR EACH ROW EXECUTE FUNCTION protect_quotation_approval_transition();

-- 2. Privileged finalization procedure (Hardened SECURITY DEFINER contract)
CREATE OR REPLACE FUNCTION fn_finalize_quotation_approval(
  p_organization_id UUID,
  p_quotation_id UUID,
  p_version_id UUID,
  p_canonical_digest VARCHAR(64),
  p_proof JSONB,
  p_finalizer_user_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_version RECORD;
  v_request RECORD;
BEGIN
  -- Invariant 1: Authenticated connection user must be dedicated finalizer or schema owner
  IF SESSION_USER != 'automora_approval_finalizer' AND SESSION_USER != 'automora_schema_owner' THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Role % is not authorized to finalize quotation approvals.', SESSION_USER
      USING ERRCODE = '42501';
  END IF;

  -- Invariant 2: Lock and verify target quotation version
  SELECT id, status, organization_id, quotation_id
  INTO v_version
  FROM quotation_versions
  WHERE id = p_version_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation version % not found in tenant %', p_version_id, p_organization_id
      USING ERRCODE = '02000';
  END IF;

  IF v_version.status != 'UNDER_REVIEW' THEN
    RAISE EXCEPTION 'ILLEGAL_TRANSITION: Version % has status % (must be UNDER_REVIEW)', p_version_id, v_version.status
      USING ERRCODE = '22000';
  END IF;

  -- Invariant 3: Lock and verify corresponding approval request
  SELECT id, status, content_digest
  INTO v_request
  FROM approval_requests
  WHERE organization_id = p_organization_id
    AND quotation_version_id = p_version_id
    AND status = 'APPROVED'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPROVAL_REQUEST_MISSING: No APPROVED request found for version %', p_version_id
      USING ERRCODE = '02000';
  END IF;

  IF v_request.content_digest != p_canonical_digest THEN
    RAISE EXCEPTION 'CONTENT_DIGEST_MISMATCH: Request digest % != provided %', v_request.content_digest, p_canonical_digest
      USING ERRCODE = '22000';
  END IF;

  -- Invariant 4: Proof structure and key metadata validation
  IF p_proof->>'signature' IS NULL OR
     p_proof->>'keyId' IS NULL OR
     p_proof->>'algorithm' IS NULL OR
     p_proof->>'proofSchema' != 'automora.approval.proof.v1' THEN
    RAISE EXCEPTION 'MALFORMED_PROOF: Missing required cryptographic proof envelope fields'
      USING ERRCODE = '22000';
  END IF;

  -- Invariant 5: Atomic state transition (Protected by trigger check on SESSION_USER)
  UPDATE quotation_versions
  SET status = 'APPROVED',
      approval_proof_digest = p_canonical_digest,
      approval_proof = p_proof,
      approved_by = p_finalizer_user_id,
      approved_at = CURRENT_TIMESTAMP
  WHERE id = p_version_id;

  -- Invariant 6: Activity audit append
  INSERT INTO quotation_activities (
    organization_id, quotation_id, quotation_version_id, activity_type, actor_id, description, metadata
  ) VALUES (
    p_organization_id, p_quotation_id, p_version_id, 'APPROVAL_FINALIZED', p_finalizer_user_id,
    'Quotation version approved via cryptographic finalization service.',
    jsonb_build_object('digest', p_canonical_digest, 'keyId', p_proof->>'keyId')
  );
END;
$$;

ALTER FUNCTION fn_finalize_quotation_approval OWNER TO automora_schema_owner;
REVOKE ALL ON FUNCTION fn_finalize_quotation_approval FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fn_finalize_quotation_approval TO automora_approval_finalizer;
```

---

## 5. Row Level Security Policies (All 9 Tables)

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
    'approval_delegations'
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
