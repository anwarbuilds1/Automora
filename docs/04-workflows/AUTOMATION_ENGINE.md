# Automation Engine & Workflow Execution: Automora

## 1. Automation Engine Execution Flow Diagram

```mermaid
flowchart TD
    EVT["Incoming Event (Domain Event / Cron Schedule / Webhook)"] --> QUEUE["Enqueue Job into Job Queue (Redis / DB)"]
    QUEUE --> WORKER["Automation Engine Worker"]

    WORKER --> CTX["Load Tenant Context & Execution Policies"]
    WORKER --> RULE["Match Active Tenant Automation Rules"]

    RULE --> COND{"Evaluate Rule Conditions<br/>(e.g., Margin < 20%, Inactive 5 Days)"}
    COND -- "Conditions Not Met" --> ACK["Acknowledge & Complete Job"]
    COND -- "Conditions Met" --> ACT["Execute Configured Action"]

    ACT --> A1["Send Multi-Channel Notification (Email / WhatsApp)"]
    ACT --> A2["Create System Task / Assign Follow-up"]
    ACT --> A3["Route Approval / Transition State"]

    A1 & A2 & A3 --> RES{"Action Success?"}
    RES -- "Success" --> LOG["Log Execution in Tenant Audit Trail"]
    RES -- "Transient Failure" --> RETRY{"Retry Count < Max (3)?"}
    RETRY -- "Yes" --> EXP["Exponential Backoff & Re-enqueue"]
    RETRY -- "No" --> DLQ["Move to Dead Letter Queue (DLQ) & Alert Admin"]
    EXP --> QUEUE
```

---

## 2. Core Automation Rules in Automora

### 2.1 Lead Follow-Up Automation

- **Trigger:** Lead moves to `CONTACTED` or remains in `NEW` for > 48 hours.
- **Action:** Generate an urgent follow-up task for the assigned sales engineer; send push alert.

### 2.2 Quotation Expiry Warning

- **Trigger:** Quotation validity date is within 3 business days of expiration.
- **Action:** Send automated notification to sales engineer to seek an order decision or prepare an updated revision.

### 2.3 Approval Escalation

- **Trigger:** Quotation in `UNDER_REVIEW` exceeds approval SLA (e.g. 24 hours without manager response).
- **Action:** Escalate approval task to the next executive tier (`MANAGING_DIRECTOR`) and alert via WhatsApp.

---

## 3. Reliability & Idempotency Rules

1. **At-Least-Once Delivery with Idempotency:** The automation engine guarantees at-least-once execution. Every automation action is tagged with a composite idempotency key (`ruleId_entityId_timestampWindow`).
2. **Exponential Backoff:** Failed external calls (SMTP, WhatsApp API) retry with jitter at 1m, 5m, and 15m intervals before dead-lettering.
