import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';

describe('Suppliers Module: Historical Pricing & Buy-Out Immutability', () => {
  let pool: Pool;
  let ctx: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createSupplierTestContext(pool, 'sup_immut');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. retains snapshotted item prices and part numbers when catalog product changes', async () => {
    // 1. Create a catalog product
    const product = await ctx.catalog.productService.createProduct(
      ctx.organization.id,
      ctx.user.id,
      {
        sku: 'FLOW-VORTEX-8800',
        partNumber: '8800DF020',
        name: 'Vortex Flowmeter 2 inch Flanged',
        manufacturer: 'Emerson',
        unitOfMeasure: 'PCS',
        currency: 'USD',
        standardListPrice: '3200.00',
      },
    );

    // 2. Create supplier
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Emerson Process Management',
        code: 'EMERSON',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    // 3. Create supplier quotation referencing the product
    const { quotation, items } = await ctx.suppliers.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        supplierId: supplier.id,
        quotationReferenceNumber: 'EMR-QUOTE-2026-X1',
        validUntil: '2028-12-31',
        currency: 'USD',
        items: [
          {
            catalogProductId: product.id,
            partNumber: '8800DF020-SPECIAL',
            description: 'Vortex Meter with Hastelloy sensor',
            quantity: '3.000',
            unitCost: '2500.00',
            discountPercent: '12.00', // net: 2200.00
            leadTimeDays: 35,
          },
        ],
      },
    );

    expect(parseFloat(items[0].netUnitCost)).toBe(2200.0);
    expect(items[0].partNumber).toBe('8800DF020-SPECIAL');

    // 4. Update the catalog product's list price and description
    await ctx.catalog.productService.updateProductPrice(
      ctx.organization.id,
      ctx.user.id,
      ctx.membershipId,
      product.id,
      {
        newPrice: '3800.00',
        changeReason: '2026 Global Price Hike',
      },
    );

    await ctx.catalog.productService.updateProduct(ctx.organization.id, ctx.user.id, product.id, {
      technicalDescription: 'New product description after catalogue refresh',
    });

    // 5. Verify the supplier quotation line is completely unaltered
    const verified = await ctx.suppliers.quotationService.getQuotation(
      ctx.organization.id,
      quotation.id,
    );

    expect(verified.items).toHaveLength(1);
    const snapshottedItem = verified.items[0];
    expect(parseFloat(snapshottedItem.netUnitCost)).toBe(2200.0);
    expect(parseFloat(snapshottedItem.unitCost)).toBe(2500.0);
    expect(parseFloat(snapshottedItem.discountPercent)).toBe(12.0);
    expect(snapshottedItem.partNumber).toBe('8800DF020-SPECIAL');
    expect(snapshottedItem.description).toBe('Vortex Meter with Hastelloy sensor');
    expect(snapshottedItem.leadTimeDays).toBe(35);
  });

  it('2. preserves historical revision terms when master supplier payment terms change', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Danfoss Drives',
        code: 'DANFOSS',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const { quotation } = await ctx.suppliers.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        supplierId: supplier.id,
        quotationReferenceNumber: 'DANFOSS-QT-009',
        validUntil: '2028-12-31',
        currency: 'USD',
        paymentTerms: 'NET_30',
        items: [
          {
            partNumber: 'VLT-FC302',
            description: 'AutomationDrive FC 302 15kW',
            quantity: '1.000',
            unitCost: '1800.00',
            discountPercent: '0.00',
          },
        ],
      },
    );

    // Update supplier master payment terms to NET_60
    await ctx.suppliers.supplierService.updateSupplier(
      ctx.organization.id,
      ctx.user.id,
      supplier.id,
      {
        paymentTerms: 'NET_60',
      },
    );

    // Historical quotation retains NET_30
    const quoteAfterMasterUpdate = await ctx.suppliers.quotationService.getQuotation(
      ctx.organization.id,
      quotation.id,
    );
    expect(quoteAfterMasterUpdate.quotation.paymentTerms).toBe('NET_30');
  });
});
