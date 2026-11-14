import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('CRIT-01 & LOW-01: Line Item Immutability & Fabrication Item Type', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'item_imm');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. creates quotation with FABRICATION item type successfully', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-FAB-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    const { item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'FABRICATION',
        itemType: 'FABRICATION',
        partNumber: 'PANEL-ENCL-FAB-01',
        description: 'Custom Stainless Steel SS316 Control Enclosure Fabrication',
        quantity: '1.000',
        unitCost: '1500.00',
        unitSellingPrice: '2200.00',
      },
    );

    expect(item.itemType).toBe('FABRICATION');
    expect(item.partNumber).toBe('PANEL-ENCL-FAB-01');
  });

  it('2. blocks direct SQL INSERT, UPDATE, and DELETE on locked line items', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-LOCK-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    const { item } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'GENERAL',
        itemType: 'PRODUCT',
        partNumber: 'LOCKED-PART-01',
        description: 'Immutability test item',
        quantity: '2.000',
        unitCost: '200.00',
        unitSellingPrice: '300.00',
      },
    );

    // Progress through lifecycle to SENT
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
        approvalProofDigest: 'sha256-mock-digest-line-items',
        approvalProof: { approvedBy: 'Sales Manager' },
      },
    );
    await ctx.quotations.lifecycleService.dispatchQuotation(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    // 1. Direct UPDATE on locked line item
    const client1 = await pool.connect();
    try {
      await client1.query('BEGIN');
      await client1.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client1.query(`UPDATE quotation_line_items SET unit_selling_price = 1.00 WHERE id = $1`, [
          item.id,
        ]),
      ).rejects.toThrow(/Cannot update line item belonging to locked quotation version.*SENT/);
    } finally {
      await client1.query('ROLLBACK').catch(() => {});
      client1.release();
    }

    // 2. Direct DELETE on locked line item
    const client2 = await pool.connect();
    try {
      await client2.query('BEGIN');
      await client2.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client2.query(`DELETE FROM quotation_line_items WHERE id = $1`, [item.id]),
      ).rejects.toThrow(/Cannot delete line item from locked quotation version.*SENT/);
    } finally {
      await client2.query('ROLLBACK').catch(() => {});
      client2.release();
    }

    // 3. Direct INSERT into locked version
    const client3 = await pool.connect();
    try {
      await client3.query('BEGIN');
      await client3.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client3.query(
          `INSERT INTO quotation_line_items (
            id, organization_id, quotation_version_id, part_number, description,
            quantity, unit_cost, unit_selling_price, line_total_selling_price, line_total_cost
          ) VALUES ($1, $2, $3, 'INTRUDER-PART', 'Malicious insert', 1, 10, 15, 15, 10)`,
          [randomUUID(), ctx.organization.id, rev0.id],
        ),
      ).rejects.toThrow(/Cannot insert line item into locked quotation version.*SENT/);
    } finally {
      await client3.query('ROLLBACK').catch(() => {});
      client3.release();
    }
  });

  it('3. rejects parent item from different quotation version', async () => {
    const { quotation: q1, version: revA } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-CROSS-A-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );
    const { item: parentItem } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      q1.id,
      revA.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'PARENT-VER-A',
        description: 'Parent in Version A',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '150.00',
      },
    );

    const { quotation: _q2, version: revB } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-CROSS-B-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(
          `INSERT INTO quotation_line_items (
            id, organization_id, quotation_version_id, parent_item_id, part_number, description,
            quantity, unit_cost, unit_selling_price, line_total_selling_price, line_total_cost
          ) VALUES ($1, $2, $3, $4, 'CROSS-CHILD', 'Cross parent child', 1, 10, 15, 15, 10)`,
          [randomUUID(), ctx.organization.id, revB.id, parentItem.id],
        ),
      ).rejects.toThrow(/Parent line item.*belongs to different quotation version/);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });
});
