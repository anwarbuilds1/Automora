# Automora — Phase 4 Step 0: Existing System Audit & Dependency Analysis Report

**Audit Date:** 2026-11-14  
**Audit Phase:** Phase 4 Step 0 (Read-Only Baseline & Dependency Audit)  
**Target Module:** Approval Matrix Engine & Multi-Level Approval Workflows  
**Auditor:** AI Coding Agent (Automora Security & Architecture Reviewer)  
**Database Role Used for Audit:** `automora_app` (Non-Superuser, `BYPASSRLS = false`)  
**Database Targets:** PostgreSQL 16 (`automora_dev` and `automora_test`)  
**Git Baseline Commit:** `627aa3799c6543cd42386436a2b632e0975feffd`  
**Executive Verdict:** **PASS WITH CONDITIONS — BASELINE READY FOR PHASE 4 STEP 1 DESIGN**

---

## 1. Executive Summary

A comprehensive read-only technical and architectural audit was performed on the Automora codebase to establish the implementation baseline for **Phase 4: Approval Matrix Engine & Multi-Level Approval Workflows**.

The primary findings of this audit are:

1. **Core Domain Infrastructure is Solid:** The tenancy foundation (RLS, composite foreign keys `(organization_id, referenced_id)`), immutable revision engine, deterministic financial calculations (Banker's rounding), cost masking, and baseline quotation lifecycle states are fully implemented and verified by 159 passing unit/integration tests across 39 suites.
2. **Phase 4 Approval Engine is Green-Field:** No approval matrix tables, rule evaluation engines, multi-stage workflows, approval request tracking, or delegation systems currently exist in the database or application layers.
3. **Approval Stubs Exist in Quotations Module:** The quotation module contains placeholder hooks (`status = 'UNDER_REVIEW'`, `applyApprovalProof()`, columns `approval_proof` and `approval_proof_digest`), along with basic segregation of duties (submitter cannot approve) and an RBAC guard (`quotation:approve`). However, the existing `applyApprovalProof()` does not perform cryptographic verification, schema validation, or content-digest integrity verification.
4. **Critical Immutability Gap Identified:** The PostgreSQL trigger `enforce_quotation_version_immutability()` prevents changes to financial, line-item, and commercial fields on locked versions (`APPROVED`, `SENT`, etc.), but **omits `approval_proof` and `approval_proof_digest`** from its guarded column list. Direct SQL updates could tamper with proof records on locked versions unless remediated.

**Executive Verdict:** **PASS WITH CONDITIONS**. The existing system provides all necessary primitives to support Phase 4. Implementation must not proceed to code until an Architectural Decision Record (ADR) and detailed design specification address the 6 conditions specified in Section 14.

---

## 2. Repository Baseline & Git State

- **Branch:** `main`
- **Head Commit:** `627aa3799c6543cd42386436a2b632e0975feffd`
- **Commit Subject:** `ci: configure postgresql service container with app role for test workflow`
- **Working Tree State:** Clean (no uncommitted or untracked changes)
- **CI Status:** Green (GitHub Actions CI workflow running unit/integration tests against PostgreSQL 16 with role `automora_app`).

---

## 3. Existing Quotation Architecture

### 3.1 Domain Entities and Aggregate Boundaries

The Quotation domain is structured around three core persistent entities and one audit entity:

- **`Quotation`** (`src/modules/quotations/domain/entities/quotation.ts`): Aggregate root representing the overall commercial enquiry-to-quotation container. Tracks `organizationId`, `enquiryId`, `customerId`, `quotationNumber`, `currentVersionNumber`, and timestamps.
- **`QuotationVersion`** (`src/modules/quotations/domain/entities/quotation-version.ts`): Represents an immutable commercial snapshot. Tracks `versionNumber`, `status`, financial totals (`baseSubtotal`, `baseTaxTotal`, `baseGrandTotal`, `totalCost`, `grossMarginPercentage`), commercial terms, validity period, and approval proof fields (`approvalProofDigest`, `approvalProof`).
- **`QuotationLineItem`** (`src/modules/quotations/domain/entities/quotation-line-item.ts`): Represents individual bill-of-materials (BOM) items, supporting hierarchical assemblies (`parentItemId`), product/service references, unit pricing, discounts, tax rates, and purchase cost.
- **`QuotationActivity`** (`src/modules/quotations/domain/entities/quotation-activity.ts`): Append-only audit record tracking lifecycle events and actor IDs.

### 3.2 Quotation Lifecycle & Status Transitions

Implemented in `QuotationLifecycleService` (`src/modules/quotations/application/services/quotation-lifecycle-service.ts`):

- **Lifecycle Graph:**
  - `DRAFT` $\rightarrow$ `UNDER_REVIEW` (via `submitForApproval`)
  - `UNDER_REVIEW` $\rightarrow$ `APPROVED` (via `applyApprovalProof`)
  - `UNDER_REVIEW` $\rightarrow$ `DRAFT` (Implicit via cancellation or rejection; currently only `CANCELLED` is directly supported)
  - `APPROVED` $\rightarrow$ `SENT` (via `markSent`)
  - `SENT` $\rightarrow$ `WON` | `LOST` | `EXPIRED`
  - Any non-final status $\rightarrow$ `CANCELLED`
- **Preconditions Enforced:**
  - `submitForApproval()`: Requires version `status = 'DRAFT'`, at least one non-optional line item, and complete commercial terms.
  - `applyApprovalProof()`: Requires version `status = 'UNDER_REVIEW'`, non-null proof digest, and segregation of duties (`actorId !== version.createdBy`).

### 3.3 Quotation Revision Mechanism

Implemented in `QuotationRevisionService` (`src/modules/quotations/application/services/quotation-revision-service.ts`) and `QuotationRevisionHelper`:

- Branching a new revision creates `versionNumber = currentVersionNumber + 1`.
- Deep-clones the BOM tree, preserving parent-child hierarchical relationships and relative indentation while mapping new item IDs.
- Automatically resets `status` to `DRAFT`.
- Clears `approvalProofDigest` and `approvalProof` to `null`.
- Marks the previous version as `SUPERSEDED` upon dispatch of the new revision.

### 3.4 Financial Calculation Engine

Implemented in `FinancialCalculator` (`src/modules/quotations/domain/services/financial-calculator.ts`):

- Pure deterministic decimal arithmetic using `Decimal.js` with standard Banker's Rounding (`ROUND_HALF_EVEN`).
- Produces line-item rollups, cascading document discounts, tax breakdowns, total purchase costs, and gross profit margin percentages.
- Supports null gross margin representation when revenue is zero with non-zero costs (per Phase 3 Step 2 Condition Closure).

### 3.5 Quotation Repository & Transaction Boundaries

- All operations operate through `TenantTransaction.run()` (`src/shared/infrastructure/database/tenant-transaction.ts`).
- Sets session-local tenant context `app.current_tenant_id` within a dedicated transaction client.
- Repositories (`PostgresQuotationRepository`, `PostgresQuotationVersionRepository`, `PostgresQuotationItemRepository`) perform queries scoped by RLS.

---

## 4. Existing Approval-Related Implementation

While no dedicated approval engine exists, the following stubs and entry points are in place:

### 4.1 Quotation Lifecycle Service Hooks

In `src/modules/quotations/application/services/quotation-lifecycle-service.ts`:

- **`submitForApproval(organizationId, quotationId, versionNumber, actorId)`**:
  - Validates version is in `DRAFT` status.
  - Validates line items exist and commercial terms are populated.
  - Transitions version status to `UNDER_REVIEW`.
  - Records an activity log entry `SUBMITTED_FOR_REVIEW`.
- **`applyApprovalProof(organizationId, quotationId, versionNumber, dto, actorId)`**:
  - Validates version is in `UNDER_REVIEW` status.
  - Enforces basic 2-eyes segregation of duties:
    ```typescript
    if (version.createdBy && version.createdBy === actorId) {
      throw new DomainError(
        'Segregation of duties violation: Submitter cannot approve their own quotation',
      );
    }
    ```
  - Accepts `ApplyApprovalProofDto`:
    ```typescript
    export const ApplyApprovalProofSchema = z.object({
      approvalProofDigest: z.string().min(1),
      approvalProof: z.record(z.unknown()),
    });
    ```
  - Updates version status to `APPROVED` and stores `approvalProofDigest` and `approvalProof`.
  - Records an activity log entry `APPROVAL_APPLIED`.

### 4.2 Presentation Layer & RBAC Guards

In `src/modules/quotations/presentation/controllers/quotation-version-controller.ts`:

- Endpoint: `POST /api/v1/quotations/:id/versions/:versionNumber/approve`
- Guard: `RbacGuard.assertPermission(req, 'quotation:approve')`
- Successfully restricts approval proof submission to actors holding the `quotation:approve` permission.

### 4.3 Missing Elements in Current Implementation

- No policy engine to determine _whether_ an approval is required or _which_ rules apply.
- No dynamic routing based on margin, discount, grand total, or payment terms.
- No multi-stage approval sequences (e.g., Technical Review $\rightarrow$ Commercial Review $\rightarrow$ Executive Board).
- No parallel review logic (e.g., Any-1 vs All-N approvers).
- No proof signature verification or cryptographic binding to version contents.
- No delegation, escalation, or rejection with revision workflows.

---

## 5. Existing Permissions and Security Controls

### 5.1 System Permission Catalog

The database contains **42 system permissions** seeded across migrations 001, 003, 004, 005, 006, and 008.

Permissions relevant to commercial workflows and approvals:

| Category    | Code                        | Name                            | Description                                        |
| :---------- | :-------------------------- | :------------------------------ | :------------------------------------------------- |
| `quotation` | `quotation:create`          | Create Quotations               | Can create new quotation drafts                    |
| `quotation` | `quotation:read_technical`  | Read Quotations (Technical)     | Can read technical BOM details (costs masked)      |
| `quotation` | `quotation:read_commercial` | Read Quotations (Commercial)    | Can read sell prices and customer terms            |
| `quotation` | `quotation:read_cost`       | Read Quotations (Internal Cost) | Can read internal purchase costs and gross margins |
| `quotation` | `quotation:edit_draft`      | Edit Quotation Drafts           | Can modify draft versions and line items           |
| `quotation` | `quotation:submit_approval` | Submit Quotations for Approval  | Can submit draft for approval review               |
| `quotation` | `quotation:approve`         | Approve Quotations              | Can apply approval proofs and authorize quotations |
| `quotation` | `quotation:send`            | Send Quotations                 | Can mark approved quotations as sent               |
| `quotation` | `quotation:cancel`          | Cancel Quotations               | Can cancel active or draft quotations              |

### 5.2 Role-to-Permission Mappings

In migration 008, the system roles are mapped as follows:

- **`SALES_ENGINEER`**: Has `quotation:create`, `quotation:read_technical`, `quotation:read_commercial`, `quotation:edit_draft`, `quotation:submit_approval`. **Does NOT have `quotation:approve`** or `quotation:read_cost`.
- **`SALES_MANAGER`**: Has all sales engineer permissions plus `quotation:read_cost`, `quotation:approve`, `quotation:send`, and `quotation:cancel`.
- **`FINANCE_CONTROLLER`**: Has all quotation permissions, including `quotation:read_cost` and `quotation:approve`.
- **`MANAGING_DIRECTOR`**: Has all quotation permissions, including `quotation:read_cost` and `quotation:approve`.

---

## 6. Existing Database Structures and Constraints

### 6.1 Database Tables & Immutability Triggers

Migrations 008, 009, and 010 established the quotation data tier:

- **`quotations`**:
  - Scoped by `organization_id` foreign key.
  - Unique constraint: `(organization_id, quotation_number)`.
  - Composite foreign key to CRM: `(organization_id, customer_id) REFERENCES customers(organization_id, id)`.
- **`quotation_versions`**:
  - Composite primary key / unique constraint: `(organization_id, id)` and `(quotation_id, version_number)`.
  - Stores `status`, `approval_proof_digest`, `approval_proof` (JSONB).
  - Protected by trigger: `trg_enforce_quotation_version_immutability` executing `enforce_quotation_version_immutability()`.
- **`quotation_line_items`**:
  - Composite foreign keys: `(organization_id, quotation_version_id)` and `(organization_id, product_id)`.
  - Protected by trigger: `trg_enforce_quotation_line_item_immutability` executing `enforce_quotation_line_item_immutability()`.
- **`quotation_activities`**:
  - Scoped by `organization_id` and composite foreign key `(organization_id, quotation_id)`.

### 6.2 PostgreSQL RLS Policies

All 4 quotation tables enforce:

```sql
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations FORCE ROW LEVEL SECURITY;
```

Restricted by:

```sql
CREATE POLICY quotation_tenant_isolation ON quotations
  FOR ALL TO automora_app
  USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);
```

---

## 7. Existing Tests and Verification Evidence

- Total test suites: **39 passing**
- Total unit and integration tests: **159 passing**
- Approval and security suites currently active:
  - `src/modules/quotations/__tests__/quotation-approval-authorization.test.ts`:
    - Asserts `SALES_ENGINEER` cannot call approve endpoint (`ForbiddenError`).
    - Asserts submitter cannot approve own quotation (`DomainError: Segregation of duties violation`).
    - Asserts authorized approver (`SALES_MANAGER`) can apply proof and transitions to `APPROVED`.
  - `src/modules/quotations/__tests__/quotation-version-immutability-hardening.test.ts`:
    - Asserts locked version blocks financial mutation.
    - Asserts status transition cannot sneak in financial changes.
  - `src/modules/quotations/__tests__/quotation-line-item-immutability.test.ts`:
    - Asserts line items in locked versions cannot be inserted, updated, or deleted.

---

## 8. Requirement-by-Requirement Capability Matrix

The following matrix evaluates the 15 Phase 4 requirements against the existing codebase:

| #   | Phase 4 Requirement                  |          Status           | Detailed Analysis & Evidence                                                                                                                                           |
| :-- | :----------------------------------- | :-----------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Configurable approval policies**   |    **Not implemented**    | No database tables, entities, or services exist to store or configure approval matrices or criteria.                                                                   |
| 2   | **Immutable policy versioning**      |    **Not implemented**    | No policy revision tracking or historical versioning mechanism exists.                                                                                                 |
| 3   | **Deterministic rule evaluation**    |    **Not implemented**    | No rule engine evaluates quotation properties against thresholds or generates required approval plans.                                                                 |
| 4   | **Threshold-based approvals**        |    **Not implemented**    | Margin and discount thresholds are specified in design docs (`QUOTATION_CALCULATION_SPEC.md`), but no evaluation logic exists in code.                                 |
| 5   | **Sequential & parallel stages**     |    **Not implemented**    | Quotations only have a single binary `UNDER_REVIEW` state. Multi-stage routing is absent.                                                                              |
| 6   | **Role & user-specific approvers**   | **Partially implemented** | Role permission `quotation:approve` exists; however, assigning approval requests to specific users or stages is not implemented.                                       |
| 7   | **Separation of duties (4-eyes)**    | **Partially implemented** | `QuotationLifecycleService` prevents submitter self-approval (`actorId !== version.createdBy`). Multi-stage separation of duties does not exist.                       |
| 8   | **Delegation (proxy/out-of-office)** |    **Not implemented**    | No schema or service model exists for delegating approval authority or tracking proxy approvals.                                                                       |
| 9   | **Escalation (SLA / timeouts)**      |    **Not implemented**    | Documented in `AUTOMATION_ENGINE.md`, but no background scheduler or escalation logic is implemented.                                                                  |
| 10  | **Rejection & revision-required**    | **Partially implemented** | Quotations support `CANCELLED` and revision branching (`branchRevision`), but no formal rejection workflow returning a version to draft with reviewer comments exists. |
| 11  | **Resubmission workflow**            | **Partially implemented** | Users can branch a new revision and submit it. Re-evaluating rules on the same draft version after editing is not supported.                                           |
| 12  | **Immutable decision history**       | **Partially implemented** | `quotation_activities` logs events, but lacks PostgreSQL database-level immutability triggers and has no approval-specific decision tables.                            |
| 13  | **Exact quotation-version binding**  | **Partially implemented** | Columns `approval_proof_digest` and `approval_proof` exist in `quotation_versions`, but lack HMAC/digital signature verification and content-hash validation.          |
| 14  | **Notification integration**         |    **Not implemented**    | No event dispatching or notification hooks exist when approval requests are created, approved, or rejected.                                                            |
| 15  | **Concurrency and idempotency**      | **Partially implemented** | Transactions use `TenantTransaction.run()`, but approval endpoints lack row-level locking (`SELECT ... FOR UPDATE`) and optimistic concurrency checks.                 |

---

## 9. Security & Architectural Gaps (The 10 Audit Questions)

### Question 1: Can a quotation be marked approved without a valid approval proof?

- **Application Layer:** `QuotationLifecycleService.applyApprovalProof()` requires `ApplyApprovalProofDto` containing `approvalProofDigest: z.string().min(1)` and `approvalProof: z.record(z.unknown())`. However, it performs **no cryptographic signature verification** or schema inspection of the proof payload.
- **Database Layer (Vulnerability):** In table `quotation_versions`, there is **no check constraint** requiring `approval_proof_digest IS NOT NULL` when `status = 'APPROVED'`. A direct SQL update or rogue service query could transition `status` to `'APPROVED'` without any proof.
- **Severity:** **HIGH**. Database constraint required: `CHECK (status != 'APPROVED' OR (approval_proof_digest IS NOT NULL AND approval_proof IS NOT NULL))`.

### Question 2: Can an unauthorized user invoke approval-related endpoints?

- **Analysis:** Protected at controller layer by `RbacGuard.assertPermission(req, 'quotation:approve')`. Users without this permission (e.g., `SALES_ENGINEER`) receive `ForbiddenError`. Verified in `quotation-approval-authorization.test.ts`.
- **Severity:** **ACCEPTABLE**. RBAC enforcement is functioning as designed.

### Question 3: Can a submitter approve their own quotation?

- **Analysis:** `QuotationLifecycleService.applyApprovalProof()` enforces:
  ```typescript
  if (version.createdBy && version.createdBy === actorId) {
    throw new DomainError(
      'Segregation of duties violation: Submitter cannot approve their own quotation',
    );
  }
  ```
- **Limitation:** Only checks the initial creator `version.createdBy`. In a multi-stage workflow, a user who approved Stage 1 could potentially approve Stage 2 unless an approval matrix tracks prior approver IDs.
- **Severity:** **MEDIUM**. Acceptable for single-step, must be extended for multi-stage.

### Question 4: Can a quotation change after approval without invalidating its proof?

- **Analysis:** In migration 010, `enforce_quotation_version_immutability()` guards financial totals, discounts, line items, and terms.
- **Vulnerability (CRIT/HIGH):** The trigger checks:
  ```sql
  IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
    IF NEW.version_number != OLD.version_number OR
       NEW.base_subtotal != OLD.base_subtotal OR
       ...
       NEW.terms_and_conditions IS DISTINCT FROM OLD.terms_and_conditions
    THEN
      RAISE EXCEPTION '...';
    END IF;
  ```
  **`approval_proof` and `approval_proof_digest` are omitted from the immutability check!**  
  An attacker with SQL access can execute `UPDATE quotation_versions SET approval_proof_digest = 'tampered' WHERE status = 'APPROVED'` and the trigger will permit it!
- **Severity:** **CRITICAL**. The immutability trigger must include `approval_proof` and `approval_proof_digest`.

### Question 5: Is the proof bound to organization, quotation ID, exact version, digest and policy?

- **Analysis:** Documentation (`QUOTATION_REVISION_SPEC.md`) specifies binding to `organizationId`, `quotationId`, `versionId`, `contentDigest`, and `policyVersion`.
- **Implementation Reality:** `ApplyApprovalProofDto` accepts an untyped JSON object (`z.record(z.unknown())`). It does not verify that the payload matches the target version ID, content hash, or policy.
- **Severity:** **HIGH**. Cryptographic HMAC or content-digest validation must be implemented in the approval service.

### Question 6: Is replay of an earlier approval proof prevented?

- **Analysis:** When branching a new revision (`QuotationRevisionHelper.buildBranchVersionProps`), proof fields are reset to `null`.
- **Vulnerability:** Because `applyApprovalProof()` does not inspect the proof contents or verify that the embedded version ID matches the target version, an attacker could replay Rev 0's proof payload when approving Rev 1.
- **Severity:** **HIGH**. Must verify that the signed proof contains `versionId` and `contentDigest` matching the current record.

### Question 7: Can a direct SQL operation bypass approval-related protections?

- **Analysis:** The database trigger `trg_enforce_quotation_version_immutability` only fires when `OLD.status IN ('APPROVED', 'SENT', ...)`.
- **Vulnerability:** When `OLD.status = 'DRAFT'` or `'UNDER_REVIEW'`, a direct SQL update `UPDATE quotation_versions SET status = 'APPROVED' WHERE id = ...` succeeds without executing the segregation of duties check or providing an approval proof.
- **Severity:** **HIGH**. Add database check constraints and a trigger validating status transitions.

### Question 8: Are tenant boundaries enforced by composite foreign keys and RLS?

- **Analysis:** All tables (`quotations`, `quotation_versions`, `quotation_line_items`, `quotation_activities`) enforce `FORCE ROW LEVEL SECURITY`, tenant isolation policies using `app.current_tenant_id`, and composite foreign keys `(organization_id, referenced_id)`.
- **Severity:** **ACCEPTABLE / VERIFIED**.

### Question 9: Can two concurrent requests produce inconsistent approval states?

- **Analysis:** In `PostgresQuotationVersionRepository`:
  - `findByVersionNumber` does not use `SELECT ... FOR UPDATE`.
  - `applyApprovalProof` executes:
    ```sql
    UPDATE quotation_versions
    SET status = 'APPROVED', approval_proof_digest = $3, approval_proof = $4
    WHERE id = $1 AND organization_id = $2
    ```
    It lacks an optimistic predicate (e.g. `AND status = 'UNDER_REVIEW'`).
- **Vulnerability:** Two concurrent approval requests could race, resulting in duplicate activity logs or conflicting proof metadata.
- **Severity:** **MEDIUM**. Row locking (`FOR UPDATE`) or optimistic status predicates are needed.

### Question 10: Are approval decisions or related events mutable?

- **Analysis:** `quotation_activities` is append-only in the application repository, but **has no database trigger preventing UPDATE or DELETE**. Furthermore, Phase 4 has no approval decision history table yet.
- **Severity:** **HIGH**. Phase 4 approval decision tables must have PostgreSQL triggers preventing `UPDATE` and `DELETE`.

---

## 10. Dependencies for Phase 4

Phase 4 depends directly on four foundational subsystems:

1. **Organization & RBAC Subsystem (`@/modules/organization`):**
   - Provides tenant boundary (`organization_id`), user management, roles, and permission resolution.
   - Phase 4 approver assignment will resolve users holding specific permissions or belonging to specific roles.
2. **Quotation Core Subsystem (`@/modules/quotations`):**
   - Provides the target entities (`QuotationVersion`, `QuotationLineItem`), financial figures (margin, discount, total), and lifecycle states.
   - Quotation version locking and revision branching must orchestrate with the approval workflow.
3. **Database & RLS Infrastructure (`@/shared/infrastructure/database`):**
   - `TenantTransaction.run()` ensures all approval matrix operations run within tenant context.
   - Composite foreign keys and `FORCE ROW LEVEL SECURITY` are mandatory for all new Phase 4 tables.
4. **Audit & Event Primitives:**
   - Append-only activity logging and event dispatching for approver notifications.

---

## 11. Recommended Implementation Boundaries

To preserve the Modular Monolith architecture and conform to `AGENTS.md`:

```mermaid
flowchart LR
    subgraph QuotationsModule ["@/modules/quotations"]
        QV["Quotation Version (Status, Financials)"]
        QLS["QuotationLifecycleService"]
    end

    subgraph ApprovalsModule ["@/modules/approvals (NEW)"]
        APE["ApprovalPolicyEngine"]
        APM["Approval Policy Matrix (Rules & Stages)"]
        ARE["ApprovalRequestEntity & Decisions"]
        APS["ApprovalWorkflowService"]
    end

    subgraph OrgModule ["@/modules/organization"]
        RBAC["Roles & Permissions Engine"]
    end

    QV -- "Submit for Approval (Event/Call)" --> APS
    APS --> APE
    APE -- "Evaluate Rules against Version Financials" --> APM
    APS -- "Resolve Approver Eligibility" --> RBAC
    APS -- "On Final Approval: Generate Cryptographic Proof" --> QLS
    QLS -- "Apply Proof & Lock Version" --> QV
```

### Module Boundary Guidelines:

- **`@/modules/approvals` (New Module):**
  - Owns policy definitions, rule condition evaluation, stage progression, approval requests, approver assignments, delegations, and immutable decision logs.
  - Exposes clean public entry points via `@/modules/approvals`.
- **`@/modules/quotations`:**
  - Remains the owner of quotation domain entities, BOM line items, and financial calculations.
  - Consumes `@/modules/approvals` to request policy evaluation and verify approval proofs.
  - **No deep cross-module imports permitted.**

---

## 12. Open Questions Requiring Domain Decisions

Before Phase 4 Step 1 (Architecture & ADR), the following domain decisions must be formally approved:

1. **Policy Hierarchy & Granularity:**
   - Are approval policies defined per organization globally, or can they vary by customer segment (e.g. Enterprise vs SME) or product line (e.g. Turnkey Automation vs Component Distribution)?
2. **Multi-Currency Threshold Normalization:**
   - How should currency conversions be handled when evaluating absolute value thresholds (e.g. grand total $> \$100,000$)? Does the policy evaluate base currency (`base_grand_total`) exclusively?
3. **Approver Availability & Fallback:**
   - If an assigned approver is deactivated, removed from the organization, or on leave without a configured proxy, what is the fallback mechanism? (e.g. Escalate to Org Admin, or block progression?)
4. **Rejection Semantics:**
   - When an approver rejects a quotation, does the version return to `DRAFT` for correction, or must the quotation remain permanently locked as `REJECTED`, requiring a new revision (`rev + 1`) to be branched?
5. **Parallel Stage Approver Consensus:**
   - In parallel stages, what consensus rules are supported?
     - `UNANIMOUS` (All approvers in stage must approve)
     - `CONSENSUS_THRESHOLD` (At least $M$ of $N$ must approve)
     - `FIRST_RESPONDER` (Any 1 approver suffices)

---

## 13. Risks and Recommended Mitigations

| Risk                                       |  Impact  | Recommended Mitigation                                                                                                                                               |
| :----------------------------------------- | :------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Proof Tampering via SQL**                | CRITICAL | Amend database trigger `trg_enforce_quotation_version_immutability` to explicitly forbid updates to `approval_proof` and `approval_proof_digest` on locked versions. |
| **Unverified Proof Replay**                |   HIGH   | Require HMAC-SHA256 signature and embedded `(organization_id, quotation_id, version_number, content_digest)` inside every proof payload.                             |
| **Draft Version Direct Status Escalation** |   HIGH   | Add database check constraint: `CHECK (status != 'APPROVED' OR (approval_proof_digest IS NOT NULL AND approval_proof IS NOT NULL))`.                                 |
| **Concurrent Approver Race Conditions**    |  MEDIUM  | Use `SELECT ... FOR UPDATE` on approval request records and add optimistic status predicates (`WHERE status = 'PENDING'`) on decision updates.                       |
| **Activity History Tampering**             |  MEDIUM  | Add PostgreSQL append-only triggers preventing `UPDATE` and `DELETE` on all approval decision and audit tables.                                                      |

---

## 14. Final Audit Verdict & Conditions

### Executive Verdict: **PASS WITH CONDITIONS**

The Automora repository baseline is sound, robust, and capable of supporting Phase 4. All 159 tests pass, multi-tenancy RLS isolation is enforced, and file size governance is maintained.

### Conditions for Proceeding to Phase 4 Step 1:

1. **Architectural Decision Record (ADR):** Formulate ADR-0011 establishing the `@/modules/approvals` boundary, schema design, cryptographic proof verification mechanism, and multi-stage workflow engine.
2. **Database Immutability Patch:** In the Phase 4 database migration, harden `enforce_quotation_version_immutability()` to include `approval_proof` and `approval_proof_digest`, and enforce that `status = 'APPROVED'` requires a non-null proof.
3. **Cryptographic Proof Binding:** Standardize the proof payload contract to cryptographically bind tenant ID, quotation ID, version number, line-item content digest, policy version, and approver user IDs.
4. **Formalize Rejection Workflow:** Define domain state transitions and DTOs for returning feedback and handling revision branching upon rejection.
5. **No Code Implementation in Step 0:** Verify that no Phase 4 production code, tables, or APIs have been created in Step 0.
6. **Obtain Human Approval:** Present this report and await formal user authorization before executing Phase 4 Step 1.
