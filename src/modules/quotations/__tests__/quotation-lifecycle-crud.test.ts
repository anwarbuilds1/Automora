import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation Aggregate Lifecycle & CRUD Operations', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_life_crud');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. successfully creates quotation container and Rev 0 draft', async () => {
    const { quotation, version } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        currency: 'USD',
        targetGrossMarginPercent: '30.00',
        pricingMode: 'MARGIN_DRIVEN',
        taxTreatment: 'EXCLUSIVE',
        validityDays: 45,
        paymentTerms: '30% Advance, 70% against dispatch',
      },
    );

    expect(quotation.id).toBeDefined();
    expect(quotation.status).toBe('DRAFT');
    expect(quotation.currentVersionNumber).toBe(0);
    expect(quotation.currentVersionId).toBe(version.id);

    expect(version.versionNumber).toBe(0);
    expect(version.status).toBe('DRAFT');
    expect(Number(version.baseGrandTotal)).toBe(0);
  });

  it('2. adds line items to draft revision and recalculates totals', async () => {
    const { quotation, version } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        currency: 'USD',
        targetGrossMarginPercent: '25.00',
        pricingMode: 'MARGIN_DRIVEN',
      },
    );

    const add1 = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'ENCLOSURE',
        itemType: 'PRODUCT',
        partNumber: 'ENC-01',
        description: 'Rittal Enclosure',
        quantity: '2.000',
        unitCost: '75.0000',
        taxRatePercent: '10.00',
      },
    );

    expect(Number(add1.item.unitSellingPrice)).toBe(100);
    expect(Number(add1.item.lineTotalSellingPrice)).toBe(200);
    expect(Number(add1.version.baseSubtotal)).toBe(200);
    expect(Number(add1.version.baseTaxes)).toBe(20);
    expect(Number(add1.version.baseGrandTotal)).toBe(220);
    expect(Number(add1.version.totalCost)).toBe(150);
    expect(Number(add1.version.trueGrossProfit)).toBe(50);
    expect(Number(add1.version.trueGrossMarginPercent)).toBe(25);

    const add2 = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'PLC',
        itemType: 'PRODUCT',
        partNumber: 'PLC-CPU',
        description: 'Siemens CPU',
        quantity: '1.000',
        unitCost: '300.0000',
        taxRatePercent: '10.00',
      },
    );

    expect(Number(add2.version.baseSubtotal)).toBe(600);
    expect(Number(add2.version.baseTaxes)).toBe(60);
    expect(Number(add2.version.baseGrandTotal)).toBe(660);
    expect(Number(add2.version.totalCost)).toBe(450);
    expect(Number(add2.version.trueGrossProfit)).toBe(150);
  });

  it('3. updates item quantity and discount, triggering version recalculation', async () => {
    const { quotation, version } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        currency: 'USD',
        targetGrossMarginPercent: '20.00',
        pricingMode: 'MARGIN_DRIVEN',
      },
    );

    const { item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'SENSORS',
        itemType: 'PRODUCT',
        partNumber: 'PT-100',
        description: 'RTD Sensor',
        quantity: '10.000',
        unitCost: '80.0000',
      },
    );

    const updated = await ctx.quotations.itemService.updateItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      item.id,
      {
        quantity: '5.000',
        lineDiscountPercent: '10.00',
      },
    );

    expect(Number(updated.item.quantity)).toBe(5);
    expect(Number(updated.item.lineDiscountPercent)).toBe(10);
    expect(Number(updated.item.lineTotalSellingPrice)).toBe(450);
    expect(Number(updated.version.baseSubtotal)).toBe(450);
    expect(Number(updated.version.totalCost)).toBe(400);
    expect(Number(updated.version.trueGrossProfit)).toBe(50);
  });
});
