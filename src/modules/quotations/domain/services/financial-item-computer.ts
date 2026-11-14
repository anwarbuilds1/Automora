import { QuotationMath } from './quotation-math';
import { PricingMode, TaxTreatment } from '../entities/quotation-version';
import { CalculatedItemOutput, CalculatorItemInput } from './financial-calculator-types';

export class FinancialItemComputer {
  static computeItemInitial(
    item: CalculatorItemInput,
    idx: number,
    pricingMode: PricingMode,
    defaultMargin: string,
    defaultMarkup: string,
    decimals: number,
  ): CalculatedItemOutput {
    const q = QuotationMath.parse(item.quantity);
    const uc = QuotationMath.parse(item.unitCost);
    const lineDiscPct = QuotationMath.parse(item.lineDiscountPercent ?? '0.00');
    const p100 = QuotationMath.parse('100.00');

    let usp = 0n;
    let gm: bigint | null = null;
    let m: bigint | null = null;

    if (pricingMode === 'MARGIN_DRIVEN') {
      const marginInput = QuotationMath.parse(item.grossMarginPercent ?? defaultMargin);
      if (marginInput >= p100) {
        throw new Error('Target gross margin percent must be less than 100%');
      }
      const marginFactor = QuotationMath.sub(p100, marginInput);
      usp = QuotationMath.div(QuotationMath.mul(uc, p100), marginFactor);
      gm = marginInput;
      m = QuotationMath.div(QuotationMath.mul(marginInput, p100), marginFactor);
    } else if (pricingMode === 'MARKUP_DRIVEN') {
      const markupInput = QuotationMath.parse(item.markupPercent ?? defaultMarkup);
      usp = QuotationMath.div(QuotationMath.mul(uc, QuotationMath.add(p100, markupInput)), p100);
      m = markupInput;
      gm = QuotationMath.div(
        QuotationMath.mul(markupInput, p100),
        QuotationMath.add(p100, markupInput),
      );
    } else {
      usp = QuotationMath.parse(item.unitSellingPrice ?? '0.00');
      if (usp > 0n) {
        gm = QuotationMath.div(QuotationMath.mul(QuotationMath.sub(usp, uc), p100), usp);
      }
      if (uc > 0n) {
        m = QuotationMath.div(QuotationMath.mul(QuotationMath.sub(usp, uc), p100), uc);
      }
    }

    const dusp = QuotationMath.div(
      QuotationMath.mul(usp, QuotationMath.sub(p100, lineDiscPct)),
      p100,
    );
    const tsp = QuotationMath.mul(q, dusp);
    const tc = QuotationMath.mul(q, uc);

    return {
      id: item.id,
      sortOrder: item.sortOrder ?? idx,
      itemGroup: item.itemGroup,
      itemType: item.itemType,
      parentItemId: item.parentItemId ?? null,
      assemblyPricingMode: item.assemblyPricingMode ?? 'NONE',
      partNumber: item.partNumber,
      description: item.description,
      technicalTag: item.technicalTag ?? null,
      quantity: QuotationMath.format(q, 3),
      unitOfMeasure: item.unitOfMeasure ?? 'EA',
      unitCost: QuotationMath.format(uc, 4),
      unitSellingPrice: QuotationMath.format(usp, 4),
      markupPercent: m !== null ? QuotationMath.format(m, 2) : null,
      grossMarginPercent: gm !== null ? QuotationMath.format(gm, 2) : null,
      lineDiscountPercent: QuotationMath.format(lineDiscPct, 2),
      discountEligibility: item.discountEligibility ?? 'ELIGIBLE',
      allocatedProjectDiscount: '0.00',
      effectiveSellingPrice: QuotationMath.format(tsp, decimals),
      taxCode: item.taxCode ?? 'STANDARD',
      taxRatePercent: QuotationMath.format(QuotationMath.parse(item.taxRatePercent ?? '0.00'), 2),
      lineTaxAmount: '0.00',
      isTaxExempt: item.isTaxExempt ?? false,
      taxExemptionReason: item.taxExemptionReason ?? null,
      lineTotalSellingPrice: QuotationMath.format(tsp, decimals),
      lineTotalCost: QuotationMath.format(tc, decimals),
      isOptional: item.isOptional ?? false,
      isClientSelected: item.isClientSelected ?? false,
      catalogProductId: item.catalogProductId ?? null,
      catalogServiceId: item.catalogServiceId ?? null,
      supplierId: item.supplierId ?? null,
      supplierQuotationItemId: item.supplierQuotationItemId ?? null,
    };
  }

  static computeItemTax(
    item: CalculatedItemOutput,
    taxTreatment: TaxTreatment,
    decimals: number,
  ): CalculatedItemOutput {
    if (item.isTaxExempt) {
      return { ...item, lineTaxAmount: QuotationMath.format(0n, decimals) };
    }

    const esp = QuotationMath.parse(item.effectiveSellingPrice);
    const taxRate = QuotationMath.parse(item.taxRatePercent);
    const p100 = QuotationMath.parse('100.00');

    let taxAmount = 0n;
    if (taxTreatment === 'EXCLUSIVE') {
      taxAmount = QuotationMath.roundHalfEven(
        QuotationMath.div(QuotationMath.mul(esp, taxRate), p100),
        decimals,
      );
    } else {
      const netBase = QuotationMath.div(
        QuotationMath.mul(esp, p100),
        QuotationMath.add(p100, taxRate),
      );
      taxAmount = QuotationMath.sub(esp, QuotationMath.roundHalfEven(netBase, decimals));
    }

    return {
      ...item,
      lineTaxAmount: QuotationMath.format(taxAmount, decimals),
    };
  }
}
