import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';

describe('Suppliers Module: Supplier Quotations & Revisions', () => {
  let pool: Pool;
  let ctx: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createSupplierTestContext(pool, 'sup_quote');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. creates supplier quotation with item-level net cost calculations', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'ABB Process Automation',
        code: 'ABB',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const { quotation, items } = await ctx.suppliers.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        supplierId: supplier.id,
        quotationReferenceNumber: 'ABB-QT-2026-001',
        validUntil: '2028-12-31',
        currency: 'USD',
        items: [
          {
            partNumber: 'ABB-DCS-CI854A',
            description: 'Profibus Communication Interface',
            quantity: '2.000',
            unitCost: '1500.00',
            discountPercent: '20.00', // net: 1200.00
            leadTimeDays: 14,
          },
          {
            partNumber: 'ABB-DCS-PM866K01',
            description: 'Processor Unit Kit',
            quantity: '1.000',
            unitCost: '4000.00',
            discountPercent: '15.00', // net: 3400.00
            leadTimeDays: 28,
          },
        ],
      },
    );

    expect(quotation.id).toBeDefined();
    expect(quotation.revisionNumber).toBe(0);
    expect(quotation.status).toBe('ACTIVE');
    expect(items.length).toBe(2);

    expect(parseFloat(items[0].netUnitCost)).toBe(1200.0);
    expect(parseFloat(items[1].netUnitCost)).toBe(3400.0);
  });

  it('2. detects dynamic expiration when validUntil date is in the past', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Yokogawa Electric',
        code: 'YOKOGAWA',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const created = await ctx.suppliers.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        supplierId: supplier.id,
        quotationReferenceNumber: 'YOKO-EXP-2020',
        validUntil: '2020-01-01',
        currency: 'USD',
        items: [
          {
            partNumber: 'EJX110A',
            description: 'Differential Pressure Transmitter',
            quantity: '1.000',
            unitCost: '1100.00',
            discountPercent: '10.00',
          },
        ],
      },
    );

    const fetched = await ctx.suppliers.quotationService.getQuotation(
      ctx.organization.id,
      created.quotation.id,
    );

    expect(fetched.quotation.status).toBe('EXPIRED');
    expect(fetched.quotation.isExpired).toBe(true);
  });

  it('3. handles quotation revision workflow and sets previous revision to SUPERSEDED', async () => {
    const supplier = await ctx.suppliers.supplierService.createSupplier(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Rockwell Automation',
        code: 'ROCKWELL',
        supplierType: 'OEM_MANUFACTURER',
        currency: 'USD',
        paymentTerms: 'NET_30',
        status: 'ACTIVE',
      },
    );

    const initial = await ctx.suppliers.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        supplierId: supplier.id,
        quotationReferenceNumber: 'RA-2026-BID-01',
        validUntil: '2028-12-31',
        currency: 'USD',
        items: [
          {
            partNumber: '1756-L83E',
            description: 'ControlLogix 5580 Controller',
            quantity: '1.000',
            unitCost: '6000.00',
            discountPercent: '10.00',
          },
        ],
      },
    );

    // Revise quotation with updated pricing/discount
    const revised = await ctx.suppliers.quotationService.reviseQuotation(
      ctx.organization.id,
      ctx.user.id,
      initial.quotation.id,
      {
        items: [
          {
            partNumber: '1756-L83E',
            description: 'ControlLogix 5580 Controller',
            quantity: '1.000',
            unitCost: '6000.00',
            discountPercent: '15.00', // Special project discount
          },
        ],
      },
    );

    expect(revised.quotation.revisionNumber).toBe(1);
    expect(revised.quotation.previousQuotationId).toBe(initial.quotation.id);
    expect(revised.quotation.status).toBe('ACTIVE');
    expect(parseFloat(revised.items[0].discountPercent)).toBe(15.0);
    expect(parseFloat(revised.items[0].netUnitCost)).toBe(5100.0);

    // Initial quotation must be SUPERSEDED
    const initialFetched = await ctx.suppliers.quotationService.getQuotation(
      ctx.organization.id,
      initial.quotation.id,
    );
    expect(initialFetched.quotation.status).toBe('SUPERSEDED');
  });
});
