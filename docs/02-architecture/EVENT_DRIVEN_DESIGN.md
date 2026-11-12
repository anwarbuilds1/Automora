# Event-Driven Architecture & Domain Events: Automora

## 1. Overview

To prevent direct coupling and circular dependencies across modules in the modular monolith, Automora utilizes an **In-Process Typed Event Bus**.

When a significant business state change occurs within a bounded context, the owning module commits its database transaction and publishes a strongly-typed domain event. Other modules subscribe to these events to trigger side-effects (e.g. notifications, approval routing, audit logging, or downstream status changes).

---

## 2. Event Dispatching Architecture

```mermaid
flowchart LR
    subgraph ModuleA["Quotation Module"]
        CMD["Submit Quote Command"] --> SVC["Quotation Service"]
        SVC --> TX["DB Transaction Commit"]
        TX --> PUB["Publish Event"]
    end

    subgraph Kernel["Application Event Bus"]
        PUB --> BUS["Typed Event Bus (In-Process)"]
    end

    subgraph Consumers["Subscribed Consumers"]
        BUS --> H1["Approvals Module: Create Approval Task"]
        BUS --> H2["Audit Module: Record State Snapshot"]
        BUS --> H3["Notification Module: Dispatch Alerts"]
    end
```

---

## 3. Standard Domain Events Catalog

| Event Name                           | Publishing Module | Payload Summary                                                    | Primary Consumers                      |
| :----------------------------------- | :---------------- | :----------------------------------------------------------------- | :------------------------------------- |
| `LeadQualifiedEvent`                 | `crm`             | `leadId`, `orgId`, `estimatedValue`, `assignedTo`                  | `enquiries`                            |
| `QuotationCreatedEvent`              | `quotations`      | `quotationId`, `revisionNumber`, `orgId`, `createdBy`              | `audit`                                |
| `QuotationRevisionCreatedEvent`      | `quotations`      | `quotationId`, `revisionNumber`, `previousRevisionNumber`, `orgId` | `audit`, `approvals`                   |
| `QuotationSubmittedForApprovalEvent` | `quotations`      | `quotationId`, `revisionNumber`, `marginPercent`, `totalAmount`    | `approvals`, `notifications`           |
| `QuotationApprovedEvent`             | `approvals`       | `quotationId`, `revisionNumber`, `approverId`, `approvalTier`      | `quotations`, `notifications`, `audit` |
| `QuotationRejectedEvent`             | `approvals`       | `quotationId`, `revisionNumber`, `approverId`, `rejectionReason`   | `quotations`, `notifications`          |
| `SalesOrderCreatedEvent`             | `orders`          | `orderId`, `quotationId`, `poNumber`, `orderValue`                 | `procurement`, `notifications`         |

---

## 4. Implementation Guidelines

1. **Strong Typing:** All events must be defined using TypeScript interfaces with Zod schema validation.
2. **Transactional Outbox Pattern (Future Scale):** For events that require guaranteed at-least-once delivery across external messaging queues (e.g. Redis/RabbitMQ), the Outbox pattern will be adopted. For the initial modular monolith, synchronous in-process event listeners execute inside a post-commit hook.
3. **Idempotent Handlers:** All event handlers must be idempotent. Processing the same event twice must not generate duplicate notifications or duplicate approval tasks.
