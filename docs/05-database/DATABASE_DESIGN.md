# Database Design & Architecture: Automora

## 1. Relational Database Selection: PostgreSQL 16+

Automora selects **PostgreSQL 16+** as its primary relational datastore.

### Rationale

1. **ACID Transactional Guarantees:** Essential for quotation approvals, revision branching, and order reconciliation where partial writes cannot be tolerated.
2. **Row-Level Security (RLS):** Kernel-level enforcement of multi-tenant isolation, eliminating cross-tenant data bleed.
3. **Hybrid Relational & JSONB:** Relational tables for rigid entities (Quotes, Organizations, Users) combined with JSONB for dynamic technical specs, custom attributes, and flexible BOM line item metadata.
4. **Rich Indexing:** Support for B-tree, Partial indexes, GIN indexes (for JSONB searches), and GiST.

---

## 2. Core Tables Overview

| Table Name            | Description                               | Tenancy Scoped | Primary Key |
| :-------------------- | :---------------------------------------- | :------------: | :---------: |
| `organizations`       | Tenant accounts and global settings       |      Root      |   UUID v7   |
| `branches`            | Physical offices/facilities of a tenant   |      Yes       |   UUID v7   |
| `users`               | User accounts with roles and credentials  |      Yes       |   UUID v7   |
| `leads`               | Sales leads and prospects                 |      Yes       |   UUID v7   |
| `customer_accounts`   | Verified commercial customer companies    |      Yes       |   UUID v7   |
| `customer_contacts`   | Individual contact persons at customers   |      Yes       |   UUID v7   |
| `enquiries`           | Technical RFQ specifications and requests |      Yes       |   UUID v7   |
| `quotations`          | Quotation master containers               |      Yes       |   UUID v7   |
| `quotation_revisions` | Immutable versioned snapshots of a quote  |      Yes       |   UUID v7   |
| `quotation_items`     | Individual hardware/labor BOM lines       |      Yes       |   UUID v7   |
| `approval_policies`   | Tenant rules governing approval triggers  |      Yes       |   UUID v7   |
| `approval_requests`   | Approval transactions and decisions       |      Yes       |   UUID v7   |
| `sales_orders`        | Confirmed customer purchase orders        |      Yes       |   UUID v7   |
| `audit_logs`          | Immutable audit trail of state changes    |      Yes       |   UUID v7   |
