import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('CRIT-02 & HIGH-01: Quotation Version Immutability Hardening', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'ver_imm_hrd');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  async function createSentVersion() {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-HRD-${Math.floor(Math.random() * 100000)}`,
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
        partNumber: 'PLC-CPU-01',
        description: 'Siemens S7-1500 CPU',
        quantity: '1.000',
        unitCost: '800.00',
        unitSellingPrice: '1200.00',
      },
    );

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
        approvalProofDigest: 'sha256-mock-digest-hrd',
        approvalProof: { tier: 'TIER_1' },
      },
    );
    return ctx.quotations.lifecycleService.dispatchQuotation(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );
  }

  it('1. rejects financial modification during simultaneous status mutation', async () => {
    const sent = await createSentVersion();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(
          `UPDATE quotation_versions
           SET status = 'WON', base_grand_total = 1.00
           WHERE id = $1`,
          [sent.id],
        ),
      ).rejects.toThrow(/Cannot modify financial, technical, or commercial attributes on locked/);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });

  it('2. rejects commercial and technical scope modification on locked version', async () => {
    const sent = await createSentVersion();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(
          `UPDATE quotation_versions
           SET payment_terms = '100% advance immediate payment',
               valid_until = '2099-12-31'
           WHERE id = $1`,
          [sent.id],
        ),
      ).rejects.toThrow(/Cannot modify financial, technical, or commercial attributes on locked/);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });

  it('3. rejects status reversal from locked state to DRAFT', async () => {
    const sent = await createSentVersion();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      await expect(
        client.query(`UPDATE quotation_versions SET status = 'DRAFT' WHERE id = $1`, [sent.id]),
      ).rejects.toThrow(/Cannot revert locked quotation version.*from status SENT to DRAFT/);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });

  it('4. rejects status mutation once version enters terminal state (WON)', async () => {
    const sent = await createSentVersion();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      // Legitimate transition to WON
      await client.query(`UPDATE quotation_versions SET status = 'WON' WHERE id = $1`, [sent.id]);

      // Attempted mutation from WON to SENT
      await expect(
        client.query(`UPDATE quotation_versions SET status = 'SENT' WHERE id = $1`, [sent.id]),
      ).rejects.toThrow(/Cannot change status of terminal quotation version.*WON/);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });
});
