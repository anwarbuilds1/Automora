import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import {
  getTestPool,
  createSupplierTestContext,
  SupplierTestContext,
} from './supplier-test-helpers';
import { ConflictError } from '../../../shared/errors/conflict-error';
import { NotFoundError } from '../../../shared/errors/not-found-error';
import { SupplierQuotationHelper } from '../application/services/supplier-quotation-helper';

describe('Supplier Remediation: Security, SQL Expiry & Financial Precision', () => {
  let pool: Pool;
  let ctxA: SupplierTestContext;
  let ctxB: SupplierTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctxA = await createSupplierTestContext(pool, 'sup-rem-a');
    ctxB = await createSupplierTestContext(pool, 'sup-rem-b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('CRIT-01: rejects cross-tenant product references in items and mappings', async () => {
    const prodA = await ctxA.catalog.productService.createProduct(
      ctxA.organization.id,
      ctxA.user.id,
      { sku: 'PROD-A-SEC', name: 'Private Sensor A', manufacturer: 'Maker', partNumber: 'PN-A' },
    );

    const supB = await ctxB.suppliers.supplierService.createSupplier(
      ctxB.organization.id,
      ctxB.user.id,
      { name: 'Supplier B', code: 'SUP-B-SEC' },
    );

    // 1. Service-level check on quote items
    await expect(
      ctxB.suppliers.quotationService.createQuotation(ctxB.organization.id, ctxB.user.id, {
        supplierId: supB.id,
        quotationReferenceNumber: 'QT-SEC-01',
        validUntil: '2099-12-31',
        items: [
          {
            catalogProductId: prodA.id,
            partNumber: 'PN-B',
            description: 'Item referencing Org A product',
            unitCost: '100.0000',
          },
        ],
      }),
    ).rejects.toThrow(NotFoundError);

    // 2. Service-level check on product mapping
    await expect(
      ctxB.suppliers.quotationService.mapProduct(ctxB.organization.id, ctxB.user.id, supB.id, {
        catalogProductId: prodA.id,
      }),
    ).rejects.toThrow(NotFoundError);

    // 3. Database composite foreign key check
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctxB.organization.id,
      ]);
      await expect(
        client.query(
          `INSERT INTO supplier_product_mappings (organization_id, supplier_id, catalog_product_id)
           VALUES ($1, $2, $3)`,
          [ctxB.organization.id, supB.id, prodA.id],
        ),
      ).rejects.toThrow(/foreign key constraint "supplier_prod_map_org_prod_fkey"/);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('CRIT-03 & MED-05: aligns SQL status filtering with dynamic quotation expiry', async () => {
    const sup = await ctxA.suppliers.supplierService.createSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      { name: 'Timing Supplier', code: 'SUP-TIMING' },
    );

    // Active future quotation
    const futureQuote = await ctxA.suppliers.quotationService.createQuotation(
      ctxA.organization.id,
      ctxA.user.id,
      {
        supplierId: sup.id,
        quotationReferenceNumber: 'QT-FUTURE-1',
        validUntil: '2099-01-01',
        items: [{ partNumber: 'PN-1', description: 'Future Item', unitCost: '10.0000' }],
      },
    );

    // Insert directly into DB an active quotation with a past date
    const client = await pool.connect();
    let pastQuoteId: string;
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctxA.organization.id,
      ]);
      const res = await client.query<{ id: string }>(
        `INSERT INTO supplier_quotations (organization_id, supplier_id, quotation_reference_number, valid_until, status)
         VALUES ($1, $2, 'QT-PAST-1', CURRENT_DATE - 5, 'ACTIVE') RETURNING id`,
        [ctxA.organization.id, sup.id],
      );
      pastQuoteId = res.rows[0].id;
      await client.query('COMMIT');
    } finally {
      client.release();
    }

    // 1. Query EXPIRED: returns the past quote
    const expiredList = await ctxA.suppliers.quotationService.listQuotations(ctxA.organization.id, {
      status: 'EXPIRED',
    });
    expect(expiredList.items.some((q) => q.id === pastQuoteId)).toBe(true);
    const expiredItem = expiredList.items.find((q) => q.id === pastQuoteId);
    expect(expiredItem?.isExpired).toBe(true);
    expect(expiredItem?.status).toBe('EXPIRED');

    // 2. Query ACTIVE: must exclude the expired quote and include future quote
    const activeList = await ctxA.suppliers.quotationService.listQuotations(ctxA.organization.id, {
      status: 'ACTIVE',
    });
    expect(activeList.items.some((q) => q.id === pastQuoteId)).toBe(false);
    expect(activeList.items.some((q) => q.id === futureQuote.quotation.id)).toBe(true);
  });

  it('HIGH-01: enforces strict bounds on discounts and quantities', async () => {
    const sup = await ctxA.suppliers.supplierService.createSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      { name: 'Bounds Supplier', code: 'SUP-BOUNDS' },
    );

    // Reject discount > 100%
    await expect(
      ctxA.suppliers.quotationService.createQuotation(ctxA.organization.id, ctxA.user.id, {
        supplierId: sup.id,
        quotationReferenceNumber: 'QT-BAD-DISC',
        validUntil: '2099-01-01',
        items: [
          {
            partNumber: 'P1',
            description: 'Item',
            unitCost: '100.0000',
            discountPercent: '150.00',
          },
        ],
      }),
    ).rejects.toThrow();

    // Reject zero quantity
    await expect(
      ctxA.suppliers.quotationService.createQuotation(ctxA.organization.id, ctxA.user.id, {
        supplierId: sup.id,
        quotationReferenceNumber: 'QT-ZERO-QTY',
        validUntil: '2099-01-01',
        items: [{ partNumber: 'P1', description: 'Item', unitCost: '100.0000', quantity: '0.000' }],
      }),
    ).rejects.toThrow();
  });

  it('HIGH-02: permits re-registering supplier code after soft deletion', async () => {
    const code = 'SUP-REUSE-001';
    const sup1 = await ctxA.suppliers.supplierService.createSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      { name: 'Supplier Gen 1', code },
    );
    await ctxA.suppliers.supplierService.archiveSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      sup1.id,
    );

    const sup2 = await ctxA.suppliers.supplierService.createSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      { name: 'Supplier Gen 2', code },
    );
    expect(sup2.id).toBeDefined();
    expect(sup2.id).not.toBe(sup1.id);

    await expect(
      ctxA.suppliers.supplierService.createSupplier(ctxA.organization.id, ctxA.user.id, {
        name: 'Supplier Gen 3 Collision',
        code,
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('MED-02: ADR-0007 Banker Rounding calculates deterministic net costs', () => {
    // 100.0000 at 15.50% disc = 84.5000
    expect(SupplierQuotationHelper.calculateNetUnitCost('100.0000', '15.50')).toBe('84.5000');
    // 100.0000 at 100.00% disc = 0.0000
    expect(SupplierQuotationHelper.calculateNetUnitCost('100.0000', '100.00')).toBe('0.0000');
    // 1.2345 at 12.34% disc = 1.0821627 -> 1.0822
    expect(SupplierQuotationHelper.calculateNetUnitCost('1.2345', '12.34')).toBe('1.0822');
    // Exact halfway 0.00025 -> round to even (0.0002)
    expect(SupplierQuotationHelper.calculateNetUnitCost('0.0005', '50.00')).toBe('0.0002');
  });

  it('MED-04: rejects creating or revising quotations for inactive/blocked suppliers', async () => {
    const inactiveSup = await ctxA.suppliers.supplierService.createSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      { name: 'Inactive Supplier', code: 'SUP-INACT' },
    );
    await ctxA.suppliers.supplierService.updateSupplier(
      ctxA.organization.id,
      ctxA.user.id,
      inactiveSup.id,
      { status: 'INACTIVE' },
    );

    await expect(
      ctxA.suppliers.quotationService.createQuotation(ctxA.organization.id, ctxA.user.id, {
        supplierId: inactiveSup.id,
        quotationReferenceNumber: 'QT-INACTIVE',
        validUntil: '2099-01-01',
        items: [{ partNumber: 'P1', description: 'Item', unitCost: '50.0000' }],
      }),
    ).rejects.toThrow(ConflictError);
  });
});
