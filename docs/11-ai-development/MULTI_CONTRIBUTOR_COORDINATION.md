# Multi-Contributor Coordination & Collaboration Protocol: Automora

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-15  
**Document Owner:** Antigravity AI (Implementation Coordinator) & Human Engineering Leadership  
**Status:** APPROVED BASELINE  
**Governing Documents:** [Master Development Plan](MASTER_DEVELOPMENT_PLAN.md), [AI-Agent Operating Model](AI_AGENT_OPERATING_MODEL.md), [TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md](TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md)

---

## 1. Operating Philosophy

Automora is built by a hybrid team comprising multiple human contributors ("vibe coders", domain experts, product managers, and software architects) instructing and collaborating with **Antigravity AI** as the primary implementation coordinator, which in turn assigns tasks to specialized AI coding agents.

In a multi-human, multi-agent environment, uncoordinated instructions cause context corruption, competing roadmaps, and broken invariants. This document codifies the non-negotiable coordination protocol that guarantees intellectual consistency, traceability, and deterministic development.

---

## 2. Principle A: The Single Source of Truth

1. **Repository Authority:** The Git repository—specifically disk files in `docs/`, `src/`, `migrations/`, and root manifests—is the **sole authoritative state of truth**.
2. **Chat Ephemerality:** Instructions given across chat sessions, IDE prompts, or communication channels are transient inputs. They **do not become project reality** until codified into a tracked repository document with a valid Task ID.
3. **No Phantom State:** If an instruction contradicts a committed repository document, the repository document governs until a human explicitly authorizes an update through the proper change lifecycle.

---

## 3. Principle B: Explicit Task Ownership Matrix

Every active or proposed development task must maintain an explicit ownership record:

| Field                      | Mandatory Definition                                            | Rule                                                               |
| :------------------------- | :-------------------------------------------------------------- | :----------------------------------------------------------------- |
| **Task ID**                | Unique stable identifier (e.g. `PROD-004.1`, `INFRA-001.2`)     | Required; assigned per `TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`    |
| **Human Requestor**        | Name/handle of the human contributor initiating the task        | Leave blank (`[Unassigned]`) if unknown; **never invent identity** |
| **Human Authorizer**       | Name/handle of the human contributor authorizing implementation | Must be a recognized human lead; **AI agents cannot authorize**    |
| **Primary AI Coordinator** | Antigravity AI                                                  | Responsible for task decomposition and gatekeeping                 |
| **Assigned Agent Role(s)** | One or more of the 10 specialized AI roles                      | Selected based on task category (e.g. Backend Application Agent)   |
| **Independent Reviewer**   | Designated Independent Reviewer Agent (Role 10)                 | Fresh-context reviewer; cannot be the implementing agent           |
| **Lifecycle Status**       | One of the 11 canonical statuses                                | Governed by `TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md`               |

> [!IMPORTANT]
> **Identity Rule:**  
> If a contributor's identity or authorization status is unknown, record it as `[Unassigned - Pending Human Identification]`. Never fabricate, hallucinate, or assume a user persona or contributor name.

---

## 4. Principle C: Protocol for Conflicting Instructions

When multiple human contributors provide contradictory instructions (e.g., Contributor A requests relaxing quotation margin thresholds, while Contributor B requests raising approval floors):

```mermaid
flowchart TD
    Conflict["Conflicting Instructions Received"] --> Hold["1. Halt & Preserve Both Requests"]
    Hold --> Analyze["2. Identify Conflict & Check Approved ADRs"]
    Analyze --> CheckADR{"Is Conflict Resolved<br/>by Existing ADR?"}
    CheckADR -->|"Yes"| CiteADR["3. Cite Authoritative ADR to Both Contributors"]
    CheckADR -->|"No"| Escalate["4. Frame Objective Trade-Offs & Escalate"]
    Escalate --> HumanDecide["5. Designated Human Decision-Maker Authorizes"]
    CiteADR --> Record["6. Record Resolution in Task Plan & Change Log"]
    HumanDecide --> Record
```

