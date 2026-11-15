# Product & Engineering Roadmap: Automora

> **CANONICAL REFERENCE:**  
> The authoritative, binding development roadmap and lifecycle specification is maintained in the [Master Development Plan](../11-ai-development/MASTER_DEVELOPMENT_PLAN.md).  
> All phase execution, status tracking, and dependency management must conform to that document.

---

## 1. High-Level Phase Flow (17 Parent Phases / 19 Discrete Execution Units)

The product roadmap is structured into **17 Top-Level Parent Phases** (`PROD-PHASE-00` through `PROD-PHASE-16`) containing **19 Discrete Execution Phases / Milestone Units** due to the formal decomposition of Parent Phase 2 (`PROD-PHASE-02A` and `PROD-PHASE-02B`) and Parent Phase 3 (`PROD-PHASE-03.1` and `PROD-PHASE-03.2`).

```mermaid
flowchart TD
    subgraph M0["Milestone 0: Kernel Foundation (VERIFIED)"]
        P0["PROD-PHASE-00: Governance & Architecture Baseline"] --> P1["PROD-PHASE-01: Multi-Tenancy & Identity Kernel"]
    end

    subgraph M1["Milestone 1: Commercial Quotation Engine (IN PROGRESS)"]
        subgraph P2["Parent Phase 02: CRM & Enquiry Management"]
            P2A["PROD-PHASE-02A: CRM Foundation (VERIFIED)"]
            P2B["PROD-PHASE-02B: Technical Enquiry Intake (VERIFIED)"]
        end
        subgraph P3["Parent Phase 03: Commercial Core"]
            P3_1["PROD-PHASE-03.1: Catalog & Suppliers (VERIFIED)"]
            P3_2["PROD-PHASE-03.2: Quotations & Margin Math (VERIFIED)"]
        end
        P4["PROD-PHASE-04: Approval Policy Engine (APPROVED / Step 2A.1 FROZEN)"]
        P5["PROD-PHASE-05: PDF Proposal & Dispatch (PROPOSED)"]
        P6["PROD-PHASE-06: Customer Portal & Acceptance (PROPOSED)"]
    end

    subgraph M2["Milestone 2: Order Fulfillment & Operations (PLANNED)"]
        P7["PROD-PHASE-07: Sales Order Conversion (PROPOSED)"]
        P8["PROD-PHASE-08: Procurement & Purchase Orders (PROPOSED)"]
        P9["PROD-PHASE-09: Engineering Handover & E-BOM (PROPOSED)"]
        P10["PROD-PHASE-10: Panel Workshop Assembly (PROPOSED)"]
    end

    subgraph M3["Milestone 3: Field Operations & Lifecycle (PLANNED)"]
        P11["PROD-PHASE-11: Site Commissioning (FAT/SAT) (PROPOSED)"]
        P12["PROD-PHASE-12: Invoicing & Billing Integration (PROPOSED)"]
        P13["PROD-PHASE-13: Service Desk & Warranty (PROPOSED)"]
        P14["PROD-PHASE-14: Annual Maintenance Contracts (AMC) (PROPOSED)"]
    end

    subgraph M4["Milestone 4: Enterprise Platform (PLANNED)"]
        P15["PROD-PHASE-15: Industrial Analytics & Profitability (PROPOSED)"]
        P16["PROD-PHASE-16: Telemetry, SCADA/IoT & Extensibility (PROPOSED)"]
    end

    P1 --> P2A --> P2B --> P3_1 --> P3_2 --> P4 --> P5 --> P6 --> P7 --> P8 --> P9 --> P10 --> P11 --> P12 --> P13 --> P14 --> P15 --> P16
```

---

## 2. Release Milestones & Phase Summary

| Milestone                   | Target Scope | Canonical Status | Key Deliverables                                                                       |
| :-------------------------- | :----------- | :--------------: | :------------------------------------------------------------------------------------- |
| **M0: Foundation**          | Phases 0–1   |    `VERIFIED`    | Multi-tenancy schema, kernel RLS, JWT auth, RBAC, automated CI gates.                  |
| **M1: Commercial Core**     | Phases 2–6   |  `IN PROGRESS`   | CRM -> Enquiries -> Catalog/Suppliers -> Quotation Math -> Approvals -> PDF -> Portal. |
| **M2: Order & Operations**  | Phases 7–10  |    `PROPOSED`    | BOM Freeze -> Sales Orders -> Procurement POs -> Panel Workshop tracking.              |
| **M3: Field & Lifecycle**   | Phases 11–14 |    `PROPOSED`    | FAT/SAT Commissioning -> Milestone Invoicing -> Service Desk -> AMC Contracts.         |
| **M4: Enterprise Platform** | Phases 15–16 |    `PROPOSED`    | Real-time Job Profitability -> SCADA/IoT Telemetry -> Enterprise APIs.                 |

For detailed phase scope, architectural contracts, and step breakdowns, consult [MASTER_DEVELOPMENT_PLAN.md](../11-ai-development/MASTER_DEVELOPMENT_PLAN.md).
