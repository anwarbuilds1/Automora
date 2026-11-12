# Technical Design Document (TDD): [System / Feature]

## 1. Problem & Context

- **Overview:**
- **Goals & Non-Goals:**

---

## 2. Proposed Architecture & System Topology

```mermaid
flowchart TD
    Client --> API
    API --> ApplicationService
    ApplicationService --> DomainModel
    ApplicationService --> Repository
    Repository --> Database
```

---

## 3. Data Model & Migrations

- **New Tables / Alterations:**
- **RLS Policies:**
- **Indexes:**

---

## 4. API Contracts & Interfaces

- **Endpoints:**
- **Request / Response Payloads:**

---

## 5. Security & Commercial Invariants

- **Multi-Tenancy Isolation:**
- **Approval Invariants:**
- **Audit Logging:**

---

## 6. Implementation & File Size Breakdown

Break down implementation into files conforming strictly to the $\le 250\text{ LOC}$ limit:

- `src/modules/.../entity.ts` (~80 lines)
- `src/modules/.../service.ts` (~140 lines)
- `src/modules/.../controller.ts` (~120 lines)
