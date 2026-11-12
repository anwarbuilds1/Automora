# Product & Engineering Roadmap

## 1. Phased Product Execution Plan

```mermaid
flowchart LR
    subgraph Y2026_Q4["2026 Q4"]
        P0["Phase 0 (Current): Governance & Blueprint"] --> P1["Phase 1: Multi-Tenancy & Org Master Data"]
    end

    subgraph Y2027_Q1["2027 Q1"]
        P2["Phase 2: CRM & Technical Enquiry"] --> P3["Phase 3: Estimation BOM & Margin Engine"]
    end

    subgraph Y2027_Q2["2027 Q2"]
        P4["Phase 4: Quotation Revision & Approvals"] --> P5["Phase 5: MVP Pilot (AZtec Automation)"]
    end

    subgraph Y2027_Q3["2027 Q3"]
        P6["Phase 6: Sales Order & Procurement"] --> P7["Phase 7: Commissioning & AMC Lifecycle"]
    end

    P1 --> P2
    P3 --> P4
    P5 --> P6
```

---

## 2. Phase Breakdown & Milestones

### Phase 0: Engineering Governance & Architecture (Current)

- Complete repository baseline audit and gap analysis.
- Codify architectural principles (Modular Monolith, RLS multi-tenancy).
- Implement automated quality gates (250 LOC check, ESLint boundaries).
- Author comprehensive engineering documentation across all 11 suites.

### Phase 1: Core Kernel & Multi-Tenant Foundation

- Implement PostgreSQL schema with `organization_id` foreign keys and RLS.
- Implement user authentication (JWT + Argon2 password hashing).
- Implement organization and branch setup APIs.
- Establish in-process typed event bus for decoupled module communication.

### Phase 2: CRM & Technical Enquiry Management

- Lead ingestion, deduplication, and automated follow-up scheduler.
- Customer account and contact directory.
- Technical enquiry intake with industrial specification schema.

### Phase 3: BOM Estimation & Margin Engine

- Standardized component master library (Siemens, Rockwell, Schneider, etc.).
- Hierarchical BOM editor with real-time margin computation.
- Deterministic currency conversion and direct cost rollups.

### Phase 4: Quotation Lifecycle, Approvals & PDF Generation

- Quotation state machine with immutable revisioning.
- Multi-tier approval matrix engine (margin & value triggers).
- Server-side PDF proposal generator with branded templates.

### Phase 5: Reference Partner Deployment (AZtec Automation)

- User acceptance testing (UAT) with reference partner AZtec.
- Refinement of quotation templates and discount logic.
- Performance profiling and production hardening.

### Phase 6: Procurement & Project Execution

- Approved quote handoff to Sales Order.
- Bill of Materials freeze and automated procurement purchase requisitions.
- Project milestone tracking (Engineering, Assembly, FAT, Dispatch, SAT).
