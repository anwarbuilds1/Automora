# Entity Relationship Diagram (ERD): Automora

## 1. Relational Schema ERD

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : "employs"
    ORGANIZATIONS ||--o{ BRANCHES : "operates"
    ORGANIZATIONS ||--o{ CUSTOMER_ACCOUNTS : "owns"
    ORGANIZATIONS ||--o{ LEADS : "tracks"
    ORGANIZATIONS ||--o{ QUOTATIONS : "issues"

    CUSTOMER_ACCOUNTS ||--o{ CUSTOMER_CONTACTS : "has"
    CUSTOMER_ACCOUNTS ||--o{ ENQUIRIES : "submits"

    LEADS ||--o{ ENQUIRIES : "originates"
    ENQUIRIES ||--o{ QUOTATIONS : "generates"

    QUOTATIONS ||--|{ QUOTATION_REVISIONS : "contains"
    QUOTATION_REVISIONS ||--|{ QUOTATION_ITEMS : "details"
    QUOTATION_REVISIONS ||--o{ APPROVAL_REQUESTS : "requires"

    QUOTATION_REVISIONS ||--o| SALES_ORDERS : "converts_to"
    USERS ||--o{ APPROVAL_REQUESTS : "decides"

    ORGANIZATIONS {
        uuid id PK
        varchar name
        varchar slug
        varchar currency
        decimal min_margin_threshold
        timestamptz created_at
    }

    USERS {
        uuid id PK
        uuid organization_id FK
        varchar email
        varchar password_hash
        varchar role
        boolean is_active
    }

    CUSTOMER_ACCOUNTS {
        uuid id PK
        uuid organization_id FK
        varchar company_name
        varchar tax_identifier
        varchar credit_terms
    }

    ENQUIRIES {
        uuid id PK
        uuid organization_id FK
        uuid customer_account_id FK
        varchar title
        jsonb technical_specifications
        varchar status
    }

    QUOTATIONS {
        uuid id PK
        uuid organization_id FK
        uuid enquiry_id FK
        varchar quote_number
        int current_revision_number
        varchar status
    }

    QUOTATION_REVISIONS {
        uuid id PK
        uuid organization_id FK
        uuid quotation_id FK
        int revision_number
        decimal total_hardware_cost
        decimal total_labor_cost
        decimal selling_price
        decimal gross_margin_percent
        varchar approval_status
        timestamptz valid_until
    }

    QUOTATION_ITEMS {
        uuid id PK
        uuid organization_id FK
        uuid revision_id FK
        varchar item_category
        varchar part_number
        text description
        int quantity
        decimal unit_cost
        decimal unit_price
        decimal total_price
    }

    APPROVAL_REQUESTS {
        uuid id PK
        uuid organization_id FK
        uuid revision_id FK
        uuid approver_user_id FK
        varchar required_tier
        varchar status
        text comments
        timestamptz decided_at
    }

    SALES_ORDERS {
        uuid id PK
        uuid organization_id FK
        uuid quotation_revision_id FK
        varchar po_number
        decimal order_value
        timestamptz po_date
        varchar status
    }
```
