# Coding Standards & Conventions: Automora

## 1. General Principles

Automora code is written for high clarity, deterministic behavior, and seamless maintainability by both human software engineers and AI coding agents.

### Core Rules

1. **TypeScript Strict Mode:** All code must pass strict compiler checks (`"strict": true`). Untyped `any` is strictly prohibited.
2. **Explicit Return Types:** All exported functions, service methods, and API handlers must declare explicit return types.
3. **Immutability by Default:** Prefer `const` over `let`. Use `readonly` arrays and properties on domain entities and DTOs.
4. **No Side Effects in Constructors:** Constructors should only initialize properties; all async work or I/O belongs in explicit factory functions or service methods.

---

## 2. Naming Conventions

| Identifier Type               | Convention         | Examples                                          |
| :---------------------------- | :----------------- | :------------------------------------------------ |
| **Classes & Components**      | `PascalCase`       | `QuotationService`, `LeadCard`                    |
| **Interfaces & Types**        | `PascalCase`       | `QuotationRevisionDto`, `CreateLeadCommand`       |
| **Functions & Methods**       | `camelCase`        | `calculateGrossMargin()`, `findActiveRevisions()` |
| **Variables & Parameters**    | `camelCase`        | `quotationId`, `unitPrice`                        |
| **Constants & Enums**         | `UPPER_SNAKE_CASE` | `MAX_APPROVAL_TIERS`, `TAX_RATE_STANDARD`         |
| **Database Tables & Columns** | `snake_case`       | `quotation_revisions`, `organization_id`          |
| **Files & Directories**       | `kebab-case`       | `quotation-service.ts`, `approval-matrix/`        |

---

## 3. Formatting & Linting

- **Formatter:** Prettier (2 spaces, single quotes, trailing commas, 100 character print width).
- **Linter:** ESLint with strict TypeScript rules and boundary enforcement.
- **Verification:**
  ```bash
  pnpm lint
  pnpm format:check
  ```
