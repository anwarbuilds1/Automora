# Phase Plan: Phase 4 — Approval Policy Engine & Multi-Tier Matrix

**Document ID:** `docs/11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md`  
**Phase ID:** `PROD-PHASE-04`  
**Document Version:** 1.0.0  
**Effective Date:** 2026-11-15  
**Primary AI Coordinator:** Antigravity AI  
**Assigned Human Owner / Lead:** Human Engineering Leadership  
**Lifecycle Status:** `APPROVED` (Plan & Architecture Approved; Implementation `FROZEN` at Step 2A.1)  
**Target Platform Milestone:** v0.4.0-alpha  
**Target Completion Date:** Pending Step 2A.1 Human Authorization  
**Direct Upstream Dependencies:** `PROD-PHASE-03.2` (Quotation Engine & Deterministic Financials — `VERIFIED`)  
**Direct Downstream Dependents:** `PROD-PHASE-05` (PDF Proposal Generation & Dispatch — `PROPOSED`)  
**Applicable ADRs:** [ADR-0006](../../10-decisions/adr/ADR-0006-quotation-approval-and-revision-invariants.md), [ADR-0010](../../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)  
**Authoritative Security Contract:** [`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`](../../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md), [`docs/audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md`](../../audits/PHASE_4_FINAL_CLOSURE_CORRECTIONS.md)

---

## 1. Phase Metadata & Governance Boundary

### 1.1 Strict 7-Tier Approval Boundary Matrix

To eliminate ambiguity regarding the status of `PROD-PHASE-04`, the 7 distinct governance dimensions are codified below:

| Governance Dimension                  |        Status        | Authorizer / Source             | Exact Scope & Meaning                                                                 |
| :------------------------------------ | :------------------: | :------------------------------ | :------------------------------------------------------------------------------------ |
| **1. Phase Scope Approval**           |    **`APPROVED`**    | Human Engineering Team          | Scope defined in Section 3 is formally approved.                                      |
| **2. Architecture & Design Approval** |    **`APPROVED`**    | 25+ Adversarial Security Audits | Modular monolith, KMS ECDSA signing, RFC 8785 digest, dual-key HMAC tickets ratified. |
| **3. Step Execution Plan Approval**   |    **`APPROVED`**    | Human Engineering Team          | 11-step granular decomposition (Steps 2A.1 to 2G) approved.                           |
| **4. Implementation Authorization**   | **`NOT AUTHORIZED`** | **`FROZEN`** at Step 2A.1       | **Zero authorization to write code or execute migrations.**                           |
| **5. Implementation Status**          |  **`NOT STARTED`**   | Engineering Reality             | Exactly 0 lines of code in `src/modules/approvals/`; 0 migrations.                    |
| **6. Technical Verification Status**  |  **`NOT VERIFIED`**  | Vitest Test Suite               | No code exists to test; cannot be marked verified.                                    |
| **7. Human Acceptance Status**        |    **`PENDING`**     | Human Leadership                | Deliverables do not yet exist; awaiting future implementation.                        |

> [!CRITICAL]
> **Implementation Boundary Mandate:**  
> Approval of this phase plan and its threat model authorizes **only the planning baseline**.  
> **DO NOT INFER IMPLEMENTATION AUTHORIZATION FROM AN APPROVED PHASE PLAN.**  
> Step 2A.1 (`PROD-004.1`) remains strictly **FROZEN** until an explicit authorization record (`AUTH-...`) is issued in [`HUMAN_AUTHORIZATION_REGISTER.md`](../HUMAN_AUTHORIZATION_REGISTER.md).

---

## 2. Executive Summary & Value Proposition

In industrial automation and process engineering, quotations represent legally, commercially, and operationally binding contractual commitments. An unvetted quotation dispatched with compressed gross margins, unapproved discount schedules, or unfulfillable technical BOMs can cause catastrophic financial losses and existential commercial liabilities.

`PROD-PHASE-04` introduces an autonomous bounded context `@/modules/approvals` that operates with `@/modules/quotations` and `@/modules/organization` within Automora's Modular Monolith architecture.

