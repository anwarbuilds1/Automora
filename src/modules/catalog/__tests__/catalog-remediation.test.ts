import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCatalogTestContext, CatalogTestContext } from './catalog-test-helpers';
import { ConflictError } from '../../../shared/errors/conflict-error';
import { NotFoundError } from '../../../shared/errors/not-found-error';

describe('Catalog Remediation: Security & Referential Invariants', () => {
  let pool: Pool;
  let ctxA: CatalogTestContext;
  let ctxB: CatalogTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctxA = await createCatalogTestContext(pool, 'cat-rem-a');
    ctxB = await createCatalogTestContext(pool, 'cat-rem-b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('CRIT-01: rejects cross-tenant parent category reference in application and DB', async () => {
    const catA = await ctxA.catalog.categoryService.createCategory(
      ctxA.organization.id,
      ctxA.user.id,
      { code: 'CAT-A-CRIT', name: 'Category A' },
    );
    const catB = await ctxB.catalog.categoryService.createCategory(
      ctxB.organization.id,
      ctxB.user.id,
      { code: 'CAT-B-CRIT', name: 'Category B' },
    );

    // Application service check
    await expect(
      ctxB.catalog.categoryService.updateCategory(ctxB.organization.id, ctxB.user.id, catB.id, {
        parentCategoryId: catA.id,
      }),
    ).rejects.toThrow(NotFoundError);

    // Database composite foreign key check
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctxB.organization.id,
      ]);
      await expect(
        client.query('UPDATE catalog_categories SET parent_category_id = $1 WHERE id = $2', [
          catA.id,
          catB.id,
        ]),
      ).rejects.toThrow(/foreign key constraint "catalog_categories_org_parent_fkey"/);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('HIGH-02: permits re-using SKU and service code after soft deletion', async () => {
    const sku = 'SKU-REUSE-001';
    const prod1 = await ctxA.catalog.productService.createProduct(
      ctxA.organization.id,
      ctxA.user.id,
      {
        sku,
        name: 'First Generation Product',
        manufacturer: 'Vendor X',
        partNumber: 'VX-001',
      },
    );
    await ctxA.catalog.productService.archiveProduct(ctxA.organization.id, ctxA.user.id, prod1.id);

    // Second product with the same SKU succeeds after archiving
    const prod2 = await ctxA.catalog.productService.createProduct(
      ctxA.organization.id,
      ctxA.user.id,
      {
        sku,
        name: 'Second Generation Product',
        manufacturer: 'Vendor X',
        partNumber: 'VX-002',
      },
    );
    expect(prod2.id).toBeDefined();
    expect(prod2.id).not.toBe(prod1.id);

    // Active duplicate SKU still rejected
    await expect(
      ctxA.catalog.productService.createProduct(ctxA.organization.id, ctxA.user.id, {
        sku,
        name: 'Third Generation Collision',
        manufacturer: 'Vendor X',
        partNumber: 'VX-003',
      }),
    ).rejects.toThrow(ConflictError);

    // Service code re-use
    const srvCode = 'SRV-REUSE-001';
    const srv1 = await ctxA.catalog.serviceService.createService(
      ctxA.organization.id,
      ctxA.user.id,
      { serviceCode: srvCode, name: 'Installation Service', serviceType: 'INSTALLATION' },
    );
    await ctxA.catalog.serviceService.archiveService(ctxA.organization.id, ctxA.user.id, srv1.id);

    const srv2 = await ctxA.catalog.serviceService.createService(
      ctxA.organization.id,
      ctxA.user.id,
      { serviceCode: srvCode, name: 'Advanced Installation Service', serviceType: 'INSTALLATION' },
    );
    expect(srv2.id).toBeDefined();
    expect(srv2.id).not.toBe(srv1.id);
  });

  it('HIGH-03: rejects self-referential and circular category hierarchies', async () => {
    const c1 = await ctxA.catalog.categoryService.createCategory(
      ctxA.organization.id,
      ctxA.user.id,
      { code: 'TREE-C1', name: 'Category 1' },
    );
    const c2 = await ctxA.catalog.categoryService.createCategory(
      ctxA.organization.id,
      ctxA.user.id,
      { code: 'TREE-C2', name: 'Category 2', parentCategoryId: c1.id },
    );
    const c3 = await ctxA.catalog.categoryService.createCategory(
      ctxA.organization.id,
      ctxA.user.id,
      { code: 'TREE-C3', name: 'Category 3', parentCategoryId: c2.id },
    );

    // 1. Direct self-reference
    await expect(
      ctxA.catalog.categoryService.updateCategory(ctxA.organization.id, ctxA.user.id, c1.id, {
        parentCategoryId: c1.id,
      }),
    ).rejects.toThrow(ConflictError);

    // 2. Direct cycle (C1 -> C2 -> C1)
    await expect(
      ctxA.catalog.categoryService.updateCategory(ctxA.organization.id, ctxA.user.id, c1.id, {
        parentCategoryId: c2.id,
      }),
    ).rejects.toThrow(ConflictError);

    // 3. Indirect cycle (C1 -> C2 -> C3 -> C1)
    await expect(
      ctxA.catalog.categoryService.updateCategory(ctxA.organization.id, ctxA.user.id, c1.id, {
        parentCategoryId: c3.id,
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('LOW-02: synchronizes denormalized category name from categoryId', async () => {
    const cat = await ctxA.catalog.categoryService.createCategory(
      ctxA.organization.id,
      ctxA.user.id,
      { code: 'FLOW-METERS', name: 'Flow Measurement' },
    );

    const prod = await ctxA.catalog.productService.createProduct(
      ctxA.organization.id,
      ctxA.user.id,
      {
        sku: 'FM-MAG-100',
        name: 'Magnetic Flowmeter',
        categoryId: cat.id,
        manufacturer: 'Endress+Hauser',
        partNumber: 'PROMAG-W',
      },
    );

    expect(prod.categoryId).toBe(cat.id);
    expect(prod.category).toBe('Flow Measurement');
  });
});
