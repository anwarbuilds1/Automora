# SOLID Principles & Clean Code Standards: Automora

Automora applies the SOLID principles pragmatically to prevent both spaghetti code and over-engineered abstraction bloat.

---

## 1. Single Responsibility Principle (SRP)

- **Concept:** A class, service, or function should have one, and only one, reason to change.
- **Automora Application:**
  - `QuotationCalculator` has one job: compute totals, tax, and gross margin from BOM items. It does not handle database persistence or send emails.
  - `QuotationRepository` has one job: persist and query quotation entities. It does not calculate pricing formulas.
  - `QuotationPdfRenderer` has one job: render HTML/PDF layouts.

---

## 2. Open/Closed Principle (OCP)

- **Concept:** Software entities should be open for extension, but closed for modification.
- **Automora Application:**
  - The **Approval Policy Engine** evaluates rules via an extensible array of policy evaluators (`MarginPolicyEvaluator`, `ValuePolicyEvaluator`, `CreditTermsEvaluator`).
  - Adding a new approval criterion (e.g. hazardous area equipment check) requires adding a new evaluator class implementing `IApprovalRuleEvaluator` rather than mutating existing nested `if-else` blocks.

---

## 3. Liskov Substitution Principle (LSP)

- **Concept:** Subtypes must be substitutable for their base types without altering program correctness.
- **Automora Application:**
  - Repository implementations (e.g. `PostgresQuotationRepository` and an in-memory test fake `InMemoryQuotationRepository`) must conform identically to the contract specified by `IQuotationRepository`.

---

## 4. Interface Segregation Principle (ISP)

- **Concept:** Clients should not be forced to depend on interfaces they do not use.
- **Automora Application:**
  - Instead of a monolithic `IQuotationManager` with 40 methods, break down into small, targeted interfaces:
    - `IQuotationReader` (for read-only queries)
    - `IQuotationWriter` (for state mutations)
    - `IQuotationApprover` (for approval transitions)

---

## 5. Dependency Inversion Principle (DIP)

- **Concept:** High-level modules should not depend on low-level modules; both should depend on abstractions.
- **Automora Application:**
  - Application use cases depend on interfaces (`IQuotationRepository`, `INotificationGateway`) rather than concrete database clients or third-party SDKs.
