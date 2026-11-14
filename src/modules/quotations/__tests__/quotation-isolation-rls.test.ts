import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation RLS Multi-Tenancy Isolation', () => {
  let pool: Pool;
  let ctxA: QuotationTestContext;
  let ctxB: QuotationTestContext;
  let custAId: string;
  let contactAId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctxA = await createQuotationTestContext(pool, 'iso_a');
    ctxB = await createQuotationTestContext(pool, 'iso_b');

    const seededA = await seedCustomerAndContact(ctxA);
    custAId = seededA.customer.id;
    contactAId = seededA.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. verifies Tenant B cannot read Tenant A quotations or line items', async () => {
    const { quotation, version } = await ctxA.quotations.quotationService.createQuotation(
      ctxA.organization.id,
      ctxA.user.id,
      {
        quotationNumber: `Q-ISO-${Math.floor(Math.random() * 100000)}`,
        customerId: custAId,
        contactId: contactAId,
      },
    );

    await ctxA.quotations.itemService.addItem(
      ctxA.organization.id,
      ctxA.user.id,
      quotation.id,
      version.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'SECRET-ITEM',
        description: 'Secret',
        quantity: '1.000',
        unitCost: '100.00',
      },
    );

    const listB = await ctxB.quotations.quotationService.listQuotations(ctxB.organization.id);
    const foundQuote = listB.find((q) => q.id === quotation.id);
    expect(foundQuote).toBeUndefined();

    const clientB = await pool.connect();
    try {
      await clientB.query('BEGIN');
      await clientB.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctxB.organization.id,
      ]);
      const res = await clientB.query(`SELECT * FROM quotations WHERE id = $1`, [quotation.id]);
      expect(res.rowCount).toBe(0);

      const resVer = await clientB.query(
        `SELECT * FROM quotation_versions WHERE quotation_id = $1`,
        [quotation.id],
      );
      expect(resVer.rowCount).toBe(0);

      const resItems = await clientB.query(
        `SELECT * FROM quotation_line_items WHERE quotation_version_id = $1`,
        [version.id],
      );
      expect(resItems.rowCount).toBe(0);
      await clientB.query('ROLLBACK');
    } finally {
      clientB.release();
    }
  });

  it('2. prevents Tenant B from mutating Tenant A quotations', async () => {
    const { quotation } = await ctxA.quotations.quotationService.createQuotation(
      ctxA.organization.id,
      ctxA.user.id,
      {
        quotationNumber: `Q-ISO-${Math.floor(Math.random() * 100000)}`,
        customerId: custAId,
        contactId: contactAId,
      },
    );

    const clientB = await pool.connect();
    try {
      await clientB.query('BEGIN');
      await clientB.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctxB.organization.id,
      ]);
      const updateRes = await clientB.query(
        `UPDATE quotations SET status = 'CANCELLED' WHERE id = $1`,
        [quotation.id],
      );
      expect(updateRes.rowCount).toBe(0);

      const deleteRes = await clientB.query(`DELETE FROM quotations WHERE id = $1`, [quotation.id]);
      expect(deleteRes.rowCount).toBe(0);
      await clientB.query('ROLLBACK');
    } finally {
      clientB.release();
    }
  });

  it('3. rejects cross-tenant foreign key references (Composite FK Integrity)', async () => {
    await expect(
      ctxB.quotations.quotationService.createQuotation(ctxB.organization.id, ctxB.user.id, {
        quotationNumber: `Q-CROSS-${Math.floor(Math.random() * 100000)}`,
        customerId: custAId,
        contactId: contactAId,
      }),
    ).rejects.toThrow();
  });

  it('4. fails closed when tenant context is missing', async () => {
    const client = await pool.connect();
    try {
      const quotes = await client.query(`SELECT * FROM quotations`);
      expect(quotes.rowCount).toBe(0);

      const versions = await client.query(`SELECT * FROM quotation_versions`);
      expect(versions.rowCount).toBe(0);

      const items = await client.query(`SELECT * FROM quotation_line_items`);
      expect(items.rowCount).toBe(0);
    } finally {
      client.release();
    }
  });
});
