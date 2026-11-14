import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('CRIT-03: Hierarchical Nested BOM Preservation Across Revisions', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'bom_hier');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. clones multi-level nested BOM and remaps all parent IDs to new version items', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-BOM-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    // 1. Level 1: Main Control Panel Assembly
    const { item: panel } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'PANEL',
        itemType: 'PRODUCT',
        assemblyPricingMode: 'FIXED_KIT',
        partNumber: 'PANEL-MAIN-01',
        description: 'Main Process Control Panel Assembly',
        quantity: '1.000',
        unitCost: '5000.00',
        unitSellingPrice: '7500.00',
      },
    );

    // 2. Level 2: PLC Sub-assembly inside Panel
    const { item: plcSub } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        parentItemId: panel.id,
        itemGroup: 'PLC',
        itemType: 'PRODUCT',
        assemblyPricingMode: 'ROLLED_UP',
        partNumber: 'PLC-SUB-01',
        description: 'Redundant PLC CPU & Rack Sub-assembly',
        quantity: '1.000',
        unitCost: '3000.00',
        unitSellingPrice: '4500.00',
      },
    );

    // 3. Level 3: Digital Input Module inside PLC Sub-assembly
    const { item: ioModule } = await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        parentItemId: plcSub.id,
        itemGroup: 'IO',
        itemType: 'PRODUCT',
        assemblyPricingMode: 'NONE',
        partNumber: 'IO-DI-16X24VDC',
        description: '16-channel 24VDC Digital Input Card',
        quantity: '4.000',
        unitCost: '250.00',
        unitSellingPrice: '375.00',
      },
    );

    expect(panel.parentItemId).toBeNull();
    expect(plcSub.parentItemId).toBe(panel.id);
    expect(ioModule.parentItemId).toBe(plcSub.id);

    // Branch to Revision 1
    const { version: rev1, items: rev1Items } = await ctx.quotations.revisionService.branchRevision(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      {
        changeReason: 'Client requested IO module redundancy review',
      },
    );

    expect(rev1.versionNumber).toBe(1);
    expect(rev1Items).toHaveLength(3);

    const rev1Panel = rev1Items.find((it) => it.partNumber === 'PANEL-MAIN-01')!;
    const rev1PlcSub = rev1Items.find((it) => it.partNumber === 'PLC-SUB-01')!;
    const rev1IoModule = rev1Items.find((it) => it.partNumber === 'IO-DI-16X24VDC')!;

    // Verification 1: New UUIDs generated
    expect(rev1Panel.id).not.toBe(panel.id);
    expect(rev1PlcSub.id).not.toBe(plcSub.id);
    expect(rev1IoModule.id).not.toBe(ioModule.id);

    // Verification 2: Multi-level hierarchy remapped to new version UUIDs
    expect(rev1Panel.parentItemId).toBeNull();
    expect(rev1PlcSub.parentItemId).toBe(rev1Panel.id);
    expect(rev1IoModule.parentItemId).toBe(rev1PlcSub.id);

    // Verification 3: Rev 0 items are completely intact
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [
        ctx.organization.id,
      ]);
      const rev0ItemsInDb = await ctx.quotations.versionController['itemRepo'].listByVersionId(
        client,
        rev0.id,
      );
      const dbPanel = rev0ItemsInDb.find((it) => it.id === panel.id)!;
      const dbPlc = rev0ItemsInDb.find((it) => it.id === plcSub.id)!;
      const dbIo = rev0ItemsInDb.find((it) => it.id === ioModule.id)!;

      expect(dbPanel.parentItemId).toBeNull();
      expect(dbPlc.parentItemId).toBe(panel.id);
      expect(dbIo.parentItemId).toBe(plcSub.id);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  });
});
