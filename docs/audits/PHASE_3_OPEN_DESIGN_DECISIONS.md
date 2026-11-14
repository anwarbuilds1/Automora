# Automora Phase 3: Open Design Decisions & Discovery Matrix

## 1. Classification Taxonomy

To prevent premature hardcoding of vendor-specific workflows or unvalidated accounting practices into core schemas, all Phase 3 decisions are classified into four distinct governance categories:

```mermaid
flowchart TD
    D["Phase 3 Design Decisions"]
    D --> C1["1. Verified Architectural Constraints\n(Non-negotiable invariants)"]
    D --> C2["2. Adopted Design Decisions\n(Architectural decisions formally specified)"]
    D --> C3["3. Unvalidated Business Assumptions\n(Reasonable hypotheses handled via configurability)"]
    D --> C4["4. Customer Discovery Requirements\n(Direct stakeholder discovery needed)"]
```

---

## 2. Decision Registry & Categorization

### 2.1 Verified Architectural Constraints (Non-Negotiable)

These decisions are anchored directly in `AGENTS.md`, existing ADRs (0001–0006), and verified repository code:

| Ref        | Verified Constraint                                    | Source Reference                          | Impact on Phase 3 Implementation                                                                                                                                      |
| :--------- | :----------------------------------------------------- | :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **VAC-01** | **Modular Monolith & Public APIs**                     | `AGENTS.md` §2.1 & `MODULE_BOUNDARIES.md` | Quotations live under `src/modules/quotations`. Catalogues and suppliers expose public entry points `@/modules/catalog` and `@/modules/suppliers`. Zero deep imports. |
| **VAC-02** | **PostgreSQL Kernel RLS (`FORCE ROW LEVEL SECURITY`)** | `AGENTS.md` §2.3 & `MULTI_TENANCY.md`     | Every persistent table (`quotations`, `quotation_versions`, `quotation_line_items`, `catalog_*`, `suppliers`) enforces kernel RLS.                                    |
| **VAC-03** | **Quotation Revision Immutability**                    | `ADR-0006`, `ADR-0008` & `AGENTS.md` §2.4 | Once in `APPROVED`, `SENT`, `SUPERSEDED`, `WON`, or `LOST`, a revision cannot be altered. Changes require branching (`rev_number + 1`) and reset approvals.           |
| **VAC-04** | **Backend Authoritative Financial Calculations**       | `AGENTS.md` §2.4 & `ADR-0007`             | Financial totals are computed on the backend using arbitrary-precision decimals. Client-submitted prices and margins are strictly discarded.                          |
| **VAC-05** | **Strict 250 LOC Limit per Source File**               | `AGENTS.md` §3                            | Decompose quotation calculations, cloner, diff engine, and controllers into small, cohesive source files $\le 250$ LOC.                                               |
| **VAC-06** | **Enquiry Pre-requisite for Quotations**               | `PHASE_2B_VERIFICATION.md`                | Quotations created from an enquiry require `customer.status === 'ACTIVE'`, `enquiry.status === 'QUOTATION_READY'`, and `review.outcome === 'ACCEPTED'`.               |

---

## 2.2 Adopted & Specified Design Decisions

These engineering choices were formulated and formally incorporated into Phase 3 architecture specifications:

