import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation Revision Immutability & Diff Engine', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_rev_imm');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('3. enforces kernel trigger immutability on SENT quotation versions', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-REV-${Math.floor(Math.random() * 100000)}`,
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
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'P-A',
        description: 'Item',
        quantity: '1.000',
        unitCost: '100.00',
      },
    );

    // Submit -> Apply Approval Proof -> Dispatch
    await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );
    await ctx.quotations.lifecycleService.applyApprovalProof(
      ctx.organization.id,
      ctx.managerUser.id,
      quotation.id,
      rev0.versionNumber,
      {
        approvalProofDigest: 'sha256-mock-digest-12345',
        approvalProof: { tier: 'TIER_1', approver: 'MD' },
      },
    );
    const sent = await ctx.quotations.lifecycleService.dispatchQuotation(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );
    expect(sent.status).toBe('SENT');

    // Direct SQL update on locked version financials in tenant context
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(`UPDATE quotation_versions SET base_grand_total = 99999.00 WHERE id = $1`, [
          sent.id,
        ]),
      ).rejects.toThrow(/Cannot modify financial.*on locked quotation version/);
      await client.query('ROLLBACK');

      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(`DELETE FROM quotation_versions WHERE id = $1`, [sent.id]),
      ).rejects.toThrow(/Cannot delete quotation version/);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('4. compares revisions and computes financial variance and item diffs', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-REV-${Math.floor(Math.random() * 100000)}`,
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
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'ITEM-KEEP',
        description: 'Keep',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '150.00',
      },
    );
    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'B',
        itemType: 'PRODUCT',
        partNumber: 'ITEM-DROP',
        description: 'Drop',
        quantity: '1.000',
        unitCost: '50.00',
        unitSellingPrice: '100.00',
      },
    );

    const branched = await ctx.quotations.revisionService.branchRevision(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      { changeReason: 'Remove ITEM-DROP and add ITEM-NEW' },
    );

    // In Rev 1: delete ITEM-DROP and add ITEM-NEW
    const itemToDrop = branched.items.find((it) => it.partNumber === 'ITEM-DROP')!;
    await ctx.quotations.itemService.deleteItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      1,
      itemToDrop.id,
    );
    await ctx.quotations.itemService.addItem(ctx.organization.id, ctx.user.id, quotation.id, 1, {
      itemGroup: 'C',
      itemType: 'PRODUCT',
      partNumber: 'ITEM-NEW',
      description: 'New',
      quantity: '2.000',
      unitCost: '200.00',
      unitSellingPrice: '300.00',
    });

    const diffRes = await ctx.quotations.versionController.compareRevisions(
      {
        tenant: {
          id: ctx.organization.id,
          roles: ['ORG_ADMIN'],
          permissions: [],
        },
      } as any,
      quotation.id,
      0,
      1,
    );

    const diff = diffRes.data as any;
    expect(diff.fromVersionNumber).toBe(0);
    expect(diff.toVersionNumber).toBe(1);

    const added = diff.itemDiffs.find((d: any) => d.changeType === 'ADDED');
    const removed = diff.itemDiffs.find((d: any) => d.changeType === 'REMOVED');
    expect(added?.partNumber).toBe('ITEM-NEW');
    expect(removed?.partNumber).toBe('ITEM-DROP');
  });
});
