import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';

describe('Suppliers Module: PostgreSQL Kernel RLS Tenant Isolation', () => {
  let pool: Pool;
  let tenantA: SupplierTestContext;
  let tenantB: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    tenantA = await createSupplierTestContext(pool, 'sup_rls_a');
    tenantB = await createSupplierTestContext(pool, 'sup_rls_b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. verifies Org A supplier data is invisible to Org B via kernel RLS', async () => {
    const supplierA = await tenantA.suppliers.supplierService.createSupplier(
      tenantA.organization.id,
      tenantA.user.id,
      {
        name: 'Confidential Supplier A',
        code: 'SECRET-SUP-A',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_60',
        status: 'ACTIVE',
      },
    );

    const contactA = await tenantA.suppliers.contactService.addContact(
      tenantA.organization.id,
      tenantA.user.id,
      supplierA.id,
      { name: 'Confidential Contact A', email: 'secret@supplier-a.com', isPrimary: true },
    );

    const productA = await tenantA.catalog.productService.createProduct(
      tenantA.organization.id,
      tenantA.user.id,
      {
        sku: 'SKU-A-FOR-SUP',
        partNumber: 'PN-SUP-A',
        name: 'Product A',
        manufacturer: 'Vendor A',
        unitOfMeasure: 'PCS',
        currency: 'USD',
        standardListPrice: '100.00',
      },
    );

    const mappingA = await tenantA.suppliers.quotationService.mapProduct(
      tenantA.organization.id,
      tenantA.user.id,
      supplierA.id,
      { catalogProductId: productA.id, standardDiscountPercent: '20.00' },
    );

    const quoteA = await tenantA.suppliers.quotationService.createQuotation(
      tenantA.organization.id,
      tenantA.user.id,
      {
        supplierId: supplierA.id,
        quotationReferenceNumber: 'QT-SECRET-A',
        validUntil: '2030-01-01',
        currency: 'USD',
        items: [
          {
            partNumber: 'SECRET-ITEM-A',
            description: 'Item A',
            quantity: '1.000',
            unitCost: '100.00',
            discountPercent: '10.00',
          },
        ],
      },
    );

    // Tenant B queries all 6 supplier tables
    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const supRes = await client.query('SELECT * FROM suppliers WHERE id = $1', [supplierA.id]);
        expect(supRes.rows).toHaveLength(0);

        const conRes = await client.query('SELECT * FROM supplier_contacts WHERE id = $1', [
          contactA.id,
        ]);
        expect(conRes.rows).toHaveLength(0);

        const mapRes = await client.query('SELECT * FROM supplier_product_mappings WHERE id = $1', [
          mappingA.id,
        ]);
        expect(mapRes.rows).toHaveLength(0);

        const qteRes = await client.query('SELECT * FROM supplier_quotations WHERE id = $1', [
          quoteA.quotation.id,
        ]);
        expect(qteRes.rows).toHaveLength(0);

        const itmRes = await client.query('SELECT * FROM supplier_quotation_items WHERE id = $1', [
          quoteA.items[0].id,
        ]);
        expect(itmRes.rows).toHaveLength(0);

        const actRes = await client.query(
          'SELECT * FROM supplier_activities WHERE entity_id = $1',
          [supplierA.id],
        );
        expect(actRes.rows).toHaveLength(0);
      },
      { pool },
    );
  });

  it('2. blocks cross-tenant UPDATE and DELETE at PostgreSQL kernel level', async () => {
    const supplierA = await tenantA.suppliers.supplierService.createSupplier(
      tenantA.organization.id,
      tenantA.user.id,
      {
        name: 'Target Supplier For Exploit',
        code: 'TARGET-SUP',
        supplierType: 'AUTHORIZED_DISTRIBUTOR',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const upd = await client.query("UPDATE suppliers SET name = 'Hacked' WHERE id = $1", [
          supplierA.id,
        ]);
        expect(upd.rowCount).toBe(0);

        const del = await client.query('DELETE FROM suppliers WHERE id = $1', [supplierA.id]);
        expect(del.rowCount).toBe(0);
      },
      { pool },
    );

    const pristine = await tenantA.suppliers.supplierService.getSupplier(
      tenantA.organization.id,
      supplierA.id,
    );
    expect(pristine.name).toBe('Target Supplier For Exploit');
  });

  it('3. verifies missing tenant context yields 0 rows', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', '', true)");
      const res = await client.query('SELECT * FROM suppliers');
      expect(res.rows).toHaveLength(0);
      await client.query('ROLLBACK');
    } finally {
      await client.query('RESET ALL');
      client.release();
    }
  });

  it('4. enforces FORCE ROW LEVEL SECURITY on all supplier tables', async () => {
    const tables = [
      'suppliers',
      'supplier_contacts',
      'supplier_product_mappings',
      'supplier_quotations',
      'supplier_quotation_items',
      'supplier_activities',
    ];

    const client = await pool.connect();
    try {
      const res = await client.query<{ relname: string; relforcerowsecurity: boolean }>(
        `
        SELECT relname, relforcerowsecurity 
        FROM pg_class 
        WHERE relname = ANY($1::text[])
      `,
        [tables],
      );

      expect(res.rows).toHaveLength(6);
      for (const row of res.rows) {
        expect(row.relforcerowsecurity).toBe(true);
      }
    } finally {
      client.release();
    }
  });
});