| Ref        | Adopted Design Decision                                                 |                                   Status in Specs                                    | Rationale & Specification Reference                                                                                                                     |
| :--------- | :---------------------------------------------------------------------- | :----------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **PDD-01** | **Arbitrary-Precision Decimal Storage (`NUMERIC(15, 4)`)**              |                               **Adopted** (`ADR-0007`)                               | Eliminates IEEE-754 floating-point inaccuracies. Unit quantities stored as `NUMERIC(12, 3)`.                                                            |
| **PDD-02** | **Half-Even Rounding (Banker's Rounding)**                              |                               **Adopted** (`ADR-0007`)                               | Eliminates upward cumulative bias in large multi-hundred-item BOM schedules. Standardizes document footer reconciliation.                               |
| **PDD-03** | **Row-Level Deep-Cloning with Concurrency Lock**                        |                               **Adopted** (`ADR-0008`)                               | Revisions clone line items atomically under pessimistic `SELECT ... FOR UPDATE` lock and `UNIQUE (quotation_id, version_number)` constraint.            |
| **PDD-04** | **Dedicated Catalogue & Supplier Modules**                              |                               **Adopted** (`ADR-0009`)                               | Isolates master catalog and vendor buyout tracking into `@/modules/catalog` and `@/modules/suppliers` for reuse by Procurement.                         |
| **PDD-05** | **Line-Level Multi-Tier Tax Engine**                                    |                   **Adopted** (`QUOTATION_CALCULATION_SPEC.md` §5)                   | Line-item `taxCode`, `taxRatePercent`, `lineTaxAmount`, and exemption overrides (`LUT/Export`). Supports `EXCLUSIVE` and `INCLUSIVE` modes.             |
| **PDD-06** | **Deterministic Pro-Rata Project Discounting**                          |                   **Adopted** (`QUOTATION_CALCULATION_SPEC.md` §4)                   | Allocates commercial project discounts across eligible lines, excluding pass-through freight and software buyouts. Residuals allocated to highest line. |
| **PDD-07** | **Server-Keyed HMAC-SHA256 Approval Proofs & DB Immutability Triggers** |              **Adopted** (`QUOTATION_REVISION_SPEC.md` §6 & `ADR-0008`)              | Replaces naive SHA-256 with signed `ApprovalProof` contract, verified via key ID (`kid`), backed by PostgreSQL kernel triggers.                         |
| **PDD-08** | **Segregation of Optional Line Items**                                  | **Adopted** (`QUOTATION_DOMAIN_DESIGN.md` §3.5 & `QUOTATION_CALCULATION_SPEC.md` §6) | Keeps `isOptional = true` items outside base contract totals while maintaining independent margin analysis and separate rollups.                        |
| **PDD-09** | **Nested Assembly Pricing Modes (`ROLLED_UP` vs `FIXED_KIT`)**          |             **Adopted** (`QUOTATION_DOMAIN_DESIGN.md` §3.4 & `ADR-0009`)             | Formalizes whether assemblies roll up child component prices or represent fixed-price kits with zero-priced manufacturing children.                     |

---

## 2.3 Unvalidated Business Assumptions & Configurable Protections

These assumptions represent common industrial engineering practices, mitigated by software configurability to prevent workflow lock-in:

| Ref        | Business Assumption                          | Operational Hypothesis                                                                                                            | Configurable Protection in Architecture                                                                                               |
| :--------- | :------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **UBA-01** | **BOM Grouping Taxonomy**                    | Integrators structure BOMs by functional physical subsystem (e.g. "PLC Panel", "Remote I/O", "Instrumentation", "Services").      | `itemGroup` is a flexible string attribute rather than a rigid enum, allowing tenant-defined groups.                                  |
| **UBA-02** | **Supplier Special Price Agreements (SPAs)** | Integrators negotiate project-specific buyout quotes from distributors with firm validity dates.                                  | Supplier quotation links on line items are optional; ad-hoc buyout pricing with manual vendor entry is fully supported.               |
| **UBA-03** | **Pro-Rata Project Discounting**             | When an overall project discount is applied, distributing pro-rata across eligible items satisfies customer invoice requirements. | Supported alongside direct line-item discounts; line items can be flagged as `discountEligibility: 'EXCLUDED'` or `'ELIGIBLE'`.       |
| **UBA-04** | **Overhead & Defect Reserve Allocations**    | Standard industrial practices allocate 2–5% factory overhead and 1–2% warranty reserve to base direct costs.                      | Overhead and warranty percentages default to 0.00% if tenant bundles overhead into labor rates or markups.                            |
| **UBA-05** | **Separation of Proposal Documents**         | Customers require distinct unpriced Technical Proposals for engineering and priced Commercial Proposals for purchasing.           | Quotation document service supports generating separate (`TECHNICAL`, `COMMERCIAL`) or combined proposals via template configuration. |

---

## 2.4 Customer Discovery Requirements (AZtec & Design Partners)

These specific workflow questions will be validated during design partner discovery sessions with AZtec Automation Solutions:

```mermaid
flowchart LR
    DISC["Customer Discovery Sessions (AZtec Automation Solutions)"]

    DISC --> Q1["1. Component Pricing Entry (List Less Multiplier vs Net Buyout)"]
    DISC --> Q2["2. Works Contract Taxation Practice (Composite vs Itemized GST)"]
    DISC --> Q3["3. Foreign Exchange Buyout Hedging (Fixed Buffer vs Variable Terms)"]
    DISC --> Q4["4. Commercial Payment Milestones (Advance, FAT, SAT, PBG)"]
    DISC --> Q5["5. Optional Component Annexure Presentation in PDF"]
```

#### Detailed Discovery Questionnaire:

1. **Component Pricing Entry Mechanics:**
   - _Question:_ Do your estimation engineers look up OEM list prices and apply standard multiplier discounts (e.g. List \$1,000 less 42% discount = \$580 net cost), or do they input net buyout costs directly from supplier email bids?
   - _Discovery Target:_ Validates whether Catalog UI should prioritize discount-multiplier calculators or rapid net-cost entry.
2. **Composite Contract Taxation (GST/VAT):**
   - _Question:_ In turnkey panel and SCADA projects, do you bill hardware and programming as separate tax line items (e.g., 18% HSN for panels vs 18% SAC for engineering), or do you bill under a single Composite Works Contract rate?
   - _Discovery Target:_ Confirms line-level tax calculation defaults vs composite works contract rollup options.
3. **Multi-Currency Hedging & Foreign Buyouts:**
   - _Question:_ When you purchase specialized instruments in EUR or USD but submit client proposals in local currency, how do you handle FX fluctuation during the 60-day bid validity? Do you apply a fixed currency buffer %, or adjust terms?
   - _Discovery Target:_ Calibrates default `fxBufferPercent` settings.
4. **Commercial Payment Milestone Templates:**
   - _Question:_ What are your standard payment milestone structures (e.g. 20% advance, 60% against dispatch, 10% after FAT, 10% after commissioning / PBG), and what variations trigger mandatory Finance signoff?
   - _Discovery Target:_ Informs default approval rule presets for Phase 4.
5. **Alternative & Optional Component Presentation:**
   - _Question:_ When offering client options (e.g. "Option A: Standard Fan Cooling vs Option B: Panel Air Conditioner"), how must this appear in the final proposal PDF? Should optional items appear in an unadded annexure table?
   - _Discovery Target:_ Shapes customer-facing proposal PDF layout templates.
