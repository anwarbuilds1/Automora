# ADR-0008: Quotation Revision Snapshotting & Deep-Cloning Strategy

## Status

**Approved** (Incorporating Phase 3 Adversarial Audit Corrections)

## Date

2026-11-13

## Context

Industrial automation quotations require multiple revision iterations (`Rev 0`, `Rev 1`, `Rev 2`) as customers negotiate prices, refine scope, or amend technical specifications.

When a quotation revision is issued (`SENT`) or approved, it becomes a legally binding offer. If a revision is amended in place, audit trails are obliterated, historical margins cannot be reviewed, and downstream order reconciliation fails.

Furthermore, adversarial review established that:

1. Claiming an unkeyed SHA-256 hash alone makes records "tamper-proof" is an architectural fallacy; an attacker or rogue administrator with SQL write access can modify prices and recompute the hash.
2. Concurrent branching requests can race and generate colliding version numbers without pessimistic locking.

We need an architectural decision on revision persistence, concurrency control, and cryptographic approval verification.

## Decision

We adopt **Row-Level Deep-Cloning with Server-Keyed Approval Proofs and Database Kernel Immutability**:

1. **Explicit Revision Rows:** Each quotation version is an independent row in `quotation_versions` with dedicated line items in `quotation_line_items`.
2. **Atomic Deep-Cloning with Concurrency Lock:**
   - When branching `createRevision(quotationId, changeReason)` is called, the transaction acquires a row lock: `SELECT id FROM quotations WHERE id = $1 FOR UPDATE`.
   - The database enforces a unique constraint: `UNIQUE (quotation_id, version_number)`.
   - All line items, technical specifications, and commercial terms are cloned atomically with brand-new UUID primary keys.
3. **Embedded Calculation Snapshots:** Each version commits complete JSONB snapshots (`financial_calculation_snapshot`, `technical_scope_snapshot`, `commercial_terms_snapshot`).
4. **Server-Keyed Approval Proof Integrity:**
   - Approved revisions require a signed `ApprovalProof` issued by the Approvals module (`@/modules/approvals`).
   - The proof binds `organizationId`, `quotationId`, `versionId`, `contentDigest` (SHA-256 over canonical JSON), `policyVersion`, and approver identities.
   - The Approvals module signs the proof with a server-managed HMAC key (`HMAC-SHA256`) or asymmetric private key. The Quotations module verifies the signature before transitioning to `APPROVED`.
   - Signing keys support rotation via `keyId` metadata.
5. **Database Kernel Immutability Triggers:**
   - PostgreSQL trigger `enforce_quotation_version_immutability()` blocks `UPDATE` and `DELETE` operations on versions in `APPROVED`, `SENT`, `SUPERSEDED`, `WON`, or `LOST` status.
6. **Approval Decoupling:** Revisions never inherit approvals. `Rev N+1` always initializes in `DRAFT` with fresh approval requirements.

## Alternatives Considered

1. **Unkeyed SHA-256 Hash Alone:** Rejected during adversarial review. Vulnerable to recomputation by attackers with database write access.
2. **Delta / Diff Storage (Store only changes between revisions):** Rejected. Reconstructing past revisions requires traversing a graph of deltas. If any delta is corrupted or a schema changes, historical quote reproduction fails. In legal disputes, querying an exact point-in-time quote must be instantaneous and self-contained.
3. **Event Sourcing for Entire Quotation State:** Rejected. Introduces unnecessary operational complexity that violates the modular monolith architectural principles without adding tangible business value.

## Consequences

- **Positive:** Maximum operational simplicity and query performance. Single-table point-in-time lookups. Robust tamper-detection and strict concurrency safety.
- **Negative / Trade-offs:** Increased database storage footprint due to duplicated rows for unchanged line items across revisions. However, typical industrial quotes contain 20–200 items across 2–4 revisions; in PostgreSQL, 1,000 quotations consume less than 50 MB, easily mitigated by database compression and archiving.

## Security & Multi-Tenancy Impact

All revision rows and line-item rows carry `organization_id` and enforce `FORCE ROW LEVEL SECURITY`. Defense against raw database superuser attacks requires kernel-level trigger enforcement and immutable append-only audit logging.

## References

- [QUOTATION_REVISION_SPEC.md](file:///home/anwar/Workspace/personal/automora/docs/04-workflows/QUOTATION_REVISION_SPEC.md)
- [ADR-0006-quotation-approval-and-revision-invariants.md](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0006-quotation-approval-and-revision-invariants.md)
- [PHASE_3_ADVERSARIAL_REVIEW.md](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_3_ADVERSARIAL_REVIEW.md)
