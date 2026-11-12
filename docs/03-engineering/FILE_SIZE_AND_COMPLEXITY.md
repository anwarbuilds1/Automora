# Source File Size & Complexity Governance: Automora

## 1. The 250 Lines of Code (LOC) Rule

**Mandatory Engineering Policy:**
No implementation source file in Automora may exceed **250 lines of code**.

- **Optimal Target Range:** 50 to 200 lines.
- **Warning Threshold:** 200 lines (triggers review for refactoring).
- **Hard Ceiling:** 250 lines (fails automated CI quality gate).

---

## 2. Rationale

1. **Cognitive Load & Single Responsibility:** When a file grows beyond 250 lines, it almost inevitably handles multiple unrelated business concepts, violating the Single Responsibility Principle.
2. **AI Coding Agent Reliability:** Large files consume excessive context window tokens, induce hallucinated edits, increase regression rates, and make diff generation slow and error-prone.
3. **Merge Conflict Reduction:** Smaller, granular files dramatically reduce git merge collisions across concurrent human and AI contributors.

---

## 3. Function & Component Guidelines

| Element                   | Recommended Size | Hard Maximum |
| :------------------------ | :--------------- | :----------- |
| **Functions / Methods**   | 10 – 30 lines    | 50 lines     |
| **React / UI Components** | 30 – 120 lines   | 180 lines    |
| **Service Classes**       | 80 – 180 lines   | 250 lines    |
| **Domain Entities**       | 50 – 150 lines   | 250 lines    |

---

## 4. Refactoring Strategies (Do's and Don'ts)

### How to Refactor Files Exceeding the Threshold

- **Extract Value Objects:** If an entity file has 80 lines of validation logic for money or revision numbers, extract `Money.ts` or `RevisionNumber.ts`.
- **Extract Domain Services:** Move complex calculations (e.g. BOM markup, tax rollups) into dedicated calculator services.
- **Decompose UI Components:** Break large forms into smaller sub-components (e.g., `QuotationHeaderForm.tsx`, `BOMItemsTable.tsx`, `CommercialTermsForm.tsx`).
- **Separate Query & Command Handlers:** Instead of one giant service class with 15 methods, create individual command handlers (`CreateQuoteHandler.ts`, `ApproveQuoteHandler.ts`).

### Prohibited Antipatterns

- **Artificial Line Concatenation:** Do not collapse multi-line statements into single unreadable lines just to beat the linter.
- **Arbitrary Splitting:** Do not slice a coherent class into `QuotationPart1.ts` and `QuotationPart2.ts`. Refactor along natural domain responsibilities.

---

## 5. Scope & Exceptions

- **Applies To:** All TypeScript and JavaScript implementation source files (`src/**/*.ts`, `src/**/*.tsx`, `src/**/*.js`).
- **Excluded From Policy:**
  - Markdown documentation files (`docs/**/*.md`, `README.md`).
  - Configuration files (`package.json`, `tsconfig.json`).
  - Lockfiles (`pnpm-lock.yaml`).
  - Auto-generated files (e.g. Prisma client, OpenAPI specs).

---

## 6. Automated Enforcement

Automated enforcement runs locally and in CI via:

```bash
pnpm check-size
# Underlying script: scripts/check-file-sizes.js
```

The script audits every source file, logs line counts, warns on files between 200 and 250 lines, and exits with code 1 if any file exceeds 250 lines.
