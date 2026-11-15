/**
 * Automora Workers Express Spike - Connection Cleanup & Lifecycle Verification
 * Evaluates PostgreSQL transaction semantics, transaction-local vs session-level GUCs,
 * aborted transaction handling, and connection pool eviction behavior.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getSpikeTestPool, TEST_DATABASE_URL } from './test-helpers';
import { runInTenantTransaction } from '../../../src/shared/infrastructure/database/tenant-transaction';
import { closeDatabasePool } from '../../../src/shared/infrastructure/database/connection-pool';

describe('Spike 4.1: Database Connection Lifecycle & Cleanup Verification', () => {
  let pool: Pool;
  const testTenantA = 'b0000000-0000-0000-0000-000000000001';
  const testTenantB = 'b0000000-0000-0000-0000-000000000002';

  beforeAll(() => {
    pool = getSpikeTestPool();
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  it('1. verifies COMMIT alone discards transaction-local tenant context before RESET ALL', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [testTenantA]);

      const inTx = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant",
      );
      expect(inTx.rows[0].tenant).toBe(testTenantA);

      // Commit without running RESET ALL
      await client.query('COMMIT');

      // Invariant: PostgreSQL transaction-local setting is cleared immediately upon COMMIT
      const postCommit = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant",
      );
      expect(postCommit.rows[0].tenant ?? '').toBe('');
    } finally {
      client.release();
    }
  });

  it('2. verifies ROLLBACK alone discards transaction-local tenant context before RESET ALL', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [testTenantA]);

      const inTx = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant",
      );
      expect(inTx.rows[0].tenant).toBe(testTenantA);

      // Rollback without running RESET ALL
      await client.query('ROLLBACK');

      // Invariant: PostgreSQL transaction-local setting is cleared immediately upon ROLLBACK
      const postRollback = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant",
      );
      expect(postRollback.rows[0].tenant ?? '').toBe('');
    } finally {
      client.release();
    }
  });

  it('3. distinguishes session-level configuration from transaction-local GUCs', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Set session-level GUC (is_local = false)
      await client.query("SELECT set_config('app.test_session_guc', 'session_persistent', false)");
      await client.query('COMMIT');

      // Invariant: Session-level parameters survive COMMIT
      const postCommit = await client.query(
        "SELECT current_setting('app.test_session_guc', true) as val",
      );
      expect(postCommit.rows[0].val).toBe('session_persistent');

      // Invariant: RESET ALL clears session-level parameters
      await client.query('RESET ALL');
      const postReset = await client.query(
        "SELECT current_setting('app.test_session_guc', true) as val",
      );
      expect(postReset.rows[0].val ?? '').toBe('');
    } finally {
      client.release();
    }
  });

  it('4. verifies aborted transaction recovery and fail-closed state', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [testTenantA]);

      // Cause a SQL error inside transaction to enter aborted state (25P02)
      await expect(client.query('SELECT * FROM non_existent_table_xyz')).rejects.toThrow();

      // In aborted state, commands fail until ROLLBACK
      await expect(client.query('SELECT 1')).rejects.toThrow();

      // ROLLBACK clears the aborted state and transaction-local GUC
      await client.query('ROLLBACK');

      const cleanCheck = await client.query(
        "SELECT current_setting('app.current_tenant_id', true) as tenant",
      );
      expect(cleanCheck.rows[0].tenant ?? '').toBe('');
    } finally {
      client.release();
    }
  });

  it('5. verifies client.release(true) evicts connection from pg.Pool while normal release reuses backend', async () => {
    // Dedicated small pool to test eviction behavior
    const testPool = new Pool({
      connectionString: TEST_DATABASE_URL,
      max: 1,
    });

    try {
      // 1. Normal release reuses backend process
      const c1 = await testPool.connect();
      const r1 = await c1.query('SELECT pg_backend_pid() AS pid');
      const pid1 = r1.rows[0].pid;
      c1.release();

      const c2 = await testPool.connect();
      const r2 = await c2.query('SELECT pg_backend_pid() AS pid');
      const pid2 = r2.rows[0].pid;
      expect(pid2).toBe(pid1); // Reused
      c2.release();

      // 2. release(true) destroys backend connection and evicts from pool
      const c3 = await testPool.connect();
      const r3 = await c3.query('SELECT pg_backend_pid() AS pid');
      expect(r3.rows[0].pid).toBe(pid1);
      c3.release(true); // Evict

      // 3. Next connection is a newly spawned backend process
      const c4 = await testPool.connect();
      const r4 = await c4.query('SELECT pg_backend_pid() AS pid');
      expect(r4.rows[0].pid).not.toBe(pid1);
      c4.release();
    } finally {
      await testPool.end();
    }
  });

  it('6. verifies sequential transactions across distinct tenants on pooled connection maintain zero leakage', async () => {
    // Transaction Tenant A
    const resA = await runInTenantTransaction(
      testTenantA,
      async (client) => {
        const row = await client.query(
          "SELECT current_setting('app.current_tenant_id', true) as t",
        );
        return row.rows[0].t;
      },
      { pool },
    );
    expect(resA).toBe(testTenantA);

    // Transaction Tenant B
    const resB = await runInTenantTransaction(
      testTenantB,
      async (client) => {
        const row = await client.query(
          "SELECT current_setting('app.current_tenant_id', true) as t",
        );
        return row.rows[0].t;
      },
      { pool },
    );
    expect(resB).toBe(testTenantB);

    // Inspect pooled connection afterwards
    const check = await pool.connect();
    try {
      const guc = await check.query("SELECT current_setting('app.current_tenant_id', true) as t");
      expect(guc.rows[0].t ?? '').toBe('');
    } finally {
      check.release();
    }
  });
});
