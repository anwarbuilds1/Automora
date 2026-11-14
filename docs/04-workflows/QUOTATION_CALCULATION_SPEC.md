# Quotation Financial Calculation Specification: Automora (Phase 3)

## 1. Objective & Non-Negotiable Calculation Invariants

Financial calculations in **Automora** represent legally binding commercial bids with high capital exposure. All calculations must be:

1. **Deterministic & Reproducible:** A quotation snapshot rendered 5 years later must compute to the exact penny without variation.
2. **Backend Authoritative:** The backend recalculates every price, cost, margin, discount, and tax from first principles. Client-submitted totals are strictly discarded.
3. **Floating-Point Prohibited:** All authoritative financial operations must use arbitrary-precision decimal arithmetic (e.g. `decimal.js` in TypeScript, `NUMERIC(15, 4)` in PostgreSQL). Standard IEEE-754 floating-point operations (`number` in JavaScript/TypeScript) are strictly prohibited.
4. **Line-Level Mixed Taxation:** Taxes must be evaluated at the line-item level to accommodate mixed goods/services classifications, works contracts, and tax-exempt exports.
5. **Deterministic Discount Reconciliation:** Document-level discounts must be allocated pro-rata across eligible line items so that line-item invoice schedules sum precisely to the discounted total.
6. **Segregation of Optional Items:** Optional add-on items must never inflate the base contract total, while retaining individual profitability analysis.
7. **Policy-Driven Margin Floors:** Margin thresholds, target margins, and approval triggers are organization-level configurations. Hardcoding universal margin rules is forbidden.

---

## 2. The Core Mathematical Distinction: Gross Margin vs. Markup

A frequent failure in industrial operations is conflating **Gross Margin** with **Markup**. Automora treats them as mathematically distinct concepts:

### 2.1 Definitions & Formulas

Let:

- $C$ = Total Cost (Landed component purchase cost + direct labor + engineering + overhead)
- $S$ = Selling Price (Quoted price to client before post-subtotal project discounts)
- $P$ = Gross Profit $= S - C$

```
                   Gross Profit ($)            S - C
Gross Margin (%) = ------------------ * 100 = ------- * 100
                   Selling Price ($)             S

                   Gross Profit ($)            S - C
Markup (%)       = ------------------ * 100 = ------- * 100
                     Total Cost ($)              C
```

### 2.2 Mathematical Interconversion

$$\text{Gross Margin} = \frac{\text{Markup}}{1 + \text{Markup}} \quad \Longleftrightarrow \quad \text{Markup} = \frac{\text{Gross Margin}}{1 - \text{Gross Margin}}$$

### 2.3 The "Margin Floor" Commercial Hazard

In an industrial bid with $\$100,000$ total cost:

- A salesperson adding a **20% Markup** quotes $\$120,000$.
- The resulting **Gross Margin** is:
  $$\frac{\$120,000 - \$100,000}{\$120,000} = \frac{\$20,000}{\$120,000} = 16.67\%$$
- If the company's executive approval policy sets a **20% Margin Floor**, this quote violates policy despite the salesperson believing they achieved 20%.

Automora provides three pricing derivation modes per line item:

| Pricing Mode                | Input from User              | Mathematical Derivation by Engine                                                    |
| :-------------------------- | :--------------------------- | :----------------------------------------------------------------------------------- |
| **Margin-Driven (Default)** | Target Gross Margin % ($GM$) | $S = \frac{C}{1 - \frac{GM}{100}}$ ; $\text{Markup} = \frac{GM}{1 - \frac{GM}{100}}$ |
| **Markup-Driven**           | Target Markup % ($M$)        | $S = C \times \left(1 + \frac{M}{100}\right)$ ; $GM = \frac{M}{1 + \frac{M}{100}}$   |
| **Fixed Price Entry**       | Target Selling Price ($S$)   | $GM = \frac{S - C}{S} \times 100$ ; $M = \frac{S - C}{C} \times 100$                 |

---

## 3. Line-Item Calculation Rules

For each BOM line item $i$:

### 3.1 Line-Item Quantities and Direct Costs

