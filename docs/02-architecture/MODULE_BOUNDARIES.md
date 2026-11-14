# Module Boundaries & Encapsulation: Automora

## 1. Module Dependency Diagram

```mermaid
flowchart TD
    subgraph Modules["Application Modules"]
        ORG["Organization & Identity"]
        CRM["CRM & Leads"]
        ENQ["Enquiries"]
        QUO["Quotations & BOM"]
        APP["Approvals"]
        ORD["Sales Orders"]
        NOTIF["Notifications & Automation"]
    end

    CRM -->|"Depends on"| ORG
    ENQ -->|"References Lead"| CRM
    QUO -->|"References Enquiry"| ENQ
    QUO -->|"Publishes Revision Created"| APP
    APP -->|"Notifies Approver"| NOTIF
    ORD -->|"Consumes Approved Quote"| QUO
    ORD -->|"Notifies PM / Procurement"| NOTIF
```

---

## 2. Strict Encapsulation Rules

Every business module lives under `src/modules/<module-name>/` and follows strict encapsulation rules:

1. **Public API Contract:** A module exposes its public interfaces, DTOs, and application services **only** through its root `index.ts`.
2. **Prohibition of Deep Imports:** Other modules are strictly prohibited from importing files inside another module's internal directories (e.g. `domain/`, `infrastructure/`, `application/`).
   ```ts
   // ✅ PERMITTED:
   import { QuotationService, QuotationSummaryDto } from '@/modules/quotations';

   // ❌ PROHIBITED (Build rejected by ESLint):
   import { QuotationRepository } from '@/modules/quotations/infrastructure/database';
   import { calculateMargin } from '@/modules/quotations/domain/services';
   ```
3. **No Direct Database Mutation:** A module never executes SQL queries or database updates against tables owned by another module. If the `orders` module needs quotation data, it requests it through the public interface of `quotations`.

---

## 3. Module Ownership Matrix

| Module             | Owns (Entities & Logic)                                                                               | Exposes (Public API)                                                                                                                                                          | Prohibited Imports                                    |
| :----------------- | :---------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------- |
| **`organization`** | Organizations, Users, Roles, Branches, Tenancy context.                                               | `TenantContext`, `UserService`, `RoleGuard`                                                                                                                                   | Cannot import business modules (`crm`, `quotations`). |
| **`crm`**          | Leads, Customers, Contacts, Follow-ups, Activities.                                                   | `CustomerService`, `ContactService`, `LeadService`, `FollowUpService`, `ActivityService`, `createCrmModule`                                                                   | Cannot import internal tables of `quotations`.        |
| **`enquiries`**    | Enquiries, Technical Requirements, Engineering Reviews, Clarifications, Documents, Activity Timeline. | `EnquiryService`, `RequirementService`, `ReviewService`, `ClarificationService`, `DocumentService`, `EnquiryActivityService`, `createEnquiriesModule`, DTOs and entity models | Cannot import quotation pricing logic.                |
| **`quotations`**   | Quotes, Revisions, BOM Items, Margin Calculation, PDF generation.                                     | `QuotationService`, `QuotationRevisionDto`, `QuoteApprovedEvent`                                                                                                              | Cannot mutate `orders` or `approvals` tables.         |
| **`approvals`**    | Approval Policies, Approval Requests, Escalations.                                                    | `ApprovalService`, `ApprovalStatusDto`                                                                                                                                        | Cannot modify BOM items or prices directly.           |
| **`orders`**       | Sales Orders, PO Reconciliation, Execution Handoff.                                                   | `OrderService`, `SalesOrderDto`                                                                                                                                               | Cannot modify historical quote revisions.             |
