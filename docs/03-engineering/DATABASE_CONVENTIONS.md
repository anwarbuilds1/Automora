# Database Conventions & Schema Standards: Automora

## 1. Relational Naming Conventions

All PostgreSQL database entities conform to strict naming rules:

- **Tables:** Plural, snake_case (e.g. `organizations`, `quotations`, `quotation_revisions`, `quotation_items`).
- **Primary Keys:** UUID v7 (time-ordered) named `id`.
- **Foreign Keys:** Singular table name + `_id` (e.g. `organization_id`, `quotation_id`, `user_id`).
- **Timestamps:** `created_at` and `updated_at` (TIMESTAMPTZ, UTC default `CURRENT_TIMESTAMP`).
- **Indexes:** Prefix indicates type: `idx_<table>_<columns>` for standard B-tree, `uq_<table>_<columns>` for unique constraints.

---

## 2. Multi-Tenancy Column Requirement

**Non-negotiable Invariant:** Every persistent business table MUST include:

```sql
organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE
```

And must have Row-Level Security enabled.

---

## 3. Financial & Numeric Precision

- **Monetary Values:** Never store currency amounts in floating-point types (`REAL`, `DOUBLE PRECISION`).
- **Allowed Types:**
  - `DECIMAL(15, 4)` for unit prices, exchange rates, and fractional discounts.
  - `DECIMAL(15, 2)` or `BIGINT` (cents/micros) for total currency amounts.
- **Percentages:** `DECIMAL(5, 2)` (e.g. `18.50%` gross margin).

---

## 4. Migrations & Schema Evolution

1. **Migration-Only Schema Changes:** Direct manual SQL modifications in production or shared staging environments are strictly forbidden.
2. **Backward Compatibility:** Schema migrations must be backward-compatible (expand-and-contract pattern) to support zero-downtime rolling deployments.
3. **Rollback Verification:** Every forward migration file must have a verified reversible rollback plan.
