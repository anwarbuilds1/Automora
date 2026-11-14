import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('MED-01 & MED-03: Financial Calculation Rollups & Negative Margin Handling', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'fin_rollup');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. excludes optional item taxes from base taxSummary in calculation snapshot', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-TAX-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
        taxTreatment: 'EXCLUSIVE',
      },
    );

    // Base item: $1000 selling price @ 10% tax -> $100 tax
    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'BASE',
        itemType: 'PRODUCT',
        partNumber: 'BASE-ITEM-01',
        description: 'Core Controller System',
        quantity: '1.000',
        unitCost: '600.00',
        unitSellingPrice: '1000.00',
        taxCode: 'GST_10',
        taxRatePercent: '10.00',
        isOptional: false,
      },
    );

    // Optional item: $500 selling price @ 10% tax -> $50 optional tax
    const { version: updatedVer } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'OPTIONAL',
        itemType: 'SERVICE',
        partNumber: 'OPT-CALIBRATION-01',
        description: 'Optional Factory Calibration',
        quantity: '1.000',
        unitCost: '200.00',
        unitSellingPrice: '500.00',
        taxCode: 'GST_10',
        taxRatePercent: '10.00',
        isOptional: true,
      },
    );

    expect(Number(updatedVer.baseSubtotal)).toBe(1000);
    expect(Number(updatedVer.baseTaxes)).toBe(100);
    expect(Number(updatedVer.optionalItemsSubtotal)).toBe(500);
    expect(Number(updatedVer.optionalItemsTaxes)).toBe(50);

    const snapshot = updatedVer.financialCalculationSnapshot as {
      taxSummary: Array<{ taxCode: string; taxableAmount: string; taxAmount: string }>;
    };
    const gstEntry = snapshot.taxSummary.find((t) => t.taxCode === 'GST_10')!;

    // Verification: taxSummary must reflect BASE items only ($1000 taxable, $100 tax)
    expect(Number(gstEntry.taxableAmount)).toBe(1000);
    expect(Number(gstEntry.taxAmount)).toBe(100);
  });

  it('2. handles zero revenue with positive cost: preserves loss and reports null margin', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-CONCESSION-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
      },
    );

    // Concession giveaway item: Cost is $250.00, selling price is $0.00
    const { version: updatedVer, item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'CONCESSION',
        itemType: 'PRODUCT',
        partNumber: 'GIVEAWAY-SPARE',
        description: 'Complimentary spare sensor',
        quantity: '1.000',
        unitCost: '250.00',
        unitSellingPrice: '0.00',
      },
    );

    expect(Number(updatedVer.baseSubtotal)).toBe(0);
    expect(Number(updatedVer.totalCost)).toBe(250);
    expect(Number(updatedVer.trueGrossProfit)).toBe(-250);
    // Requirement B: Represent undefined margin as null, do not report -100%
    expect(updatedVer.trueGrossMarginPercent).toBeNull();
    expect(updatedVer.trueMarkupPercent).toBe('-100.00');
    expect(item.grossMarginPercent).toBeNull();
    expect(item.markupPercent).toBe('-100.00');

    const snapshot = updatedVer.financialCalculationSnapshot as {
      profitability: {
        trueGrossProfit: string;
        trueGrossMarginPercent: string | null;
        trueMarkupPercent: string | null;
      };
    };
    expect(snapshot.profitability.trueGrossProfit).toBe('-250.00');
    expect(snapshot.profitability.trueGrossMarginPercent).toBeNull();
  });

  it('3. handles zero revenue and zero cost: zero profit and null margin/markup', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-ZERO-ZERO-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
      },
    );

    const { version: updatedVer, item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'WARRANTY',
        itemType: 'SERVICE',
        partNumber: 'WARRANTY-LABOR',
        description: 'Zero cost warranty labor',
        quantity: '1.000',
        unitCost: '0.00',
        unitSellingPrice: '0.00',
      },
    );

    expect(Number(updatedVer.baseSubtotal)).toBe(0);
    expect(Number(updatedVer.totalCost)).toBe(0);
    expect(Number(updatedVer.trueGrossProfit)).toBe(0);
    expect(updatedVer.trueGrossMarginPercent).toBeNull();
    expect(updatedVer.trueMarkupPercent).toBeNull();
    expect(item.grossMarginPercent).toBeNull();
    expect(item.markupPercent).toBeNull();
  });

  it('4. verifies normal positive revenue and positive cost calculations remain unchanged', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-NORMAL-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
      },
    );

    const { version: updatedVer, item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'PRODUCTS',
        itemType: 'PRODUCT',
        partNumber: 'NORMAL-PUMP',
        description: 'Industrial dosing pump',
        quantity: '1.000',
        unitCost: '500.00',
        unitSellingPrice: '1000.00',
      },
    );

    expect(Number(updatedVer.baseSubtotal)).toBe(1000);
    expect(Number(updatedVer.totalCost)).toBe(500);
    expect(Number(updatedVer.trueGrossProfit)).toBe(500);
    expect(updatedVer.trueGrossMarginPercent).toBe('50.00');
    expect(updatedVer.trueMarkupPercent).toBe('100.00');
    expect(item.grossMarginPercent).toBe('50.00');
    expect(item.markupPercent).toBe('100.00');
  });
});
