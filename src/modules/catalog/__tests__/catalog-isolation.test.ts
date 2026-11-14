import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCatalogTestContext, CatalogTestContext } from './catalog-test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';

describe('Catalog Module: PostgreSQL Kernel RLS Tenant Isolation', () => {
  let pool: Pool;
  let tenantA: CatalogTestContext;
  let tenantB: CatalogTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    tenantA = await createCatalogTestContext(pool, 'cat_rls_a');
    tenantB = await createCatalogTestContext(pool, 'cat_rls_b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. verifies Org A catalog data is invisible to Org B via kernel RLS', async () => {
    const categoryA = await tenantA.catalog.categoryService.createCategory(
      tenantA.organization.id,
      tenantA.user.id,
      { code: 'SECRET-CAT-A', name: 'Confidential Category A' },
    );

    const productA = await tenantA.catalog.productService.createProduct(
      tenantA.organization.id,
      tenantA.user.id,
      {
        sku: 'SECRET-SKU-A',
        partNumber: 'SECRET-PN-A',
        name: 'Proprietary Sensor A',
        manufacturer: 'Vendor A',
        categoryId: categoryA.id,
        unitOfMeasure: 'PCS',
        currency: 'USD',
        standardListPrice: '5000.00',
      },
    );

    await tenantA.catalog.productService.updateProductPrice(
      tenantA.organization.id,
      tenantA.user.id,
      tenantA.membershipId,
      productA.id,
      { newPrice: '5500.00', changeReason: 'Secret revision' },
    );

    const serviceA = await tenantA.catalog.serviceService.createService(
      tenantA.organization.id,
      tenantA.user.id,
      {
        serviceCode: 'SECRET-SRV-A',
        name: 'Secret Service A',
        serviceType: 'COMMISSIONING',
        unitOfMeasure: 'HOUR',
        standardHourlyRate: '150.00',
        currency: 'USD',
      },
    );

    await tenantA.catalog.serviceService.updateServiceRate(
      tenantA.organization.id,
      tenantA.user.id,
      tenantA.membershipId,
      serviceA.id,
      { newRate: '160.00', changeReason: 'Secret rate increase' },
    );

    // Tenant B queries all 6 catalog tables inside a Tenant B transaction
    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const catRes = await client.query('SELECT * FROM catalog_categories WHERE id = $1', [
          categoryA.id,
        ]);
        expect(catRes.rows).toHaveLength(0);

        const prodRes = await client.query('SELECT * FROM catalog_products WHERE id = $1', [
          productA.id,
        ]);
        expect(prodRes.rows).toHaveLength(0);

        const priceRes = await client.query(
          'SELECT * FROM catalog_product_price_history WHERE product_id = $1',
          [productA.id],
        );
        expect(priceRes.rows).toHaveLength(0);

        const srvRes = await client.query('SELECT * FROM catalog_services WHERE id = $1', [
          serviceA.id,
        ]);
        expect(srvRes.rows).toHaveLength(0);

        const rateRes = await client.query(
          'SELECT * FROM catalog_service_rate_history WHERE service_id = $1',
          [serviceA.id],
        );
        expect(rateRes.rows).toHaveLength(0);

        const actRes = await client.query('SELECT * FROM catalog_activities WHERE entity_id = $1', [
          productA.id,
        ]);
        expect(actRes.rows).toHaveLength(0);
      },
      { pool },
    );
  });

  it('2. blocks cross-tenant UPDATE and DELETE at PostgreSQL kernel level', async () => {
    const productA = await tenantA.catalog.productService.createProduct(
      tenantA.organization.id,
      tenantA.user.id,
      {
        sku: 'TARGET-SKU-A',
        partNumber: 'TP-100',
        name: 'Target Product For Exploit',
        manufacturer: 'TargetMaker',
        unitOfMeasure: 'PCS',
        currency: 'USD',
        standardListPrice: '100.00',
      },
    );

    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const upd = await client.query(
          "UPDATE catalog_products SET name = 'Hacked' WHERE id = $1",
          [productA.id],
        );
        expect(upd.rowCount).toBe(0);

        const del = await client.query('DELETE FROM catalog_products WHERE id = $1', [productA.id]);
        expect(del.rowCount).toBe(0);
      },
      { pool },
    );

    const check = await tenantA.catalog.productService.getProduct(
      tenantA.organization.id,
      productA.id,
    );
    expect(check.name).toBe('Target Product For Exploit');
  });

  it('3. verifies missing tenant context yields 0 rows', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', '', true)");
      const res = await client.query('SELECT * FROM catalog_products');
      expect(res.rows).toHaveLength(0);
      await client.query('ROLLBACK');
    } finally {
      await client.query('RESET ALL');
      client.release();
    }
  });

  it('4. enforces FORCE ROW LEVEL SECURITY on all catalog tables', async () => {
    const tables = [
      'catalog_categories',
      'catalog_products',
      'catalog_product_price_history',
      'catalog_services',
      'catalog_service_rate_history',
      'catalog_activities',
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
