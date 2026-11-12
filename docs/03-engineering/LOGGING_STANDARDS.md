# Logging & Observability Standards: Automora

## 1. Structured Logging Principles

Automora mandates **Structured JSON Logging** across all environments. Unstructured `console.log` statements with raw string concatenation are prohibited in production.

---

## 2. Standard Log Entry Schema

Every log statement emitted by the system contains standard metadata:

```json
{
  "timestamp": "2026-11-12T14:32:01.120Z",
  "level": "INFO",
  "message": "Quotation submitted for approval",
  "context": {
    "organizationId": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "d3b07384-d113-433e-b816-0a2f42a78484",
    "quotationId": "az-q-2026-0042",
    "revisionNumber": 1,
    "grossMarginPercent": 18.4,
    "requiredApprovalTier": "LEVEL_2_DIRECTOR"
  },
  "correlationId": "req-89e4726b-1f8a-4d37-9753-3bc516f8ef19",
  "service": "automora-backend",
  "module": "quotations"
}
```

---

## 3. Log Levels & Usage

| Level       | When to Use                                                                                        | Production Behavior                              |
| :---------- | :------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| **`ERROR`** | Unhandled exceptions, failed database operations, critical external service failures.              | Always logged; alerts oncall/Sentry.             |
| **`WARN`**  | Recoverable issues: margin threshold breaches, retryable notification errors, rate limit warnings. | Logged; tracked in dashboards.                   |
| **`INFO`**  | Key business milestones: Quote created, Revision branched, Approval granted, Order confirmed.      | Default production logging level.                |
| **`DEBUG`** | Detailed calculation steps, query execution metrics, event bus dispatch diagnostics.               | Disabled in production; active in staging/local. |

---

## 4. Sensitive Data Masking

Logs must never contain:

- Passwords, JWT tokens, or API secrets.
- Full customer credit card numbers.
- Unencrypted tax or bank account credentials.
