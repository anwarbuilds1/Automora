# Task Lifecycle & Continuous Plan Maintenance: Automora

**Document Version:** 1.1.0  
**Effective Date:** 2026-11-15  
**Document Owner:** Antigravity AI (Implementation Coordinator) & Human Engineering Leadership  
**Status:** APPROVED BASELINE  
**Governing Documents:** [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), [Multi-Contributor Coordination](MULTI_CONTRIBUTOR_COORDINATION.md), [Human Authorization Register](HUMAN_AUTHORIZATION_REGISTER.md), [Phase Plan Register](PHASE_PLAN_REGISTER.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Purpose & Mandate

Automora is developed through collaboration between multiple human contributors ("vibe coders") and specialized AI coding agents coordinated by Antigravity.

To prevent uncoordinated modifications, duplicate initiatives, silent architectural drift, and phantom completions, **every development activity must follow a deterministic, auditable 18-step task lifecycle**.

A chat instruction or conversational agreement is **never** a permanent project decision. An initiative becomes real only when assigned a stable Task ID and committed to the repository planning manifests.

---

## 2. Stable Identifier Namespaces & Scoping Rules

To eliminate confusion between high-level roadmaps, discrete implementation tasks, infrastructure investigations, discovery research, and governance mandates, Automora strictly separates identifiers into **8 distinct namespaces**:

### 2.1 The 8 Identifier Namespaces

| Namespace                      | Category               | Purpose & Description                                                                                             | Format / Syntax                                                   | Example                                                                                                             |
| :----------------------------- | :--------------------- | :---------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| **Product Phases**             | Architecture & Roadmap | High-level functional domain containers across the 20-stage industrial lifecycle.                                 | `PROD-PHASE-XX` (Parent) or `PROD-PHASE-XX[A/B/.1/.2]` (Subphase) | `PROD-PHASE-04` (Approval Policy Engine), `PROD-PHASE-02A` (CRM Foundation)                                         |
| **Product Tasks**              | Product Engineering    | Discrete feature initiatives, domain entities, services, APIs, and UI views executing within a product phase.     | `PROD-XXX` (Initiative) or `PROD-XXX.Y` (Step Task)               | `PROD-004` (Approval Matrix Engine), `PROD-004.1` (Step 2A.1: Approval Schema Foundation)                           |
| **Discovery Tasks**            | Customer Research      | Empirical customer discovery, workflow shadowing, problem validation scorecards, and design partner research.     | `DISC-XXX`                                                        | `DISC-001` (Customer Discovery Planning), `DISC-002` (Discovery Remediation), `DISC-003` (Discovery Reconciliation) |
| **Infrastructure Workstreams** | Edge Infrastructure    | Long-running hosting, runtime isolate, CI/CD, and deployment architecture evaluations.                            | `INFRA-WORKERS-XX` or `INFRA-XXX`                                 | `INFRA-WORKERS-01` (Workers Express Runtime Compatibility)                                                          |
| **Infrastructure Tasks**       | Edge Infrastructure    | Discrete exploratory spikes, staging integrations, or performance benchmarks within an infrastructure workstream. | `INFRA-XXX.Y`                                                     | `INFRA-WORKERS-01.1` (Native HTTP Bridge POC), `INFRA-WORKERS-01.2` (Staging Pooler Benchmark)                      |
| **Architecture Tasks**         | System Architecture    | Cross-cutting architectural evaluations, decision records (ADRs), and boundary restructurings.                    | `ARCH-XXX`                                                        | `ARCH-010` (Standardized Tech Stack & Edge Topology ADR), `ARCH-001`                                                |
| **Security Tasks**             | Security & Compliance  | Adversarial penetration reviews, cryptographic protocol designs, database RLS audits, and exception waivers.      | `SEC-XXX` or `SEC-RLS-XXX`                                        | `SEC-RLS-001` (Supabase Managed PostgreSQL RLS Plan), `SEC-EXC-2026-001`                                            |
| **Governance Tasks**           | Process & Planning     | Operating model, task lifecycle, multi-contributor protocols, documentation audits, and reusable templates.       | `GOV-XXX`                                                         | `GOV-001` (Master Plan & Operating Model), `GOV-002` (Planning Governance Hardening)                                |

### 2.2 Crucial Invariant: Phase IDs vs Task IDs

- **A Task ID is NEVER a Phase ID:**
  - `PROD-PHASE-04` is the **Phase Container** (Approval Policy Engine & Multi-Tier Matrix). It encompasses 11 implementation steps.
  - `PROD-004` is the **Initiative**.
  - `PROD-004.1` is **Step 2A.1** (Approval Schema & Storage Foundation).  
    Never reference a step or PR as `PROD-PHASE-04.1`; it must be referenced by its Task ID `PROD-004.1`.
- **Infrastructure Workstreams are NEVER Product Phases:**
  - `INFRA-WORKERS-01` is an independent technical workstream.
  - Its proof-of-concept `INFRA-WORKERS-01.1` is an infrastructure task, not a product phase step. It must never be conflated with `PROD-PHASE-04`.

### 2.3 Identifier Rules

1. **Immutable & Unique:** Once assigned, an ID is permanent even if the task is `CANCELLED` or `REJECTED`. Never renumber or reuse IDs.
2. **Universal Reference:** The Task ID must appear in:
   - Branch names: `feat/<TASK-ID>-<slug>`
   - PR titles: `<type>(<scope>): [<TASK-ID>] <description>`
   - Step execution plans: `Step Metadata -> Task ID`
   - Agent handoffs: `AGENT_HANDOFF_TEMPLATE.md -> Task ID`
   - Commit messages: `feat(approvals): [PROD-004.1] add policy schema`

---

## 3. The 18-Step Task Lifecycle

Every non-trivial initiative proceeds through this exact 18-step sequence:

```mermaid
flowchart TD
    subgraph Intake["1. Intake & Identification"]
        S1["1. Requirement Received"] --> S2["2. Check Master Plan"]
        S2 --> S3["3. Assign Task ID"]
        S3 --> S4["4. Document Scope & Value"]
    end

    subgraph ArchitecturalAlignment["2. Scoping & Alignment"]
        S4 --> S5["5. Identify Phase & Module"]
        S5 --> S6["6. Map Dependencies & ADRs"]
        S6 --> S7["7. Update Master & Phase Plans"]
    end

    subgraph AuthorizationGate["3. Authorization Gate"]
        S7 --> S8["8. Design & Adversarial Review"]
        S8 --> S9["9. Obtain Human Approval (MANDATORY)"]
    end

    subgraph Implementation["4. Step Execution & Testing"]
        S9 --> S10["10. Author Step Execution Plan"]
        S10 --> S11["11. Assign AI Agent Roles"]
        S11 --> S12["12. Implement within 250 LOC"]
    end

    subgraph Verification["5. Review & Verification"]
        S12 --> S13["13. Independent Reviewer Gate"]
        S13 --> S14["14. Execute All Quality Gates & Tests"]
        S14 --> S15["15. Record Verifiable Evidence"]
    end

    subgraph Closure["6. Acceptance & Reconciliation"]
        S15 --> S16["16. Reconcile Plans & IMPLEMENTATION_STATE"]
        S16 --> S17["17. Human Acceptance Gate (MANDATORY)"]
        S17 --> S18["18. Close Task & Land PR"]
    end
```

### Detailed Lifecycle Step Descriptions

1. **Requirement or Proposal Received:** Human contributor ("vibe coder") submits an operational need, user story, bug report, or architectural challenge.
2. **Existing Master Plan Checked:** Antigravity inspects `MASTER_DEVELOPMENT_PLAN.md` and `PHASE_PLAN_REGISTER.md` to verify whether the capability is already scoped, planned, or in progress.
3. **Task ID Assigned:** A unique identifier (`PROD-XXX`, `ARCH-XXX`, `INFRA-XXX`, `SEC-XXX`, `GOV-XXX`) is allocated and registered in the Master Plan registry.
4. **Scope and Business Value Documented:** The business objective, expected outcomes, target personas, and explicit non-goals are defined.
5. **Affected Product Phase Identified:** The initiative is explicitly linked to one of the 17 product phases (Phases 0–16) or an infrastructure workstream.
6. **Dependencies & Architectural Impact Identified:** Upstream prerequisites, downstream blockers, and relevant ADRs (`docs/10-decisions/adr/`) are mapped.
7. **Master & Phase Plans Updated:** The initiative is recorded as `PROPOSED` in `MASTER_DEVELOPMENT_PLAN.md` and the appropriate phase plan.
8. **Design Reviewed:** The architecture and security model are reviewed against system invariants (modular encapsulation, kernel multi-tenancy, deterministic math).
9. **Human Approval Obtained (MANDATORY GATE):** An authorized human contributor explicitly approves the plan, transitioning status to `APPROVED`. **AI agents cannot self-approve.**
10. **Step Execution Plan Created:** A detailed plan conforming to `docs/11-ai-development/templates/STEP_EXECUTION_PLAN_TEMPLATE.md` is authored.
11. **AI Agents Assigned:** Antigravity assigns specific implementation roles from the 10 specialized agent profiles.
12. **Implementation Performed within Approved Scope:** Code and tests are written strictly within declared module boundaries and under the 250 LOC ceiling.
13. **Independent Review Performed (MANDATORY GATE):** The _Independent Code & Plan Reviewer Agent_ (Role 10) conducts a fresh-context review of the diff and test results.
14. **Verification Executed:** Automated quality gates are run (`check-size`, `lint`, `typecheck`, `format:check`, `test`, `lint:links`).
15. **Evidence Recorded:** Test output, coverage reports, and adversarial security results are recorded in an audit report or PR description (`VERIFIED`).
16. **Relevant Plans & Implementation State Reconciled:** `IMPLEMENTATION_STATE.md`, phase plans, and task registry entries are updated to reflect completion (`AWAITING HUMAN ACCEPTANCE`).
17. **Human Acceptance Recorded (MANDATORY GATE):** The human authorizer reviews the verification evidence and formally accepts the deliverable.
18. **Task Closed:** PR is merged, branch deleted, and status finalized as `CLOSED` once project-state reconciliation is complete.

---

## 4. Mandatory Canonical Status Lifecycle

All tasks, phases, and initiatives across all Automora governance manifests must strictly use the following 11 canonical statuses. Do not collapse approval, authorization, implementation, verification, and closure into a single ambiguous status:

| Status                          | Exact Definition & Entry Condition                                                                                                                           |  Authorized Transitioner   |
| :------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------: |
| **`PROPOSED`**                  | Suggested and formulated; awaiting architectural review and scoping.                                                                                         |     Human or AI Agent      |
| **`APPROVED`**                  | Scope, design, or phase plan formally approved by human lead; **implementation is not automatically authorized**.                                            | **Human Authorizer ONLY**  |
| **`AUTHORIZED`**                | Explicitly permitted to execute implementation or research via an active `AUTH` entry in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md). | **Human Authorizer ONLY**  |
| **`IN PROGRESS`**               | Active implementation, research, or documentation modifications underway on a dedicated branch.                                                              |     Assigned AI Agent      |
| **`IMPLEMENTED`**               | Code or documentation written, committed to branch, and adhering to architectural boundaries.                                                                |     Assigned AI Agent      |
| **`VERIFIED`**                  | All required verification evidence exists; automated quality gates, live tests, and independent review pass.                                                 |   AI QA / Reviewer Agent   |
| **`CLOSED`**                    | Verification, documentation reconciliation, and required reviews are fully complete; PR merged; state synchronized.                                          | Implementation Coordinator |
| **`BLOCKED`**                   | Cannot proceed due to an unmet dependency, technical impediment, or failing invariant.                                                                       |     Human or AI Agent      |
| **`DEFERRED`**                  | Intentionally postponed to a subsequent release milestone or phase.                                                                                          | **Human Authorizer ONLY**  |
| **`FROZEN`**                    | Explicitly prohibited from proceeding until formal human review and authorization are granted.                                                               | **Human Authorizer ONLY**  |
| **`AWAITING HUMAN ACCEPTANCE`** | Technical work and verification are complete, but final formal human acceptance is outstanding.                                                              | Implementation Coordinator |

