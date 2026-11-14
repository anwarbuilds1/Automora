import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCatalogTestContext, CatalogTestContext } from './catalog-test-helpers';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { TenantRequest } from '../../organization/presentation/middleware/tenant-context-middleware';

describe('Catalog Presentation Controllers: RBAC & Permission Enforcement', () => {
  let pool: Pool;
  let ctx: CatalogTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createCatalogTestContext(pool, 'cat-rbac');
  });

  afterAll(async () => {
    await pool.end();
  });

  function makeRequest(roles: string[], permissions: string[]): TenantRequest {
    return {
      headers: {},
      tenant: {
        id: ctx.organization.id,
        roles,
        permissions,
      },
      user: {
        id: ctx.user.id,
        email: ctx.user.email,
      },
    };
  }

  it('ProductController: enforces catalog:create on product creation', async () => {
    const unauthReq = makeRequest(['SALES_ENGINEER'], ['catalog:read']);
    const authReq = makeRequest(['SALES_ENGINEER'], ['catalog:read', 'catalog:create']);

    await expect(
      ctx.catalog.productController.createProduct(unauthReq, {
        sku: 'CTRL-TEST-001',
        name: 'Unauthorized Product',
        manufacturer: 'Maker',
        partNumber: 'PN-01',
      }),
    ).rejects.toThrow(ForbiddenError);

    const res = await ctx.catalog.productController.createProduct(authReq, {
      sku: 'CTRL-TEST-001',
      name: 'Authorized Product',
      manufacturer: 'Maker',
      partNumber: 'PN-01',
    });
    expect(res.success).toBe(true);
    expect(res.data.sku).toBe('CTRL-TEST-001');
  });

  it('ProductController: enforces catalog:manage_prices on price update (MED-01)', async () => {
    const authCreateReq = makeRequest(['SALES_ENGINEER'], ['catalog:create']);
    const created = await ctx.catalog.productController.createProduct(authCreateReq, {
      sku: 'CTRL-PRICE-001',
      name: 'Price Test Product',
      manufacturer: 'Maker',
      partNumber: 'PN-P01',
      standardListPrice: '100.0000',
    });

    // Has catalog:update but lacks catalog:manage_prices
    const editorWithoutPriceReq = makeRequest(
      ['ESTIMATION_ENGINEER'],
      ['catalog:read', 'catalog:update'],
    );

    await expect(
      ctx.catalog.productController.updatePrice(editorWithoutPriceReq, created.data.id, {
        newPrice: '150.0000',
        changeReason: 'Unauthorized markup adjustment',
      }),
    ).rejects.toThrow(ForbiddenError);

    // Has catalog:manage_prices
    const financeReq = makeRequest(
      ['FINANCE_CONTROLLER'],
      ['catalog:read', 'catalog:update', 'catalog:manage_prices'],
    );

    const res = await ctx.catalog.productController.updatePrice(financeReq, created.data.id, {
      newPrice: '150.0000',
      changeReason: 'Authorized annual price book update',
    });
    expect(res.success).toBe(true);
    expect(res.data.standardListPrice).toBe('150.0000');
  });

  it('ServiceController: enforces catalog:manage_prices on service rate update', async () => {
    const createReq = makeRequest(['SALES_ENGINEER'], ['catalog:create']);
    const service = await ctx.catalog.serviceController.createService(createReq, {
      serviceCode: 'SRV-RATE-001',
      name: 'Engineering Calibration Service',
      serviceType: 'ENGINEERING',
      standardHourlyRate: '85.0000',
    });

    const withoutPriceReq = makeRequest(
      ['ESTIMATION_ENGINEER'],
      ['catalog:read', 'catalog:update'],
    );
    await expect(
      ctx.catalog.serviceController.updateRate(withoutPriceReq, service.data.id, {
        newRate: '95.0000',
        changeReason: 'Unauthorized rate bump',
      }),
    ).rejects.toThrow(ForbiddenError);

    const priceManagerReq = makeRequest(['FINANCE_CONTROLLER'], ['catalog:manage_prices']);
    const updated = await ctx.catalog.serviceController.updateRate(
      priceManagerReq,
      service.data.id,
      {
        newRate: '95.0000',
        changeReason: 'Annual rate adjustment',
      },
    );
    expect(updated.success).toBe(true);
    expect(updated.data.standardHourlyRate).toBe('95.0000');
  });

  it('CategoryController: enforces catalog:create on category creation', async () => {
    const readOnlyReq = makeRequest(['READ_ONLY_AUDITOR'], ['catalog:read']);
    await expect(
      ctx.catalog.categoryController.createCategory(readOnlyReq, {
        code: 'CAT-CTRL-01',
        name: 'Unauthorized Category',
      }),
    ).rejects.toThrow(ForbiddenError);

    const adminReq = makeRequest(['ORG_ADMIN'], []);
    const res = await ctx.catalog.categoryController.createCategory(adminReq, {
      code: 'CAT-CTRL-01',
      name: 'Admin Category',
    });
    expect(res.success).toBe(true);
    expect(res.data.code).toBe('CAT-CTRL-01');
  });
});