The engine evaluates quotation revisions against configurable tenant approval policies, determines required approval tiers (e.g. Sales Manager, Finance Controller, Managing Director), routes approval requests, enforces cryptographic signer authenticity, and guarantees immutable commercial finalization.

---

## 3. Scope & Explicit Boundaries

### In Scope

1. **Approval Policy Configuration:** Tenant-scoped rules triggered by gross margin percentage floor (< 15%), total contract value, line-item discounts, and credit payment terms.
2. **Multi-Stage Approval Routing:** Sequential and parallel approval stages, quorum thresholds (e.g. 1-of-N, all-of-N), and dynamic approver resolution.
3. **Cryptographic Proof & Finalization Boundary:** Asymmetric AWS KMS signing (ECDSA P-256), RFC 8785 canonical content digests, dual-key HMAC split-knowledge tickets (`Ticket_signer` and `Ticket_verifier`), RFC 3161 trusted timestamps, and kernel-enforced finalization (`fn_finalize_quotation_approval`).
4. **Segregation of Duties (SoD):** Database-enforced rule preventing quotation creators or submitters from approving their own quotations.
5. **Terminal Rejection & Snapshot Branching:** Rejection permanently terminates the approval request and locks the quotation version; alterations require branching a new revision (`Rev N+1`).

### Out of Scope (Explicit Non-Goals for Phase 4)

- Automated customer PDF dispatch (Deferred to `PROD-PHASE-05`).
- Customer portal review and digital signature (Deferred to `PROD-PHASE-06`).
- Automatic Sales Order conversion (Deferred to `PROD-PHASE-07`).
- Background cron SLA escalation daemons (Synchronous on-demand evaluation implemented for MVP).

---

## 4. Success Criteria & Business KPIs

- **Financial Integrity:** 100% of quotations violating gross margin floors require executive authorization before customer dispatch.
- **Auditability:** 100% of approved quotation versions contain an independently verifiable cryptographic proof envelope.
- **Tamper Resistance:** Zero ability for compromised application credentials (`automora_app`) to forge an `APPROVED` status without dual-key HMAC tickets and KMS signatures.
- **Code Governance:** All implementation files strictly conform to the $\le 250$ LOC ceiling with zero ESLint module boundary violations.

---

## 5. Upstream & Downstream Dependencies

```mermaid
flowchart LR
    Upstream["PROD-PHASE-03.2<br/>(Quotation Engine & Financials)<br/>[VERIFIED]"] --> Phase4["PROD-PHASE-04<br/>(Approval Policy Engine)<br/>[APPROVED / FROZEN]"]
    Phase4 --> Downstream["PROD-PHASE-05<br/>(PDF Generation & Dispatch)<br/>[PROPOSED]"]
```

- **Required Inputs from Upstream (`PROD-PHASE-03.2`):** Immutably snapshotted `quotation_versions` with deterministic financial rollups (`base_grand_total`, `true_gross_margin_percent`, `financial_calculation_snapshot`).
- **Outputs Provided to Downstream (`PROD-PHASE-05`):** Approved quotation versions with cryptographic proof envelopes verified by `IAuthoritativeApprovalVerifier`.

---

## 6. Architecture & ADR Alignment

- **Pattern:** Modular Monolith under `src/modules/approvals/`.
- **Public Boundary:** Inter-module communication occurs strictly through `@/modules/approvals` public exports. Deep imports are prohibited.
- **Edge Compatibility:** Designed to execute within Cloudflare Workers isolates targeting Supabase-managed PostgreSQL 16+ via transaction poolers ([ADR-0010](../../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)).
- **Cryptographic Trust Model:** Asymmetric AWS KMS signing (ECDSA P-256 / SHA-256) with non-exportable hardware security module (HSM) keys.

---

## 7. Data Modeling & Database Migrations

### 7.1 New Tables (Planned for Migration 011 & 012)

