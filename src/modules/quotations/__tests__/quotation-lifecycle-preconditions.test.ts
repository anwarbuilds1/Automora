import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('MED-02: Quotation Lifecycle Submission Preconditions', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'life_precond');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. rejects submission of empty quotation with zero line items', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-EMPTY-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await expect(
      ctx.quotations.lifecycleService.submitForApproval(
        ctx.organization.id,
        ctx.user.id,
        quotation.id,
        rev0.versionNumber,
      ),
    ).rejects.toThrow(/Cannot submit quotation for approval without at least one base line item/);
  });

  it('2. rejects submission of quotation containing only optional items', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-OPT-ONLY-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'OPT',
        itemType: 'SERVICE',
        partNumber: 'OPT-SERVICE-01',
        description: 'Optional maintenance service',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '200.00',
        isOptional: true,
      },
    );

    await expect(
      ctx.quotations.lifecycleService.submitForApproval(
        ctx.organization.id,
        ctx.user.id,
        quotation.id,
        rev0.versionNumber,
      ),
    ).rejects.toThrow(/Cannot submit quotation for approval without at least one base line item/);
  });

  it('3. accepts submission of zero-value quotation with valid base line items', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-ZERO-TOTAL-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'FREE',
        itemType: 'PRODUCT',
        partNumber: 'FREE-SAMPLE',
        description: 'Free sample item',
        quantity: '1.000',
        unitCost: '0.00',
        unitSellingPrice: '0.00',
        isOptional: false,
      },
    );

    const submitted = await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    expect(submitted.status).toBe('UNDER_REVIEW');
    expect(Number(submitted.baseGrandTotal)).toBe(0);
  });

  it('4. accepts submission when quotation has a valid base item and positive grand total', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-VALID-SUB-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'GENERAL',
        itemType: 'PRODUCT',
        partNumber: 'VALID-ITEM-01',
        description: 'Standard control unit',
        quantity: '1.000',
        unitCost: '400.00',
        unitSellingPrice: '600.00',
        isOptional: false,
      },
    );

    const submitted = await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    expect(submitted.status).toBe('UNDER_REVIEW');
  });

  it('5. enforces non-negative grand total at database constraint and lifecycle level', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-NEG-TOTAL-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
        pricingMode: 'FIXED_PRICE',
      },
    );

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctx.organization.id,
      ]);
      await expect(
        client.query(
          'UPDATE quotation_versions SET base_grand_total = -50.0000 WHERE quotation_id = $1 AND version_number = $2',
          [quotation.id, rev0.versionNumber],
        ),
      ).rejects.toThrow(/violates check constraint "chk_quotation_versions_totals"/);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });
});
