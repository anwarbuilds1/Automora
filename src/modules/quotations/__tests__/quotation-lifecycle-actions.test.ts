import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation Aggregate Item Deletion & Cancellation Actions', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_life_act');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('4. deletes an item and recalculates remaining items', async () => {
    const { quotation, version } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        currency: 'USD',
        targetGrossMarginPercent: '50.00',
        pricingMode: 'MARGIN_DRIVEN',
      },
    );

    const it1 = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'IT-A',
        description: 'Item A',
        quantity: '1.000',
        unitCost: '50.0000',
      },
    );
    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'B',
        itemType: 'PRODUCT',
        partNumber: 'IT-B',
        description: 'Item B',
        quantity: '1.000',
        unitCost: '100.0000',
      },
    );

    const res = await ctx.quotations.itemService.deleteItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      it1.item.id,
    );
    expect(Number(res.version.baseSubtotal)).toBe(200);
    expect(Number(res.version.totalCost)).toBe(100);
  });

  it('5. cancels draft quotation', async () => {
    const { quotation } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    const cancelled = await ctx.quotations.quotationService.cancelQuotation(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      'Client dropped project tender',
    );
    expect(cancelled.status).toBe('CANCELLED');
  });
});
