# Module Specification: [Module Name]

## 1. Module Overview

- **Module Directory:** `src/modules/<module-name>/`
- **Bounded Context:** [Description]
- **Core Responsibilities:** [What this module owns]
- **Out of Scope:** [What this module does NOT handle]

---

## 2. Encapsulation & Boundary Rules

- **Public Entry Point:** `src/modules/<module-name>/index.ts`
- **Exposed Services & Interfaces:**
  - `ServiceA`
  - `DtoB`
  - `EventC`
- **Consumed Modules:** [Which other modules it imports from via public APIs]
- **Prohibited Imports:** Deep imports into internal files of other modules.

---

## 3. Domain Model & Entities

- **Aggregate Root:**
- **Entities:**
- **Value Objects:**
- **Domain Events:**

---

## 4. File Size & Quality Checklist

- [ ] No file exceeds **250 lines of code**.
- [ ] Public API exposed exclusively in `index.ts`.
- [ ] Row-Level Security enabled on all module tables.
- [ ] Comprehensive unit and integration tests written.
