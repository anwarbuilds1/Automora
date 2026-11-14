import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { TenantRequest } from '../../organization/presentation/middleware/tenant-context-middleware';

describe('Supplier Presentation Controllers: RBAC & Permission Enforcement', () => {
  let pool: Pool;
  let ctx: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createSupplierTestContext(pool, 'sup-rbac');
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

  it('SupplierController: enforces supplier:create on supplier creation', async () => {
    const unauthReq = makeRequest(['READ_ONLY_AUDITOR'], ['supplier:read']);
    const authReq = makeRequest(['ESTIMATION_ENGINEER'], ['supplier:create', 'supplier:read']);

    await expect(
      ctx.suppliers.supplierController.createSupplier(unauthReq, {
        name: 'Unauthorized Supplier',
        code: 'SUP-UNAUTH-01',
      }),
    ).rejects.toThrow(ForbiddenError);

    const res = await ctx.suppliers.supplierController.createSupplier(authReq, {
      name: 'Authorized Supplier',
      code: 'SUP-AUTH-01',
    });
    expect(res.success).toBe(true);
    expect(res.data.code).toBe('SUP-AUTH-01');
  });

  it('SupplierQuotationController: enforces supplier:quote on creation and revision', async () => {
    const sup = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      { name: 'Quote Test Supplier', code: 'SUP-QT-RBAC' },
    );

    const viewerReq = makeRequest(['SALES_ENGINEER'], ['supplier:read']);
    const quoteReq = makeRequest(['ESTIMATION_ENGINEER'], ['supplier:read', 'supplier:quote']);

    // Creation check
    await expect(
      ctx.suppliers.quotationController.createQuotation(viewerReq, {
        supplierId: sup.id,
        quotationReferenceNumber: 'QT-RBAC-01',
        validUntil: '2099-01-01',
        items: [{ partNumber: 'P1', description: 'Item 1', unitCost: '50.0000' }],
      }),
    ).rejects.toThrow(ForbiddenError);

    const created = await ctx.suppliers.quotationController.createQuotation(quoteReq, {
      supplierId: sup.id,
      quotationReferenceNumber: 'QT-RBAC-01',
      validUntil: '2099-01-01',
      items: [{ partNumber: 'P1', description: 'Item 1', unitCost: '50.0000' }],
    });
    expect(created.success).toBe(true);
    expect(created.data.quotationReferenceNumber).toBe('QT-RBAC-01');

    // Revision check
    await expect(
      ctx.suppliers.quotationController.reviseQuotation(viewerReq, created.data.id, {
        notes: 'Unauthorized revision notes',
      }),
    ).rejects.toThrow(ForbiddenError);

    const revised = await ctx.suppliers.quotationController.reviseQuotation(
      quoteReq,
      created.data.id,
      { notes: 'Authorized revision notes' },
    );
    expect(revised.success).toBe(true);
    expect(revised.data.revisionNumber).toBe(1);
  });

  it('SupplierQuotationController: enforces supplier:update on product mapping', async () => {
    const sup = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      { name: 'Mapping Supplier', code: 'SUP-MAP-RBAC' },
    );
    const prod = await ctx.catalog.productService.createProduct(ctx.organization.id, ctx.user.id, {
      sku: 'MAP-PROD-01',
      name: 'Mappable Product',
      manufacturer: 'Maker',
      partNumber: 'MP-01',
    });

    const viewerReq = makeRequest(['SALES_ENGINEER'], ['supplier:read']);
    const updaterReq = makeRequest(['SALES_MANAGER'], ['supplier:read', 'supplier:update']);

    await expect(
      ctx.suppliers.quotationController.mapProduct(viewerReq, sup.id, {
        catalogProductId: prod.id,
        standardDiscountPercent: '12.50',
      }),
    ).rejects.toThrow(ForbiddenError);

    const res = await ctx.suppliers.quotationController.mapProduct(updaterReq, sup.id, {
      catalogProductId: prod.id,
      standardDiscountPercent: '12.50',
    });
    expect(res.success).toBe(true);
    expect(res.data.standardDiscountPercent).toBe('12.50');
  });
});