1. `approval_policies`: Tenant approval policy definitions (`organization_id`, `name`, `is_active`, `priority`).
2. `approval_policy_rules`: Specific trigger conditions (margin floor, total amount, discount %).
3. `approval_policy_stages`: Ordered approval stages (e.g. Stage 1: Technical, Stage 2: Commercial).
4. `approval_requests`: Active approval workflows bound to a specific `quotation_version_id`.
5. `approval_stage_instances`: Instantiated stages per request with status and deadlines.
6. `approval_decision_records`: Immutable logs of individual approver decisions with provenance signatures.
7. `approval_delegations`: Time-bound out-of-office delegation rules.
8. `approval_step_up_challenges`: 32-byte CSPRNG random nonces for FIDO2 WebAuthn intent verification.
9. `approval_consumed_tickets`: Atomic single-use ticket ledger preventing HMAC replay attacks.
10. `approval_verification_keys`: Dedicated table storing HMAC verification secrets with `REVOKE ALL` from `automora_app`.

### 7.2 Kernel RLS & Database Privileges

- Every table enforces PostgreSQL `FORCE ROW LEVEL SECURITY`.
- `REVOKE UPDATE (status, approval_proof_digest, approval_proof, approved_by, approved_at) ON public.quotation_versions FROM automora_app`.
- Status transition to `APPROVED` gated strictly behind `fn_finalize_quotation_approval()` (`SECURITY DEFINER`).

---

## 8. Domain Entities & Business Rules

### Core Invariants

1. **Immutable Rejection:** A quotation version rejected in approval cannot be reopened. It transitions to `REJECTED`, requiring branching to `Rev N+1` in `DRAFT`.
2. **Segregation of Duties:** Submitter and creator are strictly excluded from approving, verified via null-safe `NOT EXISTS` anti-join.
3. **Deterministic Content Digest:** Digest calculated via RFC 8785 JSON Canonicalization Scheme (JCS) across 13 canonical fields.

---

## 9. Application Services, DTOs & Workflows

### Services Planned

- `ApprovalPolicyService`: Policy authoring and rule evaluation.
- `ApprovalRoutingEngine`: Dynamic approver resolution and quorum checking.
- `ApprovalDecisionService`: Ingestion of authenticated decision command envelopes.
- `ApprovalFinalizationService`: Coordination of KMS signing, ticket generation, and database finalization.

---

## 10. API Contracts Planned

| Method | Endpoint                                   | Authorization      | Description                                      |
| :----- | :----------------------------------------- | :----------------- | :----------------------------------------------- |
| `POST` | `/api/v1/approvals/requests`               | `quotation:submit` | Submit quotation version for approval routing    |
| `GET`  | `/api/v1/approvals/requests/:id`           | `approvals:view`   | Inspect approval progress and stage decisions    |
| `POST` | `/api/v1/approvals/requests/:id/decisions` | `approvals:decide` | Record approver decision (Approve/Reject)        |
| `GET`  | `/api/v1/approvals/inbox`                  | `approvals:view`   | Paged list of pending approvals for current user |

---

## 11. UI/UX Specifications

- **Views:** Approval Inbox (pending tasks), Approval Detail View (diff viewer vs previous revision), Policy Matrix Builder.
- **Visual Safety Key:** 4-byte uppercase hex (`SHA-256(digest)[0..3]`) displayed prominently in UI to guarantee "What You See Is What You Sign" (WYSIWYS).

---

## 12. Security & Trust Boundary Specification

Detailed in [`docs/audits/PHASE_4_FINAL_SECURITY_CONTRACT.md`](../../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md):

- **Dual-Key Split-Knowledge HMAC Tickets:** `Ticket_signer` and `Ticket_verifier` required by PostgreSQL kernel to finalize approval.
- **FIDO2 Hardware Attestation:** WebAuthn credentials embedded in final proof envelope.
- **RFC 3161 Trusted Timestamping:** Cryptographic proof that decision occurred prior to any subsequent credential revocation.

---

## 13. Testing Strategy & Quality Gates

- **Unit Tests:** Rule evaluation, JCS canonical digest computation, fixed-point margin comparisons.
- **Integration Tests:** Approval request state machine transitions against live PostgreSQL.
- **Adversarial Security Tests:**
  - Direct SQL injection bypass attempts using `automora_app`.
  - Replay attacks on HMAC tickets.
  - Submitter self-approval circumvention attempts.
  - Cross-tenant approval leakage.
