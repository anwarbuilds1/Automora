import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';
import { ForbiddenError } from '../../../shared/errors';

describe('Quotation RBAC & Cost/Margin Masking Defense-in-Depth', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_mask');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('5. enforces defense-in-depth cost and margin masking for users without quotation:read_cost_margin', async () => {
    const { quotation, version } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-MASK-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'MARGIN_DRIVEN',
        targetGrossMarginPercent: '30.00',
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'BUYOUT',
        itemType: 'BUYOUT',
        partNumber: 'PROPRIETARY-VALVE-01',
        description: 'Proprietary Control Valve',
        quantity: '1.000',
        unitCost: '7000.0000',
      },
    );

    // 1. Privileged request
    const privilegedReq = {
      tenant: {
        id: ctx.organization.id,
        roles: ['ESTIMATION_ENGINEER'],
        permissions: ['quotation:read_commercial', 'quotation:read_cost_margin'],
      },
      user: { id: ctx.user.id },
    } as any;

    const privResult = await ctx.quotations.versionController.getVersion(
      privilegedReq,
      quotation.id,
      version.versionNumber,
    );
    const privItem = (privResult.data as any).items[0];
    const privVersion = (privResult.data as any).version;

    expect(Number(privItem.unitCost)).toBe(7000);
    expect(Number(privItem.grossMarginPercent)).toBe(30);
    expect(Number(privVersion.totalCost)).toBe(7000);
    expect(Number(privVersion.trueGrossProfit)).toBe(3000);
    expect(privVersion.financialCalculationSnapshot.profitability).toBeDefined();

    // 2. Unprivileged request
    const salesReq = {
      tenant: {
        id: ctx.organization.id,
        roles: ['SALES_ENGINEER'],
        permissions: ['quotation:read_commercial'],
      },
      user: { id: ctx.user.id },
    } as any;

    const maskedResult = await ctx.quotations.versionController.getVersion(
      salesReq,
      quotation.id,
      version.versionNumber,
    );
    const maskedItem = (maskedResult.data as any).items[0];
    const maskedVersion = (maskedResult.data as any).version;

    // Internal costs, markups, and margins are completely redacted
    expect(maskedItem.unitCost).toBeUndefined();
    expect(maskedItem.lineTotalCost).toBeUndefined();
    expect(maskedItem.grossMarginPercent).toBeUndefined();
    expect(maskedItem.markupPercent).toBeUndefined();
    expect(maskedItem.supplierId).toBeNull();

    // Commercial selling price is intact
    expect(Number(maskedItem.unitSellingPrice)).toBe(10000);
    expect(Number(maskedItem.lineTotalSellingPrice)).toBe(10000);

    // Version level margins & costs are redacted
    expect(maskedVersion.totalCost).toBeUndefined();
    expect(maskedVersion.trueGrossProfit).toBeUndefined();
    expect(maskedVersion.trueGrossMarginPercent).toBeUndefined();
    expect(maskedVersion.trueMarkupPercent).toBeUndefined();
    expect(maskedVersion.financialCalculationSnapshot.profitability).toBeUndefined();
    expect(maskedVersion.financialCalculationSnapshot.costBreakdown).toBeUndefined();
  });

  it('6. rejects access to unauthenticated or unpermitted callers via RBAC guard', async () => {
    const unpermittedReq = {
      tenant: {
        id: ctx.organization.id,
        roles: ['READ_ONLY_AUDITOR'],
        permissions: ['quotation:read_commercial'],
      },
      user: { id: ctx.user.id },
    } as any;

    await expect(
      ctx.quotations.quotationController.createQuotation(unpermittedReq, {
        quotationNumber: 'FAIL-QUOTE',
        customerId,
        contactId,
      } as any),
    ).rejects.toThrow(ForbiddenError);
  });
});
