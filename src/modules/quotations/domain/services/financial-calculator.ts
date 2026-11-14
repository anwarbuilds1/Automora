import { QuotationMath } from './quotation-math';
import {
  CalculatedItemOutput,
  CalculationResult,
  CalculatorItemInput,
  CalculatorVersionInput,
} from './financial-calculator-types';
import { FinancialItemComputer } from './financial-item-computer';
import { FinancialDiscountAllocator } from './financial-discount-allocator';

export { CalculatedItemOutput, CalculationResult, CalculatorItemInput, CalculatorVersionInput };

export class FinancialCalculator {
  static calculate(
    version: CalculatorVersionInput,
    rawItems: CalculatorItemInput[],
  ): CalculationResult {
    const decimals = version.currencyDecimals ?? 2;
    const defaultMargin = version.targetGrossMarginPercent ?? '25.00';
    const defaultMarkup = version.targetMarkupPercent ?? '33.33';

    // 1. Initial item prices and costs
    const precalculated = rawItems.map((item, idx) =>
      FinancialItemComputer.computeItemInitial(
        item,
        idx,
        version.pricingMode,
        defaultMargin,
        defaultMarkup,
        decimals,
      ),
    );

    // 2. Pro-rata project discount allocation
    const discountResult = FinancialDiscountAllocator.allocateProjectDiscount(
      version,
      precalculated,
      decimals,
    );

    // 3. Taxes
    const finalItems = discountResult.items.map((item) =>
      FinancialItemComputer.computeItemTax(item, version.taxTreatment, decimals),
    );

    // 4. Rollups & snapshot
    return this.buildRollups(version, finalItems, discountResult.totalDiscount, decimals);
  }

  private static buildRollups(
    version: CalculatorVersionInput,
    items: CalculatedItemOutput[],
    totalDiscount: bigint,
    decimals: number,
  ): CalculationResult {
    let baseSubtotal = 0n;
    let optionalSubtotal = 0n;
    let baseTaxes = 0n;
    let optionalTaxes = 0n;
    let totalBaseCost = 0n;

    const taxSummaryMap = new Map<
      string,
      { rate: string; taxableAmount: bigint; taxAmount: bigint }
    >();

    for (const item of items) {
      const tsp = QuotationMath.parse(item.lineTotalSellingPrice);
      const tc = QuotationMath.parse(item.lineTotalCost);
      const tax = QuotationMath.parse(item.lineTaxAmount);
      const esp = QuotationMath.parse(item.effectiveSellingPrice);

      if (item.isOptional) {
        optionalSubtotal += tsp;
        optionalTaxes += tax;
      } else {
        baseSubtotal += tsp;
        baseTaxes += tax;
        totalBaseCost += tc;

        if (!taxSummaryMap.has(item.taxCode)) {
          taxSummaryMap.set(item.taxCode, {
            rate: item.taxRatePercent,
            taxableAmount: 0n,
            taxAmount: 0n,
          });
        }
        const taxEntry = taxSummaryMap.get(item.taxCode)!;
        taxEntry.taxableAmount += esp;
        taxEntry.taxAmount += tax;
      }
    }

    const isInclusive = version.taxTreatment === 'INCLUSIVE';
    const outboundFreight = QuotationMath.parse(version.outboundFreight ?? '0.00');
    const baseNetSelling = baseSubtotal - totalDiscount + outboundFreight;
    const baseGrandTotal = isInclusive ? baseNetSelling : baseNetSelling + baseTaxes;
    const optGrandTotal = isInclusive ? optionalSubtotal : optionalSubtotal + optionalTaxes;
    const combinedTotal = baseGrandTotal + optGrandTotal;

    // In inclusive pricing, revenue net of statutory tax is baseNetSelling - baseTaxes
    const netRevenue = isInclusive ? baseNetSelling - baseTaxes : baseNetSelling;
    const trueProfit = netRevenue - totalBaseCost;
    let trueMargin: string | null = null;
    let trueMarkup: string | null = null;
    const p100 = QuotationMath.parse('100.00');

    if (netRevenue > 0n) {
      const marginBigInt = QuotationMath.div(QuotationMath.mul(trueProfit, p100), netRevenue);
      trueMargin = QuotationMath.format(marginBigInt, 2);
    }
    if (totalBaseCost > 0n) {
      const markupBigInt = QuotationMath.div(QuotationMath.mul(trueProfit, p100), totalBaseCost);
      trueMarkup = QuotationMath.format(markupBigInt, 2);
    }

    const taxSummary = Array.from(taxSummaryMap.entries()).map(([taxCode, val]) => ({
      taxCode,
      rate: val.rate,
      taxableAmount: QuotationMath.format(val.taxableAmount, decimals),
      taxAmount: QuotationMath.format(val.taxAmount, decimals),
    }));

    const snapshot = {
      currency: version.currency ?? 'USD',
      currencyDecimals: decimals,
      exchangeRate: version.exchangeRate ?? '1.0000',
      pricingMode: version.pricingMode,
      taxTreatment: version.taxTreatment,
      baseCommercialSummary: {
        grossSellingPrice: QuotationMath.format(baseSubtotal, decimals),
        projectDiscountPercent: version.projectDiscountPercent ?? '0.00',
        projectDiscountAmount: QuotationMath.format(totalDiscount, decimals),
        allocatedDiscountTotal: QuotationMath.format(totalDiscount, decimals),
        netSellingPrice: QuotationMath.format(baseNetSelling, decimals),
        outboundFreight: QuotationMath.format(outboundFreight, decimals),
        taxableBase: QuotationMath.format(
          isInclusive ? baseNetSelling - baseTaxes : baseNetSelling,
          decimals,
        ),
        taxAmount: QuotationMath.format(baseTaxes, decimals),
        grandTotal: QuotationMath.format(baseGrandTotal, decimals),
      },
      optionalCommercialSummary: {
        optionalSubtotal: QuotationMath.format(optionalSubtotal, decimals),
        optionalTaxAmount: QuotationMath.format(optionalTaxes, decimals),
        optionalGrandTotal: QuotationMath.format(optGrandTotal, decimals),
      },
      combinedSummary: {
        combinedIndicativeTotal: QuotationMath.format(combinedTotal, decimals),
      },
      taxSummary,
      profitability: {
        trueGrossProfit: QuotationMath.format(trueProfit, decimals),
        trueGrossMarginPercent: trueMargin,
        trueMarkupPercent: trueMarkup,
      },
      calculationTimestamp: new Date().toISOString(),
      algorithmVersion: 'v2.0-line-tax-prorata',
    };

    return {
      items,
      baseSubtotal: QuotationMath.format(baseSubtotal, decimals),
      optionalItemsSubtotal: QuotationMath.format(optionalSubtotal, decimals),
      baseTaxes: QuotationMath.format(baseTaxes, decimals),
      optionalItemsTaxes: QuotationMath.format(optionalTaxes, decimals),
      baseGrandTotal: QuotationMath.format(baseGrandTotal, decimals),
      combinedIndicativeTotal: QuotationMath.format(combinedTotal, decimals),
      totalCost: QuotationMath.format(totalBaseCost, decimals),
      trueGrossProfit: QuotationMath.format(trueProfit, decimals),
      trueGrossMarginPercent: trueMargin,
      trueMarkupPercent: trueMarkup,
      allocatedProjectDiscountTotal: QuotationMath.format(totalDiscount, decimals),
      financialCalculationSnapshot: snapshot,
    };
  }
}
