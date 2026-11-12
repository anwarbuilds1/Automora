# Data Retention, Archival & Deletion Policy: Automora

## 1. Regulatory Context

Industrial automation projects often span multiple decades (e.g. control panels in nuclear power stations, municipal water treatment facilities, and automotive assembly lines). Equipment warranties, Factory Acceptance Test records, and original commercial quotation bills of materials must frequently be retained for **7 to 10 years** for statutory compliance and engineering traceability.

---

## 2. Retention Schedules

| Data Category                     | Retention Period                     | Storage Tier                        | Action Upon Expiration               |
| :-------------------------------- | :----------------------------------- | :---------------------------------- | :----------------------------------- |
| **Active Quotations & Revisions** | Indefinite during contract lifecycle | Primary PostgreSQL                  | None                                 |
| **Rejected / Lost Quotations**    | 5 Years after closing                | Cold / Archive Database             | Anonymized for win/loss benchmarking |
| **Audit Logs & Sign-Offs**        | 7 Years minimum                      | Write-Once-Read-Many (WORM) Storage | Sealed archival                      |
| **Quotation PDF Documents**       | 10 Years                             | Cloud Object Storage (Coldline)     | Archived to Glacier / Deep Archive   |
| **Disqualified Leads**            | 2 Years                              | Primary PostgreSQL                  | Soft-deleted / Purged                |

---

## 3. Tenant Offboarding & GDPR/DPDP Erasure

When an organization terminates its Automora subscription:

1. **Grace Period (30 Days):** Organization state set to `SUSPENDED`; tenant data remains accessible in read-only mode for bulk export.
2. **Export Package:** The tenant is provided with a complete cryptographic archive (SQL dump + PDF zip).
3. **Hard Deletion (Day 60):** PostgreSQL executing `DELETE FROM organizations WHERE id = :orgId;` cascades across all tables. Object storage assets in S3/GCS are purged.
