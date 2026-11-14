import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation Revision Branching & Deep-Cloning', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_rev_branch');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. rejects revision branching when changeReason is less than 10 characters', async () => {
    const { quotation } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-REV-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await expect(
      ctx.quotations.revisionService.branchRevision(
        ctx.organization.id,
        ctx.user.id,
        quotation.id,
        {
          changeReason: 'Short',
        },
      ),
    ).rejects.toThrow();
  });

  it('2. branches Rev 1 from Rev 0, deep-cloning line items with new UUIDs and isolated mutations', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-REV-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    const addRes = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'PLC',
        itemType: 'PRODUCT',
        partNumber: 'PLC-CPU-1516',
        description: 'Siemens CPU 1516',
        quantity: '1.000',
        unitCost: '1000.0000',
        unitSellingPrice: '1500.0000',
      },
    );

    const branched = await ctx.quotations.revisionService.branchRevision(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      { changeReason: 'Customer requested discount negotiation on PLC' },
    );

    expect(branched.version.versionNumber).toBe(1);
    expect(branched.version.previousVersionId).toBe(rev0.id);
    expect(branched.version.changeReason).toBe('Customer requested discount negotiation on PLC');
    expect(branched.items.length).toBe(1);

    const rev1Item = branched.items[0];
    expect(rev1Item.id).not.toBe(addRes.item.id);
    expect(rev1Item.partNumber).toBe('PLC-CPU-1516');

    const updatedRev1 = await ctx.quotations.itemService.updateItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      branched.version.versionNumber,
      rev1Item.id,
      { quantity: '3.000' },
    );

    expect(Number(updatedRev1.item.quantity)).toBe(3);
    expect(Number(updatedRev1.version.baseSubtotal)).toBe(4000);

    const rev0Check = await ctx.quotations.versionController.getVersion(
      {
        tenant: {
          id: ctx.organization.id,
          roles: ['ORG_ADMIN'],
          permissions: [],
        },
        user: { id: ctx.user.id },
      } as any,
      quotation.id,
      0,
    );
    expect(Number((rev0Check.data as any).items[0].quantity)).toBe(1);
    expect(Number((rev0Check.data as any).version.baseSubtotal)).toBe(1333.33);
  });
});
