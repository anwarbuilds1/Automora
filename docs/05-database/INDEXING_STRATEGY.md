# Indexing Strategy & Performance: Automora

## 1. Indexing Principles

1. **Tenant-First Indexing:** Because every operational query filters by `organization_id`, almost all foreign-key and search indexes are composite B-tree indexes with `organization_id` as the leading column.
2. **Lean & Targeted:** Avoid indexing every column blindly. Every index incurs a write penalty during inserts, updates, and deletes.
3. **Partial Indexes for Active Workflows:** Leverage partial indexes to accelerate hot queries on pending approvals or active quotations without indexing decades of historical revisions.

---

## 2. Standard Composite & Partial Indexes

```sql
-- Composite index for tenant quotation lookup by status
CREATE INDEX idx_quotations_org_status
    ON quotations (organization_id, status);

-- Unique index for quote number within an organization
CREATE UNIQUE INDEX uq_quotations_org_quote_num
    ON quotations (organization_id, quote_number);

-- Composite index for revision lookup
CREATE INDEX idx_revisions_quotation_rev
    ON quotation_revisions (quotation_id, revision_number);

-- Partial index for fast retrieval of pending approvals
CREATE INDEX idx_pending_approvals
    ON approval_requests (organization_id, approver_user_id)
    WHERE status = 'PENDING';

-- GIN index for JSONB technical specifications search
CREATE INDEX idx_enquiries_specs_gin
    ON enquiries USING gin (technical_specifications);
```

---

## 3. Query Performance & EXPLAIN ANALYZE

- All critical API queries must be evaluated using `EXPLAIN (ANALYZE, BUFFERS)` to verify index usage and eliminate sequential scans on large tables.
- Target execution time for indexed queries is `< 15ms`.