- **Quality Gates:** 100% compliance with `check-size` ($\le 250$ LOC), `lint`, `typecheck`, `format:check`, `test`, `lint:links`.

---

## 14. Step-by-Step Implementation Breakdown (11 Granular Steps)

| Step ID       | Step Title                                   | Primary Role        | Scope & Deliverables                              |   Status   |
| :------------ | :------------------------------------------- | :------------------ | :------------------------------------------------ | :--------: |
| **Step 2A.1** | **Approval Schema & Storage Foundation**     | Database Specialist | Tables, composite FKs, RLS, Migration 011         |  `FROZEN`  |
| **Step 2A.2** | **Kernel Finalization Stored Procedure**     | Database Specialist | `fn_finalize_quotation_approval`, HMAC validation | `PROPOSED` |
| **Step 2B**   | **Policy Domain Entities & Invariants**      | Backend Engineer    | Domain entities, value objects, Zod schemas       | `PROPOSED` |
| **Step 2C**   | **Policy Repository & Application Service**  | Backend Engineer    | Repositories, policy evaluation engine            | `PROPOSED` |
| **Step 2D**   | **Decision Engine & Segregation of Duties**  | Backend Engineer    | Request lifecycle, stage transitions, SoD check   | `PROPOSED` |
| **Step 2E**   | **Cryptographic Signing & Proof Envelope**   | Security Specialist | KMS integration, RFC 8785 digest, RFC 3161 TSA    | `PROPOSED` |
| **Step 2F**   | **Presentation Controllers & API Endpoints** | Backend Engineer    | Express routes, AuthGuard, RbacGuard              | `PROPOSED` |
| **Step 2G**   | **Adversarial Penetration & Security Audit** | Security Auditor    | Full adversarial verification report              | `PROPOSED` |

---

## 15. Non-Functional Requirements (NFRs)

- **Latency:** Approval policy evaluation $< 50$ms at p95.
- **Availability:** Fail-closed security architecture. If KMS or database finalizer is unreachable, approval remains pending.
- **Zero LOC Violations:** Every single source file $\le 250$ LOC.

---

## 16. Rollback & Disaster Recovery

- **Reversible Migrations:** Migration 011 and 012 provided with tested `.down.sql` scripts.
- **Fail-Safe Revocation:** Key revocation policy strictly checks $t_{\text{decision}} < \text{revoked\_at}$, ensuring historical signed approvals remain valid.

---

## 17. Documentation Deliverables

- [ ] Update `docs/04-workflows/APPROVAL_WORKFLOW.md` with final API and state machine.
- [ ] Update `docs/06-api/API_CONTRACTS.md` with approval endpoints.
- [ ] Author admin guide in `docs/09-guides/administrator/APPROVAL_CONFIGURATION.md`.
- [ ] Reconcile `docs/11-ai-development/IMPLEMENTATION_STATE.md`.

---

## 18. Open Decisions & Technical Risks

| Risk / Open Decision                         | Severity | Mitigation Strategy                                    |     Decision State     |
| :------------------------------------------- | :------: | :----------------------------------------------------- | :--------------------: |
| **AWS KMS Regional Latency on Edge Workers** |   Low    | Cloudflare Workers async fetch to AWS KMS REST API     | Acceptable ($< 150$ms) |
| **FIDO2 Browser Compatibility in Field**     |   Low    | Fallback to standard TOTP step-up for low-value quotes |    Under Evaluation    |

---

## 19. Change History & Approval Sign-offs

| Date       | Version | Contributor / Agent | Reviewer               | Summary of Changes                                                                               |    Lifecycle Status    |
| :--------- | :-----: | :------------------ | :--------------------- | :----------------------------------------------------------------------------------------------- | :--------------------: |
| 2026-11-15 |  1.0.0  | Antigravity AI      | Human Engineering Team | Synthesized authoritative phase plan; codified 11 implementation steps; marked Step 2A.1 FROZEN. | `APPROVED (Plan Only)` |
