import { QuotationMath } from './quotation-math';
import { CalculatedItemOutput, CalculatorVersionInput } from './financial-calculator-types';

export class FinancialDiscountAllocator {
  static allocateProjectDiscount(
    version: CalculatorVersionInput,
    items: CalculatedItemOutput[],
    decimals: number,
  ): { items: CalculatedItemOutput[]; totalDiscount: bigint } {
    const eligibleIndices = items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => !it.isOptional && it.discountEligibility === 'ELIGIBLE');

    let eligSubtotal = 0n;
    for (const { it } of eligibleIndices) {
      eligSubtotal += QuotationMath.parse(it.lineTotalSellingPrice);
    }

    const discPct = QuotationMath.parse(version.projectDiscountPercent ?? '0.00');
    const discAmt = QuotationMath.parse(version.projectDiscountAmount ?? '0.00');
    const p100 = QuotationMath.parse('100.00');
    let totalDiscount = 0n;

    if (discPct > 0n) {
      totalDiscount = QuotationMath.roundHalfEven(
        QuotationMath.div(QuotationMath.mul(eligSubtotal, discPct), p100),
        decimals,
      );
    } else if (discAmt > 0n) {
      totalDiscount = discAmt;
    }

    if (totalDiscount > eligSubtotal) {
      totalDiscount = eligSubtotal;
    }

    let allocatedSum = 0n;
    const allocatedDiscounts = new Map<number, bigint>();

    for (const { it, idx } of eligibleIndices) {
      const tsp = QuotationMath.parse(it.lineTotalSellingPrice);
      if (eligSubtotal > 0n) {
        const itemDisc = QuotationMath.roundHalfEven(
          QuotationMath.div(QuotationMath.mul(totalDiscount, tsp), eligSubtotal),
          decimals,
        );
        allocatedDiscounts.set(idx, itemDisc);
        allocatedSum += itemDisc;
      } else {
        allocatedDiscounts.set(idx, 0n);
      }
    }

    const residual = totalDiscount - allocatedSum;
    if (residual !== 0n && eligibleIndices.length > 0) {
      let maxIdx = eligibleIndices[0].idx;
      let maxTsp = QuotationMath.parse(eligibleIndices[0].it.lineTotalSellingPrice);
      for (const { it, idx } of eligibleIndices) {
        const tsp = QuotationMath.parse(it.lineTotalSellingPrice);
        if (tsp > maxTsp) {
          maxTsp = tsp;
          maxIdx = idx;
        }
      }
      allocatedDiscounts.set(maxIdx, (allocatedDiscounts.get(maxIdx) ?? 0n) + residual);
    }

    const updatedItems = items.map((item, idx) => {
      const disc = allocatedDiscounts.get(idx) ?? 0n;
      const tsp = QuotationMath.parse(item.lineTotalSellingPrice);
      const esp = tsp - disc;
      return {
        ...item,
        allocatedProjectDiscount: QuotationMath.format(disc, decimals),
        effectiveSellingPrice: QuotationMath.format(esp, decimals),
      };
    });

    return { items: updatedItems, totalDiscount };
  }
}
