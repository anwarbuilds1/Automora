import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';
import { ConflictError } from '../../../shared/errors/conflict-error';

describe('Suppliers Module: Lifecycle & Contact Management', () => {
  let pool: Pool;
  let ctx: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createSupplierTestContext(pool, 'sup_life');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. manages supplier master lifecycle and enforces unique supplier codes', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Siemens Industry Inc',
        code: 'SIEMENS',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
        rating: '4.8',
        taxId: 'US-EIN-987654321',
      },
    );

    expect(supplier.id).toBeDefined();
    expect(supplier.code).toBe('SIEMENS');
    expect(supplier.rating).toBe('4.80');

    // Reject duplicate supplier code within same tenant
    await expect(
      ctx.suppliers.supplierService.createSupplier(ctx.organization.id, ctx.user.id, {
        name: 'Siemens Duplicate',
        code: 'SIEMENS',
        supplierType: 'AUTHORIZED_DISTRIBUTOR',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      }),
    ).rejects.toThrow(ConflictError);

    // Update supplier
    const updated = await ctx.suppliers.supplierService.updateSupplier(
      ctx.organization.id,
      ctx.user.id,
      supplier.id,
      {
        paymentTerms: 'NET_45',
        notes: 'Preferred OEM vendor for S7-1500 PLCs',
      },
    );
    expect(updated.paymentTerms).toBe('NET_45');
    expect(updated.notes).toBe('Preferred OEM vendor for S7-1500 PLCs');
  });

  it('2. manages multiple supplier contacts with primary contact tracking', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Schneider Electric',
        code: 'SCHNEIDER',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const contact1 = await ctx.suppliers.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      supplier.id,
      {
        name: 'Alice Johnson',
        designation: 'Account Executive',
        email: 'alice@schneider.example.com',
        phone: '+1-555-0100',
        isPrimary: true,
      },
    );
    expect(contact1.id).toBeDefined();
    expect(contact1.isPrimary).toBe(true);

    const contact2 = await ctx.suppliers.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      supplier.id,
      {
        name: 'Bob Miller',
        designation: 'Application Specialist',
        email: 'bob@schneider.example.com',
        isPrimary: false,
      },
    );
    expect(contact2.id).toBeDefined();

    const contacts = await ctx.suppliers.contactService.listContacts(
      ctx.organization.id,
      supplier.id,
    );
    expect(contacts.length).toBe(2);
  });

  it('3. maps catalog products to suppliers with discount terms and lead times', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Endress+Hauser Group',
        code: 'ENDRESS',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const product = await ctx.catalog.productService.createProduct(
      ctx.organization.id,
      ctx.user.id,
      {
        sku: 'EH-PROMASS-F300',
        partNumber: '8F3B40',
        name: 'Promass F 300 Coriolis Flowmeter',
        manufacturer: 'Endress+Hauser',
        unitOfMeasure: 'PCS',
        currency: 'USD',
        standardListPrice: '5500.00',
      },
    );

    const mapping = await ctx.suppliers.quotationService.mapProduct(
      ctx.organization.id,
      ctx.user.id,
      supplier.id,
      {
        catalogProductId: product.id,
        supplierPartNumber: '8F3B40-AAABAB',
        standardDiscountPercent: '25.50',
        standardLeadTimeDays: 28,
        notes: 'Standard tier discount',
      },
    );

    expect(mapping.supplierId).toBe(supplier.id);
    expect(mapping.catalogProductId).toBe(product.id);
    expect(parseFloat(mapping.standardDiscountPercent)).toBe(25.5);
    expect(mapping.standardLeadTimeDays).toBe(28);

    const mappings = await ctx.suppliers.quotationService.listProductMappings(
      ctx.organization.id,
      supplier.id,
    );
    expect(mappings.length).toBeGreaterThanOrEqual(1);
  });

  it('4. records supplier activity audit log', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Phoenix Contact',
        code: 'PHOENIX',
        supplierType: 'AUTHORIZED_DISTRIBUTOR',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const activities = await ctx.suppliers.activityService.listActivities(
      ctx.organization.id,
      'SUPPLIER',
      supplier.id,
    );
    expect(activities.length).toBeGreaterThanOrEqual(1);
    expect(activities[0].activityType).toBe('SUPPLIER_CREATED');
  });
});
