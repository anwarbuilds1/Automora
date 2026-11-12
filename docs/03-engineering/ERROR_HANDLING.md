# Error Handling & Exceptional States: Automora

## 1. Principles of Error Handling

1. **No Silent Swallowing:** Never use empty `catch` blocks or discard errors without logging.
2. **Predictable & Typed:** Domain and application errors must be explicitly typed. Prefer `Result<T, E>` patterns for expected operational failures (e.g. invalid margin, quote not found).
3. **No Information Leakage in Production:** Database schema details, SQL syntax errors, and internal stack traces must never be exposed to clients.

---

## 2. Standard Error Hierarchy

```mermaid
classDiagram
    class AppError {
        +String message
        +String code
        +Int statusCode
        +JSON details
    }

    class DomainError {
        +String code
    }

    class ValidationError {
        +List fieldViolations
    }

    class NotFoundError {
        +String entityName
        +String entityId
    }

    class UnauthorizedError {
        +String reason
    }

    class ConflictError {
        +String conflictResource
    }

    AppError <|-- DomainError
    AppError <|-- ValidationError
    AppError <|-- NotFoundError
    AppError <|-- UnauthorizedError
    AppError <|-- ConflictError
```

---

## 3. Standard HTTP Error Response Format

All API errors return RFC 7807 compliant JSON:

```json
{
  "type": "https://api.automora.io/errors/margin-threshold-violated",
  "title": "Margin Threshold Violated",
  "status": 422,
  "detail": "Quotation gross margin of 14.5% is below minimum allowed threshold of 20.0%. Executive approval required.",
  "instance": "/api/v1/quotations/az-q-2026-0042/revisions/0/dispatch",
  "timestamp": "2026-11-12T14:30:00Z",
  "code": "MARGIN_THRESHOLD_VIOLATED",
  "details": {
    "calculatedMargin": 14.5,
    "requiredMargin": 20.0
  }
}
```
