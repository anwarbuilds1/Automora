/**
 * Automora Workers Express Spike - Adversarial Database RLS Verification
 * Validates kernel-enforced PostgreSQL Row-Level Security independently of application middleware
 * Proves execution under restricted application role with FORCE ROW LEVEL SECURITY enabled.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getSpikeTestPool, seedQuotationForRls } from './test-helpers';
import {
  createQuotationTestContext,
  QuotationTestContext,
} from '../../../src/modules/quotations/__tests__/quotation-test-helpers';
import { closeDatabasePool } from '../../../src/shared/infrastructure/database/connection-pool';

describe('Spike 4.1: Adversarial PostgreSQL RLS Verification', () => {
  let pool: Pool;
  let ctxA: QuotationTestContext;
  let ctxB: QuotationTestContext;
  let quoteAId: string;
  let quoteBId: string;
  let custAId: string;
  let contactAId: string;

  beforeAll(async () => {
    pool = getSpikeTestPool();
    ctxA = await createQuotationTestContext(pool, 'adv_rls_a');
    ctxB = await createQuotationTestContext(pool, 'adv_rls_b');

    const seededA = await seedQuotationForRls(ctxA, 'Q-ADV-A');
    quoteAId = seededA.quoteId;
    custAId = seededA.custId;
    contactAId = seededA.contactId;

    const seededB = await seedQuotationForRls(ctxB, 'Q-ADV-B');
    quoteBId = seededB.quoteId;
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  it('1. proves tests execute under restricted role (automora_app) with FORCE RLS', async () => {
    const client = await pool.connect();
    try {
      // 1. Assert role identity and non-bypass invariants
      const roleRes = await client.query(
        'SELECT current_user, session_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user',
      );
      expect(roleRes.rowCount).toBe(1);
      const role = roleRes.rows[0];
      expect(role.current_user).toBe('automora_app');
      expect(role.session_user).toBe('automora_app');
      expect(role.rolsuper).toBe(false);
      expect(role.rolbypassrls).toBe(false);

      // 2. Assert FORCE ROW LEVEL SECURITY on all quotation tables
      const rlsRes = await client.query(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
         WHERE relname IN ('quotations', 'quotation_versions', 'quotation_line_items', 'quotation_activities')
         ORDER BY relname`,
      );
      expect(rlsRes.rowCount).toBe(4);
      for (const row of rlsRes.rows) {
        expect(row.relrowsecurity).toBe(true);
        expect(row.relforcerowsecurity).toBe(true);
      }
    } finally {
      client.release();
    }
  });

  it('2. Tenant A reads its own quotation successfully', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);

      const res = await client.query('SELECT id, organization_id FROM quotations WHERE id = $1', [
        quoteAId,
      ]);
      expect(res.rowCount).toBe(1);
      expect(res.rows[0].id).toBe(quoteAId);
      expect(res.rows[0].organization_id).toBe(ctxA.organization.id);

      await client.query('COMMIT');
    } finally {
      client.release();
    }
  });

  it('3. Cross-tenant SELECT: Tenant A queries Tenant B quotation (0 rows via USING)', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);

      const res = await client.query('SELECT * FROM quotations WHERE id = $1', [quoteBId]);
      expect(res.rowCount).toBe(0);

      await client.query('COMMIT');
    } finally {
      client.release();
    }
  });

  it('4. Cross-tenant INSERT: Tenant A inserts with Tenant B org ID (fails with 42501 WITH CHECK)', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);

      const insertPromise = client.query(
        `INSERT INTO quotations (organization_id, quotation_number, customer_id, contact_id, status)
         VALUES ($1, $2, $3, $4, 'DRAFT')`,
        [
          ctxB.organization.id,
          `Q-FORGED-${Math.floor(Math.random() * 100000)}`,
          custAId,
          contactAId,
        ],
      );
      await expect(insertPromise).rejects.toMatchObject({ code: '42501' });
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('5. Cross-tenant UPDATE: Tenant A updates Tenant B quotation (0 rows via USING)', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);

      const updateRes = await client.query(
        "UPDATE quotations SET status = 'CANCELLED' WHERE id = $1",
        [quoteBId],
      );
      expect(updateRes.rowCount).toBe(0);

      await client.query('COMMIT');
    } finally {
      client.release();
    }
  });

  it('6. Cross-tenant UPDATE: Tenant A reassigns own quotation to Tenant B (fails with 42501 WITH CHECK)', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);

      const updatePromise = client.query(
        'UPDATE quotations SET organization_id = $1 WHERE id = $2',
        [ctxB.organization.id, quoteAId],
      );
      await expect(updatePromise).rejects.toMatchObject({ code: '42501' });
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('7. Missing tenant context fails closed (0 rows returned across all quotation tables)', async () => {
    const client = await pool.connect();
    try {
      const resQuotes = await client.query('SELECT * FROM quotations');
      expect(resQuotes.rowCount).toBe(0);

      const resVersions = await client.query('SELECT * FROM quotation_versions');
      expect(resVersions.rowCount).toBe(0);

      const resItems = await client.query('SELECT * FROM quotation_line_items');
      expect(resItems.rowCount).toBe(0);
    } finally {
      client.release();
    }
  });

  it('8. Tenant context after COMMIT: verified cleared, subsequent query fails closed', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);
      await client.query('COMMIT');

      // Invariant: Transaction-local GUC is cleared upon COMMIT
      const gucCheck = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant_id",
      );
      expect(gucCheck.rows[0]?.tenant_id ?? '').toBe('');

      // Query on connection without tenant context fails closed
      const queryCheck = await client.query('SELECT * FROM quotations');
      expect(queryCheck.rowCount).toBe(0);
    } finally {
      client.release();
    }
  });

  it('9. Tenant context after ROLLBACK: verified cleared, subsequent query fails closed', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        ctxA.organization.id,
      ]);
      await client.query('ROLLBACK');

      // Invariant: Transaction-local GUC is cleared upon ROLLBACK
      const gucCheck = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant_id",
      );
      expect(gucCheck.rows[0]?.tenant_id ?? '').toBe('');

      // Query on connection without tenant context fails closed
      const queryCheck = await client.query('SELECT * FROM quotations');
      expect(queryCheck.rowCount).toBe(0);
    } finally {
      client.release();
    }
  });
});
