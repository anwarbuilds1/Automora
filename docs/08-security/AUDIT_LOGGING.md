# Audit Logging Architecture & Standards: Automora

## 1. Compliance Audit Trail Requirements

In commercial bidding and industrial execution, audit logs serve as legally defensible evidence of who approved what price, when, and under what conditions.

Automora maintains an **Append-Only Immutable Audit Log** for all commercial, authorization, and financial state transitions.

---

## 2. Audited System Events

The following actions must generate an audit log record:

- User login, logout, failed login attempts, password changes.
- Quotation created, modified, revised, or deleted.
- Quotation submitted for approval, approved, rejected, or revised.
- Margin threshold override or custom discount application.
- Customer purchase order attached and Sales Order confirmed.
- User role changes or organization policy updates.

---

## 3. Audit Log Entry Schema

```json
{
  "id": "e8d91f24-65a2-4f3b-b98a-78a9c2f6d012",
  "organizationId": "550e8400-e29b-41d4-a716-446655440000",
  "userId": "d3b07384-d113-433e-b816-0a2f42a78484",
  "action": "QUOTATION_REVISION_APPROVED",
  "entityType": "QuotationRevision",
  "entityId": "az-q-2026-0042-rev-1",
  "timestamp": "2026-11-12T15:10:00Z",
  "ipAddress": "198.51.100.42",
  "userAgent": "Mozilla/5.0 ... Chrome/130",
  "stateSnapshot": {
    "revisionNumber": 1,
    "grossMarginPercent": 16.96,
    "sellingPrice": 56000.0,
    "approvalTier": "LEVEL_2_DIRECTOR",
    "comments": "Approved strategic client deal"
  },
  "hash": "a8f5c... (SHA-256 hash linking previous log entry)"
}
```