### Crucial Semantic Distinctions

- **`APPROVED` vs `AUTHORIZED`:** Approving a design, phase plan, or specification (`APPROVED`) is strictly distinct from authorizing implementation (`AUTHORIZED`). An approved plan cannot begin development without an active `AUTH` entry in [HUMAN_AUTHORIZATION_REGISTER.md](HUMAN_AUTHORIZATION_REGISTER.md).
- **`IMPLEMENTED` vs `VERIFIED`:** An agent that has written code has only `IMPLEMENTED` the feature. It cannot be marked `VERIFIED` until all automated tests pass against live PostgreSQL, link checks pass, file sizes are confirmed $\le 250$ LOC, and evidence is logged.
- **`VERIFIED` vs `AWAITING HUMAN ACCEPTANCE`:** An automated test pass and independent review prove technical verification, but only a human contributor can grant business acceptance. Once verified, the task enters `AWAITING HUMAN ACCEPTANCE`.
- **`AWAITING HUMAN ACCEPTANCE` vs `CLOSED`:** A task cannot be declared `CLOSED` until formal human acceptance is granted, the PR is merged, and [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) is reconciled.
- **`FROZEN` Tasks:** A task marked `FROZEN` (e.g. `PROD-004.1`, `INFRA-WORKERS-01.2`) is explicitly barred from execution. AI agents must halt immediately if asked to work on a frozen task.
- **Partial Progress Invariant:** If a task fails or is interrupted, the agent must update [IMPLEMENTATION_STATE.md](IMPLEMENTATION_STATE.md) to reflect actual partial progress. Never leave a previous status misleadingly marked as current.
- **`VERIFIED (Plan / Documentation)` vs `CUSTOMER RESEARCH VALIDATED`:** A customer discovery strategy, research protocol, or evaluation scorecard can achieve `VERIFIED` status once its documents are audited, links validate, and quality gates pass. However, **this does NOT mean market demand or operational friction is validated**. Commercial problem severity and willingness to pay remain `UNVALIDATED` until external customer interviews, workflow shadowing, and pilot commitments are conducted under an authorized human gate (`AUTH` Gate 1).

