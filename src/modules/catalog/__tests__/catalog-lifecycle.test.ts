import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCatalogTestContext, CatalogTestContext } from './catalog-test-helpers';
import { ConflictError } from '../../../shared/errors/conflict-error';

describe('Catalog Module: Lifecycle & Pricing History', () => {
  let pool: Pool;
  let ctx: CatalogTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createCatalogTestContext(pool, 'cat_life');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. manages category hierarchy and enforces unique category codes', async () => {
    const parent = await ctx.catalog.categoryService.createCategory(
      ctx.organization.id,
      ctx.user.id,
      {
        code: 'INSTRUMENTS',
        name: 'Field Instrumentation',
        description: 'Sensors, transmitters, and gauges',
      },
    );
    expect(parent.id).toBeDefined();
    expect(parent.code).toBe('INSTRUMENTS');

    const child = await ctx.catalog.categoryService.createCategory(
      ctx.organization.id,
      ctx.user.id,
      {
        code: 'PRESSURE',
        name: 'Pressure Transmitters',
        parentCategoryId: parent.id,
      },
    );
    expect(child.parentCategoryId).toBe(parent.id);

    // Reject duplicate code
    await expect(
      ctx.catalog.categoryService.createCategory(ctx.organization.id, ctx.user.id, {
        code: 'INSTRUMENTS',
        name: 'Duplicate Category',
      }),
    ).rejects.toThrow(ConflictError);

    const categories = await ctx.catalog.categoryService.listCategories(ctx.organization.id);
    expect(categories.items.length).toBeGreaterThanOrEqual(2);
  });

  it('2. creates, updates, and fetches catalog products', async () => {
    const product = await ctx.catalog.productService.createProduct(
      ctx.organization.id,
      ctx.user.id,
      {
        sku: 'PT-3051S',
        partNumber: '3051S-CD2A2A',
        name: 'Differential Pressure Transmitter',
        manufacturer: 'Rosemount',
        unitOfMeasure: 'PCS',
        standardListPrice: '1250.00',
        currency: 'USD',
      },
    );

    expect(product.id).toBeDefined();
    expect(parseFloat(product.standardListPrice)).toBe(1250.0);
    expect(product.isActive).toBe(true);

    // Reject duplicate SKU
    await expect(
      ctx.catalog.productService.createProduct(ctx.organization.id, ctx.user.id, {
        sku: 'PT-3051S',
        partNumber: 'DIFFERENT-PN',
        name: 'Another Transmitter',
        manufacturer: 'Rosemount',
        standardListPrice: '1000.00',
      }),
    ).rejects.toThrow(ConflictError);

    // Update product details
    const updated = await ctx.catalog.productService.updateProduct(
      ctx.organization.id,
      ctx.user.id,
      product.id,
      {
        technicalDescription: 'Updated description for Rosemount transmitter',
      },
    );
    expect(updated.technicalDescription).toBe('Updated description for Rosemount transmitter');
  });

  it('3. updates product price and immutably logs price history', async () => {
    const product = await ctx.catalog.productService.createProduct(
      ctx.organization.id,
      ctx.user.id,
      {
        sku: 'FLOW-MAG-8705',
        partNumber: '8705-PHA020',
        name: 'Magnetic Flowmeter Sensor',
        manufacturer: 'Rosemount',
        unitOfMeasure: 'PCS',
        standardListPrice: '2000.00',
        currency: 'USD',
      },
    );

    // Update product price
    const updated = await ctx.catalog.productService.updateProductPrice(
      ctx.organization.id,
      ctx.user.id,
      ctx.membershipId,
      product.id,
      {
        newPrice: '2200.00',
        changeReason: 'Annual vendor price adjustment',
      },
    );

    expect(parseFloat(updated.standardListPrice)).toBe(2200.0);

    const history = await ctx.catalog.productService.getProductPriceHistory(
      ctx.organization.id,
      product.id,
    );
    expect(history.length).toBeGreaterThanOrEqual(1);
    expect(parseFloat(history[0].previousPrice)).toBe(2000.0);
    expect(parseFloat(history[0].newPrice)).toBe(2200.0);
    expect(history[0].changeReason).toBe('Annual vendor price adjustment');
  });

  it('4. manages industrial services and tracks rate adjustments', async () => {
    const service = await ctx.catalog.serviceService.createService(
      ctx.organization.id,
      ctx.user.id,
      {
        serviceCode: 'ENG-PLC-PROG',
        name: 'PLC Application Programming',
        serviceType: 'ENGINEERING',
        unitOfMeasure: 'HOUR',
        standardHourlyRate: '95.00',
        currency: 'USD',
      },
    );

    expect(service.id).toBeDefined();
    expect(parseFloat(service.standardHourlyRate)).toBe(95.0);

    // Reject duplicate service code
    await expect(
      ctx.catalog.serviceService.createService(ctx.organization.id, ctx.user.id, {
        serviceCode: 'ENG-PLC-PROG',
        name: 'Duplicate PLC Service',
        serviceType: 'ENGINEERING',
        unitOfMeasure: 'HOUR',
        standardHourlyRate: '100.00',
      }),
    ).rejects.toThrow(ConflictError);

    // Update service rate
    const updated = await ctx.catalog.serviceService.updateServiceRate(
      ctx.organization.id,
      ctx.user.id,
      ctx.membershipId,
      service.id,
      {
        newRate: '110.00',
        changeReason: 'Senior engineer rate adjustment',
      },
    );

    expect(parseFloat(updated.standardHourlyRate)).toBe(110.0);

    const history = await ctx.catalog.serviceService.getServiceRateHistory(
      ctx.organization.id,
      service.id,
    );
    expect(history.length).toBeGreaterThanOrEqual(1);
    expect(parseFloat(history[0].previousRate)).toBe(95.0);
    expect(parseFloat(history[0].newRate)).toBe(110.0);
    expect(history[0].changeReason).toBe('Senior engineer rate adjustment');
  });

  it('5. records catalog activities in audit timeline', async () => {
    const product = await ctx.catalog.productService.createProduct(
      ctx.organization.id,
      ctx.user.id,
      {
        sku: 'PANEL-ENC-01',
        partNumber: 'ENC-600x800',
        name: 'Rittal Control Enclosure',
        manufacturer: 'Rittal',
        unitOfMeasure: 'PCS',
        standardListPrice: '450.00',
      },
    );

    const activities = await ctx.catalog.activityService.listActivities(
      ctx.organization.id,
      'PRODUCT',
      product.id,
    );
    expect(activities.length).toBeGreaterThanOrEqual(1);
    expect(activities[0].activityType).toBe('PRODUCT_CREATED');
  });
});
