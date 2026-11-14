import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCrmTestContext, CrmTestContext } from './crm-test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';
import { ValidationError } from '../../../shared/errors/validation-error';

describe('CRM Foundation: PostgreSQL Kernel RLS Tenant Isolation', () => {
  let pool: Pool;
  let tenantA: CrmTestContext;
  let tenantB: CrmTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    tenantA = await createCrmTestContext(pool, 'rls_a');
    tenantB = await createCrmTestContext(pool, 'rls_b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. verifies Org A CRM data is strictly invisible to Org B via kernel RLS', async () => {
    // Org A creates a customer and lead
    const custA = await tenantA.crm.customerService.createCustomer(
      tenantA.organization.id,
      tenantA.user.id,
      { name: 'Confidential Client of Org A', code: 'SECRET-A' },
    );

    const leadA = await tenantA.crm.leadService.createLead(
      tenantA.organization.id,
      tenantA.user.id,
      {
        title: 'Secret Defense PLC Bid',
        customerId: custA.id,
        estimatedValue: 500000,
      },
    );

    // Verify Org B queries return zero records for Org A data
    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const custQuery = await client.query('SELECT * FROM customers WHERE id = $1', [custA.id]);
        expect(custQuery.rows).toHaveLength(0);

        const leadQuery = await client.query('SELECT * FROM leads WHERE id = $1', [leadA.id]);
        expect(leadQuery.rows).toHaveLength(0);

        const actQuery = await client.query('SELECT * FROM crm_activities WHERE entity_id = $1', [
          leadA.id,
        ]);
        expect(actQuery.rows).toHaveLength(0);
      },
      { pool },
    );
  });

  it('2. blocks cross-tenant UPDATE and DELETE at the PostgreSQL kernel level', async () => {
    const custA = await tenantA.crm.customerService.createCustomer(
      tenantA.organization.id,
      tenantA.user.id,
      { name: 'Target For Cross Tenant Exploit' },
    );

    // Tenant B attempts raw SQL update on Tenant A's customer
    await runInTenantTransaction(
      tenantB.organization.id,
      async (client) => {
        const updateResult = await client.query(
          "UPDATE customers SET name = 'Hacked by Tenant B' WHERE id = $1",
          [custA.id],
        );
        expect(updateResult.rowCount).toBe(0);

        const deleteResult = await client.query('DELETE FROM customers WHERE id = $1', [custA.id]);
        expect(deleteResult.rowCount).toBe(0);
      },
      { pool },
    );

    // Verify original record in Tenant A remains pristine
    const pristine = await tenantA.crm.customerService.getCustomer(
      tenantA.organization.id,
      custA.id,
    );
    expect(pristine.customer.name).toBe('Target For Cross Tenant Exploit');
  });

  it('3. blocks cross-tenant membership assignment', async () => {
    // Tenant A attempts to assign a lead to Tenant B's membership ID
    await expect(
      tenantA.crm.leadService.createLead(tenantA.organization.id, tenantA.user.id, {
        title: 'Cross Tenant Assignment Exploit',
        assignedTo: tenantB.membershipId,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('4. verifies missing tenant context yields 0 rows from all CRM tables', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', '', true)");

      const tables = [
        'customers',
        'customer_contacts',
        'leads',
        'lead_follow_ups',
        'crm_activities',
      ];
      for (const table of tables) {
        const res = await client.query(`SELECT * FROM ${table}`);
        expect(res.rows).toHaveLength(0);
      }
      await client.query('ROLLBACK');
    } finally {
      await client.query('RESET ALL');
      client.release();
    }
  });

  it('5. verifies FORCE ROW LEVEL SECURITY on all CRM tables', async () => {
    const client = await pool.connect();
    try {
      const res = await client.query<{ relname: string; relforcerowsecurity: boolean }>(`
        SELECT relname, relforcerowsecurity 
        FROM pg_class 
        WHERE relname IN ('customers', 'customer_contacts', 'leads', 'lead_follow_ups', 'crm_activities')
      `);

      expect(res.rows).toHaveLength(5);
      for (const row of res.rows) {
        expect(row.relforcerowsecurity).toBe(true);
      }
    } finally {
      client.release();
    }
  });
});