> [!CAUTION]
> **Zero Self-Approval Rule:**  
> AI agents are strictly forbidden from transitioning any task to `APPROVED`, `AUTHORIZED`, or `CLOSED` (without human acceptance). Doing so is an immediate governance violation that triggers automatic CI rejection.

---

## 5. Mandatory Master Plan Update Triggers

To prevent the Master Development Plan from becoming stale documentation, Antigravity must update `MASTER_DEVELOPMENT_PLAN.md` whenever any of the following 12 triggers occurs:

1. **New Capability Proposed:** A new customer requirement or initiative is assigned a Task ID.
2. **Requirement or Scope Change:** An existing requirement is expanded, reduced, or reprioritized.
3. **Phase Status Transition:** A phase is promoted from `PROPOSED` to `APPROVED`, or marked `BLOCKED`/`DEFERRED`.
4. **New Dependency Discovered:** An unmapped technical, module, or schema dependency is identified.
5. **Architectural Decision Ratified:** An ADR is created, accepted, or superseded.
6. **Implementation Commenced:** An approved phase begins active development on a feature branch.
7. **Implementation Finished:** An implementation step is completed and ready for verification.
8. **Verification Concluded:** An independent verification audit report is published with test evidence.
9. **Work Blocked:** A blocker or external dependency prevents forward progress.
10. **Initiative Rejected or Cancelled:** A proposed or active initiative is cancelled by human decision.
11. **Milestone Target Adjusted:** Target release dates or milestone contents (M0–M4) are updated.
12. **Infrastructure Spike Concluded:** Technical benchmarking or runtime evaluation completes.

### Update Scope Guidelines

- **Minor bug fixes / localized refactors:** Update the relevant step execution plan and `IMPLEMENTATION_STATE.md`. Do not rewrite the master roadmap.
- **Structural roadmap changes:** Any change affecting phase sequencing, module responsibilities, target milestones, or cross-phase data contracts requires updating `MASTER_DEVELOPMENT_PLAN.md` and logging a dated entry in its change history.
