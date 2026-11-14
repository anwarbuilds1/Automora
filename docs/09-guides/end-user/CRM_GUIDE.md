# End-User Guide: CRM & Lead Operations

This guide provides end users and sales engineers with operational procedures for managing customers, contacts, leads, follow-ups, and activity histories in Automora.

---

## 1. Customer Account Management

### 1.1 Creating a Customer Account

1. Navigate to **CRM → Customers → + New Customer**.
2. Enter the legal business name and an optional customer code (e.g. `SIEM-001`). Customer codes are unique within your organization.
3. Select the customer type:
   - **`OEM`**: Original Equipment Manufacturer.
   - **`END_USER`**: Direct manufacturing plant or facility.
   - **`SYSTEM_INTEGRATOR`**: Partner integrator executing turnkey projects.
   - **`DISTRIBUTOR`**: Regional equipment stockist or reseller.
   - **`PROSPECT`**: Prospective company undergoing initial engagement.
4. Enter tax identifiers (GSTIN, PAN) and configure separate billing and shipping addresses.
5. Save the record. An immutable `customer:created` event is automatically logged to the activity timeline.

### 1.2 Managing Contacts

- Each customer account supports multiple individual contacts (e.g., Procurement Manager, Chief Electrical Engineer, Plant Head).
- When a contact is designated as `Primary Contact`, any previous primary contact for that customer is automatically demoted to maintain exact single-primary integrity.

---

## 2. Lead Management & State Machine Workflow

### 2.1 Ingesting & Creating Leads

1. Click **+ New Lead**.
2. Specify the lead title (e.g., `PLC Modernization for Line 3`).
3. Select the lead source (`WEBSITE`, `EMAIL`, `EXHIBITION`, `REFERRAL`, `PARTNER`, `COLD_OUTREACH`, `MANUAL`).
4. Optionally link an existing customer account and primary contact, or enter prospective company details.
5. Assign the lead to an active Sales Engineer in your organization. Assignments to non-members or inactive employees are strictly blocked.
6. Set priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`) and estimated opportunity value.
7. New leads are created in stage **`NEW`**.

### 2.2 Lifecycle Stages & Transition Rules

Automora enforces a deterministic sales pipeline state machine:

```mermaid
stateDiagram-v2
    [*] --> NEW: Ingestion / Manual Creation
    NEW --> CONTACTED: Outbound Call / Meeting Logged
    CONTACTED --> NURTURING: Customer Not Ready for Bidding
    NURTURING --> CONTACTED: Next Follow-up Reached
    CONTACTED --> QUALIFIED: Budget & Fit Confirmed
    QUALIFIED --> CONVERTED: Converted to Customer & Enquiry
    NEW --> DISQUALIFIED: Duplicate / Spam (Reason Required)
    CONTACTED --> DISQUALIFIED: Competitor / Budget Lost (Reason Required)
    NURTURING --> DISQUALIFIED: Cancelled Project (Reason Required)
    QUALIFIED --> DISQUALIFIED: Post-Qualification Loss (Reason Required)
    CONVERTED --> [*]
    DISQUALIFIED --> [*]
```

- **`NEW → CONTACTED`**: Triggered when first sales outreach is performed.
- **`CONTACTED → NURTURING`**: For prospects interested in future fiscal quarters.
- **`CONTACTED → QUALIFIED`**: Verifies BANT (Budget, Authority, Need, Timeline). Unlocks technical enquiry creation.
- **`QUALIFIED → CONVERTED`**: Marks lead as successfully converted into an active customer and enquiry.
- **`DISQUALIFIED`**: Can be triggered from any active stage. **Strict Invariant:** You MUST supply a non-empty `lostReason` (e.g. `Price point rejected; opted for competitor grey market`). This powers executive win/loss analytics.
- **Invalid Transitions:** Shortcuts such as `NEW → CONVERTED` or re-opening `DISQUALIFIED → NEW` are rejected by the system domain guards.

---

## 3. Follow-Up Scheduling & Task Completion

1. Schedule follow-ups directly from the lead detail view:
   - Types: `CALL`, `EMAIL`, `IN_PERSON_MEETING`, `ONLINE_MEETING`, `SITE_VISIT`.
   - Set the scheduled date and time. This automatically updates the lead's `next_follow_up_at` field.
2. When executing a follow-up:
   - Click **Complete Follow-Up**.
   - Enter detailed outcome notes (e.g., `Site visit completed. Panel requires bottom cable entry with IP65 gland plates.`).
   - Optionally schedule the next follow-up date in one step.
   - The task is marked `COMPLETED` with an exact completion timestamp.

---

## 4. Activity Timeline & Audit Trail

- The **Activity Timeline** records an append-only, tenant-isolated audit log of every CRM milestone:
  - Customer account creation, updates, and archival.
  - Contact additions and updates.
  - Lead creations, reassignments, and state machine transitions.
  - Follow-up scheduling and completions with recorded outcomes.
- Each timeline entry captures the actor ID, exact timestamp, description, and metadata.
- Data isolation is enforced at the database kernel level with PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`).
