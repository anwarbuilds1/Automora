# Lead Lifecycle Workflow: Automora

## 1. Lead State Machine Diagram

```mermaid
stateDiagram-v2
    [*] --> New: Lead Ingestion (Web, Manual, CSV)
    New --> Contacted: Sales Engineer Outreaches
    Contacted --> Nurturing: Prospect Not Ready Yet
    Nurturing --> Contacted: Follow-up Date Reached
    Contacted --> Qualified: Budget & Technical Fit Confirmed
    Contacted --> Disqualified: Invalid Fit / Competitor / No Budget
    New --> Disqualified: Spam / Duplicate
    Qualified --> Converted: Converted to Customer & Enquiry
    Converted --> [*]
    Disqualified --> [*]
```

---

## 2. Lead Stages & Business Rules

| Stage              | Trigger / Action                                            | Responsible Role     | System Automation                                                         |
| :----------------- | :---------------------------------------------------------- | :------------------- | :------------------------------------------------------------------------ |
| **`NEW`**          | Ingested via website form or manual entry.                  | Automated Assignment | Deduplication check; round-robin assignment to territory sales engineer.  |
| **`CONTACTED`**    | First outbound call or email logged.                        | Sales Engineer       | Follow-up task scheduled automatically in 3 business days.                |
| **`NURTURING`**    | Customer interested for future fiscal quarter.              | Sales Engineer       | Automated monthly check-in task; marketing email nurture stream.          |
| **`QUALIFIED`**    | BANT criteria verified (Budget, Authority, Need, Timeline). | Sales Manager        | Unlocks capability to convert into an active Enquiry and Opportunity.     |
| **`DISQUALIFIED`** | Out of scope, competitor, or unresponsive.                  | Sales Engineer       | Requires selecting a standard disqualification reason for loss analytics. |
| **`CONVERTED`**    | Converted into official Customer Account.                   | Sales Engineer       | Creates Customer Account, Primary Contact, and opens Enquiry record.      |
