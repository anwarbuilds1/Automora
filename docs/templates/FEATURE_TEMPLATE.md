# Feature Specification: [Feature Name]

## 1. Executive Summary

- **Module:** [e.g. `quotations`]
- **Target Release:** [e.g. `v0.2.0`]
- **Author:** [Name / Agent]

---

## 2. Business Problem & User Persona

- **Who uses this?** [e.g. Estimation Engineer]
- **What pain point does it solve?** [Detailed description]
- **Industrial Context:** [How does this apply to system integrators or panel builders?]

---

## 3. Functional Requirements

- **FR-01:**
- **FR-02:**

---

## 4. Architectural Boundaries & Domain Entities

- **Owning Module:**
- **Impacted Entities:**
- **Cross-Module Events Published / Consumed:**

---

## 5. Security & Invariant Verification

- **Tenant Isolation:** Enforced via `organization_id` and RLS.
- **Commercial Invariants:** Does this bypass approvals or mutate approved quotes?
- **File Size Verification:** Will all new files remain under 250 LOC?

---

## 6. Acceptance Criteria

- [ ] Criterion 1
- [ ] Criterion 2
