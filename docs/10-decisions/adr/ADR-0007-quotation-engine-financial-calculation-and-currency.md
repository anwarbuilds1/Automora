# ADR-0007: Quotation Engine Financial Calculation & Currency Arithmetic

## Status

**Approved** (Incorporating Phase 3 Adversarial Audit Corrections)

## Date

2026-11-13

## Context

Automora generates commercial bids for industrial automation projects that range from small equipment distribution orders ($1,000) to complex multi-million dollar turnkey engineering contracts.

Authoritative calculations include line-item unit costs, inbound freight, landed costs, labor hour rates, gross margin %, markup %, line discounts, commercial project discounts, outbound freight, and statutory taxes (GST, VAT, Sales Tax).

In standard software development, utilizing IEEE-754 binary floating-point numbers (`number` in JavaScript/TypeScript, `FLOAT` or `REAL` in PostgreSQL) introduces representation errors (e.g., `0.1 + 0.2 = 0.30000000000000004`). In commercial contracting, cumulative rounding errors cause line-item tables to fail to sum to document totals, creating customer invoice rejection, tax audit liabilities, and margin floor calculation errors.

Furthermore, adversarial review identified that:

1. Flat document-level tax fails where projects combine hardware (18%), civil works (12%), and export supplies (0% LUT).
2. Lump-sum project discounts without pro-rata line allocation prevent line-item schedule reconciliation on client invoices.
3. Optional add-ons must not distort base contract totals while retaining individual margin analysis.

## Decision

We adopt **Arbitrary-Precision Fixed-Decimal Arithmetic with Line-Level Taxation and Pro-Rata Discount Allocation**:

1. **Database Persistence:**
   - Monetary values and rates in PostgreSQL are stored as `NUMERIC(15, 4)` for internal calculation fields and rates, and rounded to currency minor units (`NUMERIC(15, 2)` or ISO currency decimal count) for finalized commercial totals.
   - Line-item quantities are stored as `NUMERIC(12, 3)` to support fractional measurements (e.g., meters of cable, kilograms of copper).
   - Floating-point types (`FLOAT`, `DOUBLE PRECISION`, `REAL`) are strictly banned from commercial schemas.
2. **TypeScript Application Layer:** Authoritative calculation services must execute financial mathematics using an arbitrary-precision decimal engine (`decimal.js` or string-scaled integer math). Standard JavaScript `number` arithmetic is prohibited for financial sums.
3. **Rounding Strategy:** The engine standardizes on **Banker's Rounding (`ROUND_HALF_EVEN`)** to prevent upward statistical skew across multi-hundred line-item BOM schedules.
4. **Line-Level Multi-Tier Taxation:**
   - Each line item carries its own statutory `taxCode`, `taxRatePercent`, `lineTaxAmount`, and `isTaxExempt` flag.
   - Base document tax is the exact sum of line taxes ($\sum_{i \in \text{Base}} \text{lineTaxAmount}_i$).
   - Both `EXCLUSIVE` (B2B default) and `INCLUSIVE` tax treatments are supported.
5. **Deterministic Pro-Rata Project Discounting:**
   - Commercial project discounts are distributed pro-rata across line items marked `discountEligibility: 'ELIGIBLE'`, strictly excluding pass-through freight and third-party software buyouts.
   - Rounding residuals are allocated deterministically to the highest-value eligible item.
6. **Segregation of Optional Items:**
   - Items with `isOptional = true` are strictly excluded from base subtotal, base tax, and base grand total, while maintaining independent cost, selling price, and gross margin calculations.
7. **Multi-Currency & FX Buffers:**
   - Monetary values are bound to ISO 4217 currency codes with dynamic minor-unit resolution.
   - Foreign component buyouts incorporate a configurable currency volatility buffer percentage (`fxBufferPercent`), recording the spot rate, source, and retrieval timestamp.

## Alternatives Considered

1. **Standard IEEE-754 Numbers (`number`):** Rejected. Inherent floating-point inaccuracy produces penny discrepancies and fails audit reproducibility.
2. **Integer Minor Units (e.g., Cents/Paise stored as integers):** Rejected for industrial BOMs. Industrial automation requires fractional unit costs (e.g., wire at \$0.0425 per meter, or small terminal blocks at \$0.125 each). Integer cents cannot handle sub-cent pricing without arbitrary scaling factors that complicate queries.
3. **Flat Document-Level Tax:** Rejected during adversarial review. Fails composite works contracts and mixed goods/services schedules.

## Consequences

- **Positive:** 100% deterministic, mathematically auditable, and reproducible financial calculations. Full compliance with commercial contracting standards and line-item tax audits.
- **Negative / Trade-offs:** Slight computational overhead compared to primitive hardware floats (negligible for web quotation requests of < 1,000 items). Requires enforcing decimal wrapper conventions in domain services.

## Security & Multi-Tenancy Impact

Financial calculation functions run strictly in memory within the tenant context. Organization-specific margin floors, tax rates, and currency settings are resolved dynamically from the tenant's profile.

## References

- [QUOTATION_CALCULATION_SPEC.md](file:///home/anwar/Workspace/personal/automora/docs/04-workflows/QUOTATION_CALCULATION_SPEC.md)
- [ADR-0006-quotation-approval-and-revision-invariants.md](file:///home/anwar/Workspace/personal/automora/docs/10-decisions/adr/ADR-0006-quotation-approval-and-revision-invariants.md)
- [PHASE_3_ADVERSARIAL_REVIEW.md](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_3_ADVERSARIAL_REVIEW.md)