- $Q_i$ = Item quantity (`NUMERIC(12, 3)`, supporting fractional units like $12.500\text{ MTR}$)
- $UC_{\text{src}, i}$ = Source purchase buyout cost in supplier currency
- $\text{SpotFX}_i$ = Spot exchange rate into quotation base currency
- $\text{fxBuffer}_i$ = Configurable currency volatility buffer percentage (e.g. $2.0\%$)
- $\text{Effective Unit Cost } (UC_i) = UC_{\text{src}, i} \times \text{SpotFX}_i \times \left(1 + \frac{\text{fxBuffer}_i}{100}\right)$
- $UF_i$ = Inbound freight / duty / landed adder per unit
- $\text{Landed Unit Cost } (LUC_i) = UC_i + UF_i$
- $\text{Line Total Cost } (TC_i) = Q_i \times LUC_i$

### 3.2 Line-Item Selling Price & Line Discount

- $USP_i$ = Unit selling price (before line-item discount)
- $d_{\text{line}, i}$ = Line-item discount percentage ($0 \le d_{\text{line}, i} < 100$)
- $\text{Discounted Unit Selling Price } (DUSP_i) = USP_i \times \left(1 - \frac{d_{\text{line}, i}}{100}\right)$
- $\text{Line Total Selling Price } (TSP_i) = Q_i \times DUSP_i$
- $\text{Line Gross Profit } (LP_i) = TSP_i - TC_i$
- $\text{Line Gross Margin } (LGM_i) = \begin{cases} \frac{LP_i}{TSP_i} \times 100 & \text{if } TSP_i > 0 \\ 0 & \text{if } TSP_i = 0 \end{cases}$

---

## 4. Deterministic Pro-Rata Project Discount Allocation

When a commercial project discount ($D_{\text{proj}}$, fixed amount or percentage) is agreed with a client, leaving line-item prices unadjusted causes client invoicing schedules to fail reconciliation. Automora allocates project discounts pro-rata across eligible line items.

### 4.1 Discount Eligibility Categorization

Each line item carries a `discountEligibility` classification:

- **`ELIGIBLE` (Default):** Standard catalog products, panel enclosures, shop fabrication labor, internal engineering services, and standard integration effort.
- **`EXCLUDED`:** Non-discountable items where the integrator is a pass-through intermediary, including:
  - Pass-through outbound freight and transit insurance.
  - Third-party proprietary software licenses (e.g., SCADA runtime, Microsoft SQL server CALs).
  - Statutory testing fees (e.g., third-party TUV/UL certification, seismic witnessing).
  - Fixed-buyout proprietary analyzers or specialized third-party buyouts.

### 4.2 Allocation Algorithm & Rounding Residual

Let $\mathcal{E}$ be the set of eligible line items ($i \in \mathcal{E}$ where $\text{isOptional} = \text{false}$ and $\text{discountEligibility} = \text{'ELIGIBLE'}$):

1. **Eligible Selling Subtotal:**
   $$S_{\text{elig}} = \sum_{i \in \mathcal{E}} TSP_i$$
2. **Project Discount Amount:**
   $$D_{\text{proj}} = \begin{cases} D_{\text{fixed}} & \text{if fixed lump-sum} \\ S_{\text{elig}} \times \left(\frac{d_{\text{proj}}}{100}\right) & \text{if percentage discount} \end{cases}$$
3. **Pro-Rata Share per Item:**
   For each item $i \in \mathcal{E}$, calculate proportional share:
   $$w_i = \frac{TSP_i}{S_{\text{elig}}}$$
   $$\text{rawDiscount}_i = \text{round}\left(D_{\text{proj}} \times w_i, 4\right)$$