### The Conflict Resolution Sequence

1. **Preserve Both Inputs:** Record both instructions verbatim in the task notes. Do not overwrite or discard either request.
2. **Identify Specific Discrepancy:** Detail the exact contradiction (e.g. data schema conflict, state transition divergence, or security boundary weakening).
3. **Check Authoritative Baseline:** Inspect approved ADRs (`docs/10-decisions/adr/`) and the Master Development Plan (`MASTER_DEVELOPMENT_PLAN.md`). Existing approved ADRs take precedence.
4. **Never Choose Silently:** AI agents are strictly prohibited from picking a side, resolving conflicts by recency bias, or silently executing one contributor's wish over another's.
5. **Formal Escalation:** Antigravity frames the technical and commercial trade-offs objectively and presents the issue to the designated human product owner.
6. **Record Authoritative Resolution:** Once the human decision-maker resolves the conflict, record the ruling, rationale, and affected documents in the change history.

---

## 5. Principle D: Concurrent Multi-Initiative Work

When multiple human contributors run concurrent initiatives with different AI agents, isolation must be maintained to prevent code breakage and git merge thrashing.

### 5.1 File & Module Ownership Boundaries

1. **Module Scoping:** Concurrent initiatives should target distinct domain modules under `src/modules/<name>/`.
2. **Shared Infrastructure Lock:** Core infrastructure (`src/shared/infrastructure/database/`, `src/index.ts`, `migrations/`) is considered a shared asset. No agent may modify shared infrastructure concurrently with another agent without an explicit integration plan approved by human leadership.
3. **No Concurrent Contract Modifications:** Two agents must never independently modify the same public API contract (`src/modules/<name>/index.ts`) or shared database entity without a single designated integration owner.

### 5.2 Branch & Pull Request Coordination

- Every task must execute on an isolated branch named `feat/<TASK-ID>-<slug>` or `fix/<TASK-ID>-<slug>`.
- Branches must branch from the latest verified commit on `main`.
- Rebase onto `main` frequently to incorporate landed modules.
- Pull requests must include the Task ID and the complete 11-section template (`.github/pull_request_template.md`).

### 5.3 Shared-Document Editing Protocol

- When updating shared planning documents (`MASTER_DEVELOPMENT_PLAN.md`, `IMPLEMENTATION_STATE.md`, `ROADMAP.md`), append non-conflicting records and reconcile task statuses.
- If a merge conflict occurs in Markdown documentation, reconcile by preserving both task entries and asserting canonical status rules.

---

## 6. Principle E: The Human Authorization Record

Sensitive actions require explicit, auditable human authorization. Every such action must maintain an authorization log:

```markdown
### Human Authorization Record

- **Task ID:** [e.g. PROD-004.1]
- **Action Authorized:** [e.g. Phase 4 Step 2A.1 Schema Migration Execution]
- **Authorized By:** [Human Contributor Name / Handle]
- **Authorization Date:** [YYYY-MM-DDTHH:MM:SSZ]
- **Exact Scope Authorized:** [Exhaustive list of tables, files, or actions]
- **Active Restrictions / Conditions:** [e.g. Staging environment only; rollback verified]
- **Authorization Validity:** [ACTIVE | EXPIRED | SUPERSEDED]
```

### Non-Negotiable Human Authorization Boundaries

The following actions **ALWAYS** require an explicit human authorization record:

1. Creating, modifying, or superseding an Architecture Decision Record (ADR).
2. Promoting any Phase or Task status to `APPROVED` or `ACCEPTED`.
3. Applying database migrations to staging or production databases.
4. Modifying core security policies, JWT signing keys, or RLS bypass triggers.
5. Merging pull requests into `main` or tagging production releases.

> [!WARNING]
> **Silence Is Not Consent:**  
> An AI agent must never treat human silence, lack of objection, an AI-generated suggestion, or its own verification report as human authorization. If explicit authorization has not been granted in text, the agent must halt and wait.
