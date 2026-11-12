# Database Migrations Governance: Automora

## 1. Migration Principles

1. **Version Controlled & Immutable:** Every database change is defined in an explicit, timestamped migration file. Applied migrations are **immutable** and must never be altered retroactively.
2. **Reversible (Up & Down):** Every migration must specify an `up` transition and an exact `down` rollback procedure.
3. **Expand-and-Contract Pattern:** Destructive modifications (renaming columns, dropping tables) must occur across multiple releases to support zero-downtime rolling deploys:
   - _Phase 1 (Expand):_ Add new column; dual-write.
   - _Phase 2 (Migrate):_ Backfill historical data.
   - _Phase 3 (Contract):_ Remove old column in subsequent deployment.

---

## 2. Standard Migration Workflow

```bash
# 1. Create a new migration file
pnpm migration:create add_quotation_revision_notes

# 2. Review the generated SQL in migrations/<timestamp>_add_quotation_revision_notes.sql
# 3. Test migration on local development database
pnpm migration:up

# 4. Verify rollback execution
pnpm migration:down
pnpm migration:up
```

---

## 3. Mandatory Safety Rules

- **Zero Manual DDL in Production:** Developers and administrators are prohibited from running direct `ALTER TABLE` commands on staging or production databases.
- **Concurrent Index Creation:** Indexes on production tables must use `CREATE INDEX CONCURRENTLY` to avoid acquiring exclusive write locks.
- **Tenant Isolation in Schema:** Every table created via migration must explicitly execute `ALTER TABLE <name> ENABLE ROW LEVEL SECURITY;` and apply the tenant isolation policy.