4. **Rounding to Currency Minor Units & Residual Allocation:**
   Round each line discount to currency minor units ($D_i = \text{round}(rawDiscount_i, 2)$ using Banker's Rounding).
   Compute rounding residual:
   $$\Delta = D_{\text{proj}} - \sum_{i \in \mathcal{E}} D_i$$
   Allocate residual $\Delta$ (typically $+0.01$ or $-0.01$) to the eligible line item with the highest $TSP_i$.
5. **Effective Selling Price ($ESP_i$):**
   $$ESP_i = \begin{cases} TSP_i - D_i & \text{for } i \in \mathcal{E} \\ TSP_i & \text{for } i \notin \mathcal{E} \end{cases}$$

### 4.3 Invariants and Safeguards

- **Discount Ceiling:** $D_{\text{proj}} \le S_{\text{elig}}$ (cannot exceed eligible subtotal).
- **Non-Negative Safeguard:** $ESP_i \ge 0$ for all $i$.
- **Reconciliation Invariants:**
  $$\sum_{i \in \mathcal{E}} D_i = D_{\text{proj}}$$
  $$\sum_{i \in \text{Base}} ESP_i = \sum_{i \in \text{Base}} TSP_i - D_{\text{proj}}$$

---

## 5. Line-Level Multi-Tier Taxation Specification

In industrial automation, a quotation often contains mixed goods and services with distinct statutory tax treatments (e.g. GST in India, VAT in Europe, Sales Tax in the US). Automora executes taxation at the **Line-Item Level**.

### 5.1 Line Tax Calculation

For each line item $i$:

- $ESP_i$ = Effective discounted selling price
- $\text{taxCode}_i$ = Statutory tax code / classification (e.g. `HSN_8537` for control panels @ 18%, `SAC_9983` for engineering services @ 18%, `WORKS_CONTRACT` @ 12%, `ZERO_RATED` @ 0%).
- $\text{taxRatePercent}_i$ = Applicable statutory percentage.
- $\text{isTaxExempt}_i$ = Boolean flag. If `true`, tax is 0.00 and `taxExemptionReason` is recorded (e.g., "Export under Letter of Undertaking (LUT)").

$$\text{lineTaxAmount}_i = \begin{cases} 0.00 & \text{if } \text{isTaxExempt}_i = \text{true} \\ \text{round}\left(ESP_i \times \frac{\text{taxRatePercent}_i}{100}, 2\right) & \text{otherwise} \end{cases}$$

### 5.2 Tax Treatment: Exclusive vs Inclusive

- **`EXCLUSIVE` (Industrial B2B Default):** Quoted line selling price is net of tax. Total line invoice price $= ESP_i + \text{lineTaxAmount}_i$.
- **`INCLUSIVE`:** Quoted line selling price includes tax. The engine derives the net taxable base:
  $$\text{Net Taxable Base } (ESP_{\text{net}, i}) = \text{round}\left(\frac{ESP_i}{1 + \frac{\text{taxRatePercent}_i}{100}}, 4\right)$$
  $$\text{lineTaxAmount}_i = ESP_i - \text{round}(ESP_{\text{net}, i}, 2)$$

### 5.3 Jurisdiction Pluggability

- **Indian GST Case:** Automatically partitions `lineTaxAmount` into CGST (50%) + SGST (50%) for intra-state supply, or IGST (100%) for inter-state supply based on customer shipping address vs tenant facility state.
- **EU VAT Case:** Supports Standard, Reduced, and Reverse Charge (B2B intra-community supply with VAT ID validation).
- **US Sales Tax Case:** Destination-based state, county, and special district tax lookup.

---

## 6. Optional Items & Segregated Rollups

Items with `isOptional = true` represent customer options, add-ons, or alternative packages.

### 6.1 Segregated Rollup Sets

```mermaid
flowchart TD
    subgraph AllItems["All Line Items"]
        BASE["Base Items (isOptional = false)"]
        OPT["Optional Items (isOptional = true)"]
    end

    subgraph BaseRollup["1. Legally Binding Base Contract"]
        BS["Base Subtotal (S_base)"]
        BD["Allocated Project Discount (D_proj)"]
        BN["Base Net Selling (S_net)"]
        BF["Outbound Freight (F_out)"]
        BT["Base Line Taxes (T_base)"]
        BGT["Base Grand Total (G_base)"]
    end

    subgraph OptRollup["2. Optional Add-ons Rollup"]
        OS["Optional Subtotal (S_opt)"]
        OT["Optional Taxes (T_opt)"]
        OGT["Optional Indicative Total (G_opt)"]
    end

    subgraph Combined["3. Presentation Rollup"]
        CIT["Combined Indicative Total = G_base + G_opt"]
    end

    BASE --> BS --> BD --> BN --> BF --> BT --> BGT
    OPT --> OS --> OT --> OGT
    BGT & OGT --> CIT
```

1. **Base Quotation Subtotal ($S\_{\text{base}}$):** $\sum_{i \in \text{Base}} TSP_i$
2. **Base Net Selling Price ($S\_{\text{net}}$):** $S_{\text{base}} - D_{\text{proj}} + F_{\text{out}}$
3. **Base Taxes ($T\_{\text{base}}$):** $\sum_{i \in \text{Base}} \text{lineTaxAmount}_i$
4. **Base Grand Total ($G\_{\text{base}}$):** $S_{\text{net}} + T_{\text{base}}$ (The authoritative offer amount)
5. **Optional Items Subtotal ($S\_{\text{opt}}$):** $\sum_{i \in \text{Opt}} TSP_i$
6. **Optional Items Taxes ($T\_{\text{opt}}$):** $\sum_{i \in \text{Opt}} \text{lineTaxAmount}_i$
7. **Combined Indicative Total ($G\_{\text{indicative}}$):** $G_{\text{base}} + S_{\text{opt}} + T_{\text{opt}}$

---

## 7. True Margin Analysis & Approval Gate

The authoritative figure submitted to the Phase 4 Approval Engine is the **True Gross Margin** ($GM_{\text{true}}$):

$$\text{True Gross Profit } (P_{\text{true}}) = S_{\text{net}} - C_{\text{total, base}}$$
$$\text{True Gross Margin } (GM_{\text{true}}) = \frac{P_{\text{true}}}{S_{\text{net}}} \times 100$$

- If $GM_{\text{true}}$ falls below the tenant's configured margin floor, the quotation version cannot transition to `APPROVED` without formal signoff.
- **Optional Items Policy:** Tenant approval policies can independently enforce:
  - Evaluation of $GM_{\text{true}}$ on base items only (default).
  - Line-by-line margin floor assertion on all optional items.
  - Evaluation of combined indicative margin.

---

## 8. Currency Minor Units, Precision & Rounding Rules

1. **ISO 4217 Currency Decimals:**
   - Standard currencies (USD, EUR, GBP, INR): **2 minor units**.
   - Zero-decimal currencies (JPY, KRW, VND): **0 minor units**.
   - Three-decimal currencies (BHD, KWD, OMR): **3 minor units**.
2. **Intermediate Calculation Precision:** Stored and operated with **4 decimal places** (`NUMERIC(15, 4)`).
3. **Rounding Mode:** Banker's Rounding (`ROUND_HALF_EVEN`) is strictly mandated for all roundings.
4. **Sum-of-Lines Reconciliation Invariant:**
   $$S_{\text{base}} = \sum_{i \in \text{Base}} \text{round}(TSP_i, 2)$$
   $$T_{\text{base}} = \sum_{i \in \text{Base}} \text{lineTaxAmount}_i$$
   The document total is the exact sum of line components, eliminating rounding disputes.

---

## 9. Comprehensive Financial Calculation Snapshot (JSONB)

```json
{
  "currency": "USD",
  "currencyDecimals": 2,
  "exchangeRate": "1.0000",
  "pricingMode": "MARGIN_DRIVEN",
  "taxTreatment": "EXCLUSIVE",
  "costBreakdown": {
    "materialCost": "45250.00",
    "laborCost": "12400.00",
    "engineeringCost": "18600.00",
    "siteServiceCost": "6500.00",
    "factoryOverhead": "3800.00",
    "warrantyProvision": "1750.00",
    "contingencyReserve": "2500.00",
    "totalCost": "90800.00"
  },
  "baseCommercialSummary": {
    "grossSellingPrice": "125400.00",
    "projectDiscountPercent": "3.50",
    "projectDiscountAmount": "4389.00",
    "allocatedDiscountTotal": "4389.00",
    "netSellingPrice": "121011.00",
    "outboundFreight": "2500.00",
    "taxableBase": "123511.00",
    "taxAmount": "22231.98",
    "grandTotal": "145742.98"
  },
  "optionalCommercialSummary": {
    "optionalSubtotal": "8400.00",
    "optionalTaxAmount": "1512.00",
    "optionalGrandTotal": "9912.00"
  },
  "combinedSummary": {
    "combinedIndicativeTotal": "155654.98"
  },
  "taxSummary": [
    {
      "taxCode": "HSN_8537",
      "rate": "18.00",
      "taxableAmount": "98511.00",
      "taxAmount": "17731.98"
    },
    { "taxCode": "SAC_9983", "rate": "18.00", "taxableAmount": "25000.00", "taxAmount": "4500.00" }
  ],
  "profitability": {
    "trueGrossProfit": "30211.00",
    "trueGrossMarginPercent": "24.96",
    "trueMarkupPercent": "33.27"
  },
  "calculationTimestamp": "2026-11-13T00:25:00.000Z",
  "algorithmVersion": "v2.0-line-tax-prorata"
}
```
