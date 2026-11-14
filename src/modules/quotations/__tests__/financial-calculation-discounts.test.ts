import { describe, expect, it } from 'vitest';
import { FinancialCalculator } from '../domain/services/financial-calculator';

describe('Quotation Financial Calculation: Discounts, Segregation & Taxation', () => {
  it('1. performs deterministic pro-rata project discount allocation with residual handling', () => {
    // Item 1: 33.33 (ELIGIBLE), Item 2: 33.33 (ELIGIBLE), Item 3: 33.34 (ELIGIBLE) -> Total = 100.00
    // Project discount fixed amount = 1.00
    // Pro-rata: 1.00 * 33.33/100 = 0.33, 1.00 * 33.34/100 = 0.33
    // Sum = 0.99. Residual delta = +0.01. Allocated to Item 3 (highest TSP = 33.34) -> 0.34
    const res = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE', projectDiscountAmount: '1.0000' },
      [
        {
          itemGroup: 'G1',
          itemType: 'PRODUCT',
          partNumber: 'P1',
          description: 'Item 1',
          quantity: '1.000',
          unitCost: '20.00',
          unitSellingPrice: '33.33',
        },
        {
          itemGroup: 'G1',
          itemType: 'PRODUCT',
          partNumber: 'P2',
          description: 'Item 2',
          quantity: '1.000',
          unitCost: '20.00',
          unitSellingPrice: '33.33',
        },
        {
          itemGroup: 'G1',
          itemType: 'PRODUCT',
          partNumber: 'P3',
          description: 'Item 3',
          quantity: '1.000',
          unitCost: '20.00',
          unitSellingPrice: '33.34',
        },
      ],
    );

    expect(res.items[0].allocatedProjectDiscount).toBe('0.33');
    expect(res.items[1].allocatedProjectDiscount).toBe('0.33');
    expect(res.items[2].allocatedProjectDiscount).toBe('0.34');
    expect(res.allocatedProjectDiscountTotal).toBe('1.00');

    // Effective selling prices
    expect(res.items[0].effectiveSellingPrice).toBe('33.00');
    expect(res.items[1].effectiveSellingPrice).toBe('33.00');
    expect(res.items[2].effectiveSellingPrice).toBe('33.00');
  });

  it('2. bypasses project discount for EXCLUDED items', () => {
    const res = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE', projectDiscountPercent: '10.00' },
      [
        {
          itemGroup: 'HARDWARE',
          itemType: 'PRODUCT',
          partNumber: 'HW-01',
          description: 'Hardware',
          quantity: '1.000',
          unitCost: '500.00',
          unitSellingPrice: '1000.00',
          discountEligibility: 'ELIGIBLE',
        },
        {
          itemGroup: 'SOFTWARE',
          itemType: 'SERVICE',
          partNumber: 'SW-LIC',
          description: 'SCADA License',
          quantity: '1.000',
          unitCost: '500.00',
          unitSellingPrice: '1000.00',
          discountEligibility: 'EXCLUDED',
        },
      ],
    );

    // Eligible subtotal = 1000.00. 10% discount = 100.00.
    // HW-01 gets 100.00. SW-LIC gets 0.00.
    expect(res.items[0].allocatedProjectDiscount).toBe('100.00');
    expect(res.items[1].allocatedProjectDiscount).toBe('0.00');
    expect(res.items[0].effectiveSellingPrice).toBe('900.00');
    expect(res.items[1].effectiveSellingPrice).toBe('1000.00');
  });

  it('3. segregates optional items from base contract subtotals and grand totals', () => {
    const res = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'BASE',
          itemType: 'PRODUCT',
          partNumber: 'BASE-01',
          description: 'Base Item',
          quantity: '1.000',
          unitCost: '1000.00',
          unitSellingPrice: '2000.00',
          taxRatePercent: '10.00',
          isOptional: false,
        },
        {
          itemGroup: 'SPARE',
          itemType: 'PRODUCT',
          partNumber: 'OPT-01',
          description: 'Optional Spare',
          quantity: '1.000',
          unitCost: '200.00',
          unitSellingPrice: '500.00',
          taxRatePercent: '10.00',
          isOptional: true,
        },
      ],
    );

    // Base subtotal = 2000.00, Base tax = 200.00 -> Base grand total = 2200.00
    expect(res.baseSubtotal).toBe('2000.00');
    expect(res.baseTaxes).toBe('200.00');
    expect(res.baseGrandTotal).toBe('2200.00');

    // Optional subtotal = 500.00, Optional tax = 50.00 -> Optional total = 550.00
    expect(res.optionalItemsSubtotal).toBe('500.00');
    expect(res.optionalItemsTaxes).toBe('50.00');

    // Combined indicative total = 2200 + 550 = 2750.00
    expect(res.combinedIndicativeTotal).toBe('2750.00');
  });

  it('4. computes tax-exclusive and tax-inclusive lines accurately', () => {
    // Exclusive: Effective = 1000.00 @ 18% -> Tax = 180.00
    const resExcl = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'EXCLUSIVE' },
      [
        {
          itemGroup: 'MAIN',
          itemType: 'PRODUCT',
          partNumber: 'P1',
          description: 'Item',
          quantity: '1.000',
          unitCost: '500.00',
          unitSellingPrice: '1000.00',
          taxRatePercent: '18.00',
        },
      ],
    );
    expect(resExcl.items[0].lineTaxAmount).toBe('180.00');
    expect(resExcl.baseGrandTotal).toBe('1180.00');

    // Inclusive: Effective = 1180.00 @ 18% -> Net Base = 1000.00, Tax = 180.00
    const resIncl = FinancialCalculator.calculate(
      { pricingMode: 'FIXED_PRICE', taxTreatment: 'INCLUSIVE' },
      [
        {
          itemGroup: 'MAIN',
          itemType: 'PRODUCT',
          partNumber: 'P1',
          description: 'Item',
          quantity: '1.000',
          unitCost: '500.00',
          unitSellingPrice: '1180.00',
          taxRatePercent: '18.00',
        },
      ],
    );
    expect(resIncl.items[0].lineTaxAmount).toBe('180.00');
    expect(resIncl.baseGrandTotal).toBe('1180.00');
  });
});
