import { describe, expect, it } from 'vitest';
import { FinancialCalculator } from '../domain/services/financial-calculator';
import { QuotationMath } from '../domain/services/quotation-math';

describe('Quotation Financial Calculation: Pricing Derivation & Line Discounts', () => {
  it("1. verifies Banker's Rounding (ROUND_HALF_EVEN) with exact tie-breaking", () => {
    const p2_5 = QuotationMath.parse('2.5');
    const p3_5 = QuotationMath.parse('3.5');
    expect(QuotationMath.format(p2_5, 0)).toBe('2');
    expect(QuotationMath.format(p3_5, 0)).toBe('4');

    const p1_545 = QuotationMath.parse('1.545');
    const p1_555 = QuotationMath.parse('1.555');
    expect(QuotationMath.format(p1_545, 2)).toBe('1.54');
    expect(QuotationMath.format(p1_555, 2)).toBe('1.56');
  });

  it('2. derives prices correctly across MARGIN_DRIVEN, MARKUP_DRIVEN, and FIXED_PRICE modes', () => {
    // Margin-Driven: Cost = 2975.00, Margin = 30.00% -> Selling = 4250.00, Markup = 42.86%
    const resMargin = FinancialCalculator.calculate(
      {
        pricingMode: 'MARGIN_DRIVEN',
        taxTreatment: 'EXCLUSIVE',
        targetGrossMarginPercent: '30.00',
      },
      [
        {
          itemGroup: 'PLC',
          itemType: 'PRODUCT',
          partNumber: 'CPU-01',
          description: 'PLC CPU',
          quantity: '1.000',
          unitCost: '2975.0000',
        },
      ],
    );
    expect(resMargin.items[0].unitSellingPrice).toBe('4250.0000');
    expect(resMargin.items[0].grossMarginPercent).toBe('30.00');
    expect(resMargin.items[0].markupPercent).toBe('42.86');

    // Markup-Driven: Cost = 100.00, Markup = 25.00% -> Selling = 125.00, Margin = 20.00%
    const resMarkup = FinancialCalculator.calculate(
      { pricingMode: 'MARKUP_DRIVEN', taxTreatment: 'EXCLUSIVE', targetMarkupPercent: '25.00' },
      [
        {
          itemGroup: 'PARTS',
          itemType: 'PRODUCT',
          partNumber: 'PART-01',
          description: 'Part',
          quantity: '1.000',
          unitCost: '100.0000',
        },
      ],
    );
    expect(resMarkup.items[0].unitSellingPrice).toBe('125.0000');
    expect(resMarkup.items[0].grossMarginPercent).toBe('20.00');
    expect(resMarkup.items[0].markupPercent).toBe('25.00');

    // Fixed-Price: Cost = 100.00, Fixed Selling = 125.00 -> Margin = 20.00%, Markup = 25.00%
    const resFixed = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'PARTS',
          itemType: 'PRODUCT',
          partNumber: 'PART-01',
          description: 'Part',
          quantity: '1.000',
          unitCost: '100.0000',
          unitSellingPrice: '125.0000',
        },
      ],
    );
    expect(resFixed.items[0].grossMarginPercent).toBe('20.00');
    expect(resFixed.items[0].markupPercent).toBe('25.00');
  });

  it('3. calculates line discount and total selling price', () => {
    // Unit selling = 4250.00, Line discount = 10.00%, Quantity = 2.000
    // Discounted unit selling = 3825.00 -> Line total selling = 7650.00
    const res = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'PLC',
          itemType: 'PRODUCT',
          partNumber: 'CPU-01',
          description: 'PLC CPU',
          quantity: '2.000',
          unitCost: '2975.0000',
          unitSellingPrice: '4250.0000',
          lineDiscountPercent: '10.00',
        },
      ],
    );
    expect(res.items[0].lineTotalSellingPrice).toBe('7650.00');
    expect(res.baseSubtotal).toBe('7650.00');
    expect(res.totalCost).toBe('5950.00');
  });

  it('4. calculates zero-revenue and zero-cost margins according to conventional standards', () => {
    // Zero revenue with positive cost: Cost = 250.00, Selling = 0.00
    const resZeroRev = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'WARRANTY',
          itemType: 'PRODUCT',
          partNumber: 'WARRANTY-PART',
          description: 'Warranty replacement component',
          quantity: '1.000',
          unitCost: '250.0000',
          unitSellingPrice: '0.0000',
        },
      ],
    );
    expect(resZeroRev.baseSubtotal).toBe('0.00');
    expect(resZeroRev.totalCost).toBe('250.00');
    expect(resZeroRev.trueGrossProfit).toBe('-250.00');
    expect(resZeroRev.trueGrossMarginPercent).toBeNull();
    expect(resZeroRev.trueMarkupPercent).toBe('-100.00');
    expect(resZeroRev.items[0].grossMarginPercent).toBeNull();
    expect(resZeroRev.items[0].markupPercent).toBe('-100.00');

    // Zero revenue with zero cost: Cost = 0.00, Selling = 0.00
    const resZeroCostZeroRev = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'WARRANTY',
          itemType: 'SERVICE',
          partNumber: 'WARRANTY-LABOR',
          description: 'Complimentary service inspection',
          quantity: '1.000',
          unitCost: '0.0000',
          unitSellingPrice: '0.0000',
        },
      ],
    );
    expect(resZeroCostZeroRev.baseSubtotal).toBe('0.00');
    expect(resZeroCostZeroRev.totalCost).toBe('0.00');
    expect(resZeroCostZeroRev.trueGrossProfit).toBe('0.00');
    expect(resZeroCostZeroRev.trueGrossMarginPercent).toBeNull();
    expect(resZeroCostZeroRev.trueMarkupPercent).toBeNull();
    expect(resZeroCostZeroRev.items[0].grossMarginPercent).toBeNull();
    expect(resZeroCostZeroRev.items[0].markupPercent).toBeNull();
  });
});
