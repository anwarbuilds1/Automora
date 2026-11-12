# Data Integrity & Constraints: Automora

## 1. Relational Integrity Invariants

Automora delegates integrity enforcement to the PostgreSQL relational engine as a defense-in-depth safeguard against application-layer bugs.

### 1.1 Foreign Key Cascade Discipline

- **Tenant Deletion:** Deleting an `organization` cascades to all related entities (`ON DELETE CASCADE`).
- **Commercial Documents:** Deleting an `enquiry` or `customer_account` that has associated active `quotations` or `sales_orders` is strictly restricted (`ON DELETE RESTRICT`). Historical bids must never be orphaned.

### 1.2 Check Constraints

Check constraints enforce mathematical sanity at the storage layer:

```sql
-- Ensure unit prices and quantities cannot be negative
ALTER TABLE quotation_items
    ADD CONSTRAINT chk_item_quantity_positive CHECK (quantity > 0),
    ADD CONSTRAINT chk_item_cost_non_negative CHECK (unit_cost >= 0),
    ADD CONSTRAINT chk_item_price_non_negative CHECK (unit_price >= 0);

-- Ensure revision number is zero or positive
ALTER TABLE quotation_revisions
    ADD CONSTRAINT chk_rev_num_non_negative CHECK (revision_number >= 0);

-- Ensure gross margin percentage does not exceed 100%
ALTER TABLE quotation_revisions
    ADD CONSTRAINT chk_margin_valid_range CHECK (gross_margin_percent <= 100.00);
```

---

## 2. Transaction Boundaries & Concurrency

1. **Explicit Isolation Level:** Multi-table mutations (e.g. creating a new revision + cloning 150 items + resetting approvals) execute inside a transaction using `READ COMMITTED` or `REPEATABLE READ`.
2. **Optimistic Locking:** Quotation master records utilize a `version` integer column incremented on every update to prevent lost-update anomalies during concurrent editing.
