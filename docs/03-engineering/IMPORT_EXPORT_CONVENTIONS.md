# Import & Export Conventions & Boundary Governance

## 1. Public API vs. Private Internals

To preserve modular encapsulation and prevent invisible coupling:

1. **Every module must export a public API via its root `index.ts` file.**
2. **Internal implementation files are strictly private to that module.**
3. **Cross-module deep imports are prohibited and rejected by ESLint.**

---

## 2. Permitted vs. Prohibited Import Patterns

### Permitted Cross-Module Imports

```ts
// ✅ Import from module's public entry point using path alias:
import {
  QuotationService,
  QuotationSummaryDto,
  QuotationApprovedEvent,
} from '@/modules/quotations';

// ✅ Import from shared cross-cutting kernel:
import { Result, DomainError } from '@/shared/errors';
import { db } from '@/shared/infrastructure/database';
```

### Prohibited Cross-Module Imports

```ts
// ❌ PROHIBITED: Deep imports into internal module layers:
import { QuotationRepository } from '@/modules/quotations/infrastructure/repositories';
import { QuotationItemEntity } from '@/modules/quotations/domain/entities';

// ❌ PROHIBITED: Relative imports traversing into another module:
import { ApprovalService } from '../../approvals/application/approval-service';
```

---

## 3. Direction of Dependencies

Dependencies must flow inward toward the domain:

```text
Presentation Layer ---> Application Layer ---> Domain Layer
                                 |
                                 v
                        Infrastructure Layer (Implements Domain Interfaces)
```

- **Domain** never imports from Presentation, Application, or Infrastructure.
- **Application** imports from Domain.
- **Infrastructure** implements interfaces declared in Domain/Application.
- **Presentation** calls Application services.

---

## 4. Automated Enforcement

Automated enforcement is configured in `.eslintrc.json`:

```json
{
  "rules": {
    "no-restricted-imports": [
      "error",
      {
        "patterns": [
          {
            "group": ["@/modules/*/internal/*", "@/modules/*/infrastructure/*"],
            "message": "Direct import of another module's internal/infrastructure files is prohibited. Import only from public entry points (@/modules/<module>)."
          }
        ]
      }
    ]
  }
}
```
