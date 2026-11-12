# Backup & Data Protection Strategy: Automora

## 1. PostgreSQL Backup Schedule

To guarantee business continuity for industrial clients, Automora enforces automated multi-tier database backups:

1. **Continuous Write-Ahead Logging (WAL):** Continuous WAL archiving enables Point-in-Time Recovery (PITR) to any second within the past 30 days.
2. **Daily Full Backups:** Automated full database snapshots taken every 24 hours during off-peak hours (02:00 UTC) and replicated to an off-site secondary cloud region.
3. **Weekly Cold Archives:** Weekly snapshots stored with immutable object locking (WORM) for 90 days.

---

## 2. Object Storage Asset Backups

- Quotation PDFs, customer technical schematics, and purchase order scans are stored in S3/GCS with **Cross-Region Replication (CRR)** enabled.
- Versioning is enabled on all asset buckets to protect against accidental deletion.

---

## 3. Verification & Restoration Drill

- Backups are only valid if they can be restored.
- **Monthly Automated Restore Drill:** An automated CI job restores the latest database snapshot into an isolated staging container, executes database integrity tests, and reports success.
