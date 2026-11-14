import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';
import { TenantRequest } from '../../organization';

describe('CRIT-04 & LOW-02: Comprehensive Cost & Target Margin Masking', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;
  let salesEngReq: TenantRequest;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'cost_mask');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;

    // Request from a Sales Engineer with commercial access but NO cost margin access
    salesEngReq = {
      tenant: {
        id: ctx.organization.id,
        slug: ctx.organization.slug,
        roles: ['SALES_ENGINEER'],
        permissions: [
          'quotation:create',
          'quotation:read_commercial',
          'quotation:update_draft',
          'quotation:create_revision',
        ],
      },
      user: {
        id: ctx.user.id,
        email: ctx.user.email,
      },
    } as unknown as TenantRequest;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. masks cost and target margins in createQuotation and getQuotation', async () => {
    const resCreate = await ctx.quotations.quotationController.createQuotation(salesEngReq, {
      quotationNumber: `AZ-Q-MASK-${Math.floor(Math.random() * 100000)}`,
      customerId,
      contactId,
    });
    const ver = resCreate.data.version as Record<string, unknown>;
    expect(ver.totalCost).toBeUndefined();
    expect(ver.trueGrossProfit).toBeUndefined();
    expect(ver.trueGrossMarginPercent).toBeUndefined();
    expect(ver.targetGrossMarginPercent).toBeNull();
    expect(ver.targetMarkupPercent).toBeNull();

    const resGet = await ctx.quotations.quotationController.getQuotation(
      salesEngReq,
      resCreate.data.quotation.id,
    );
    const activeVer = resGet.data.activeVersion as Record<string, unknown>;
    expect(activeVer.totalCost).toBeUndefined();
    expect(activeVer.targetGrossMarginPercent).toBeNull();
    expect(activeVer.targetMarkupPercent).toBeNull();
  });

  it('2. masks item cost, suppliers and version in addItem, updateItem and deleteItem', async () => {
    const resCreate = await ctx.quotations.quotationController.createQuotation(salesEngReq, {
      quotationNumber: `AZ-Q-ITEM-MASK-${Math.floor(Math.random() * 100000)}`,
      customerId,
      contactId,
    });
    const qId = resCreate.data.quotation.id;
    const vNum = 0;

    const resAdd = await ctx.quotations.itemController.addItem(salesEngReq, qId, vNum, {
      itemGroup: 'A',
      itemType: 'PRODUCT',
      partNumber: 'SECRET-COST-01',
      description: 'Proprietary Controller',
      quantity: '1.000',
      unitCost: '500.00',
      unitSellingPrice: '1000.00',
    });

    const item = resAdd.data.item as Record<string, unknown>;
    expect(item.unitCost).toBeUndefined();
    expect(item.markupPercent).toBeUndefined();
    expect(item.grossMarginPercent).toBeUndefined();
    expect(item.lineTotalCost).toBeUndefined();
    expect(item.supplierId).toBeNull();

    const resUpdate = await ctx.quotations.itemController.updateItem(
      salesEngReq,
      qId,
      vNum,
      item.id as string,
      {
        description: 'Updated Description',
      },
    );
    const updatedItem = resUpdate.data.item as Record<string, unknown>;
    expect(updatedItem.unitCost).toBeUndefined();

    const resDelete = await ctx.quotations.itemController.deleteItem(
      salesEngReq,
      qId,
      vNum,
      item.id as string,
    );
    const delVer = resDelete.data.version as Record<string, unknown>;
    expect(delVer.totalCost).toBeUndefined();
  });

  it('3. masks financial variance in compareRevisions and branchRevision', async () => {
    const resCreate = await ctx.quotations.quotationController.createQuotation(salesEngReq, {
      quotationNumber: `AZ-Q-DIFF-MASK-${Math.floor(Math.random() * 100000)}`,
      customerId,
      contactId,
    });
    const qId = resCreate.data.quotation.id;

    await ctx.quotations.itemController.addItem(salesEngReq, qId, 0, {
      itemGroup: 'A',
      itemType: 'PRODUCT',
      partNumber: 'REV-ITEM-01',
      description: 'Item for diff',
      quantity: '1.000',
      unitCost: '100.00',
      unitSellingPrice: '200.00',
    });

    const resBranch = await ctx.quotations.versionController.branchRevision(salesEngReq, qId, {
      changeReason: 'Scope change',
    });
    const branchedVer = resBranch.data.version as Record<string, unknown>;
    expect(branchedVer.totalCost).toBeUndefined();
    expect(branchedVer.targetGrossMarginPercent).toBeNull();

    const resDiff = await ctx.quotations.versionController.compareRevisions(salesEngReq, qId, 0, 1);
    const variance = resDiff.data.financialVariance as Record<string, unknown>;

    expect(variance.previousTotalCost).toBeNull();
    expect(variance.currentTotalCost).toBeNull();
    expect(variance.totalCostDelta).toBeNull();
    expect(variance.previousGrossMarginPercent).toBeNull();
    expect(variance.currentGrossMarginPercent).toBeNull();
    expect(variance.grossMarginPercentDelta).toBeNull();
    // Non-confidential fields remain visible
    expect(variance.previousGrandTotal).toBeDefined();
    expect(variance.currentGrandTotal).toBeDefined();
  });
});
