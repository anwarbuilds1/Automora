import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createTestUser, createTestOrganizationWithAdmin } from './test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';
import { PostgresMembershipRepository } from '../infrastructure/repositories/postgres-membership-repository';
import { TenantContextMiddleware } from '../presentation/middleware/tenant-context-middleware';
import { ValidationError } from '../../../shared/errors/validation-error';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { closeDatabasePool } from '../../../shared/infrastructure/database/connection-pool';

describe('Phase 1 Tenant Isolation & PostgreSQL RLS Invariants', () => {
  let pool: Pool;
  let userA: { id: string; email: string };
  let userB: { id: string; email: string };
  let orgA: { id: string; name: string };
  let orgB: { id: string; name: string };

  beforeAll(async () => {
    pool = getTestPool();
    userA = await createTestUser(pool, 'usera');
    userB = await createTestUser(pool, 'userb');

    const createdA = await createTestOrganizationWithAdmin(pool, 'org-a', userA as any);
    const createdB = await createTestOrganizationWithAdmin(pool, 'org-b', userB as any);

    orgA = createdA.organization;
    orgB = createdB.organization;
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  it('1. Organization A cannot read Organization B records', async () => {
    await runInTenantTransaction(
      orgA.id,
      async (client) => {
        const orgResult = await client.query('SELECT * FROM organizations WHERE id = $1', [
          orgB.id,
        ]);
        expect(orgResult.rows).toHaveLength(0);

        const memberResult = await client.query(
          'SELECT * FROM organization_memberships WHERE organization_id = $1',
          [orgB.id],
        );
        expect(memberResult.rows).toHaveLength(0);
      },
      { pool },
    );
  });

  it('2. Organization A cannot update Organization B records', async () => {
    await runInTenantTransaction(
      orgA.id,
      async (client) => {
        const updateResult = await client.query(
          "UPDATE organizations SET name = 'Breached Name' WHERE id = $1",
          [orgB.id],
        );
        expect(updateResult.rowCount).toBe(0);
      },
      { pool },
    );

    // Verify Org B name remained intact in clean context
    await runInTenantTransaction(
      orgB.id,
      async (client) => {
        const orgBCheck = await client.query('SELECT name FROM organizations WHERE id = $1', [
          orgB.id,
        ]);
        expect(orgBCheck.rows[0].name).toBe(orgB.name);
      },
      { pool },
    );
  });

  it('3. Organization A cannot delete Organization B records', async () => {
    await runInTenantTransaction(
      orgA.id,
      async (client) => {
        const deleteResult = await client.query('DELETE FROM organizations WHERE id = $1', [
          orgB.id,
        ]);
        expect(deleteResult.rowCount).toBe(0);
      },
      { pool },
    );

    // Verify Org B record was not deleted
    await runInTenantTransaction(
      orgB.id,
      async (client) => {
        const orgBCheck = await client.query('SELECT id FROM organizations WHERE id = $1', [
          orgB.id,
        ]);
        expect(orgBCheck.rows).toHaveLength(1);
      },
      { pool },
    );
  });

  it('4. Missing tenant context fails safely (returns 0 records)', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // No tenant context set
      const orgs = await client.query('SELECT * FROM organizations');
      expect(orgs.rows).toHaveLength(0);

      const memberships = await client.query('SELECT * FROM organization_memberships');
      expect(memberships.rows).toHaveLength(0);

      await client.query('COMMIT');
    } finally {
      client.release();
    }
  });

  it('5. Invalid tenant context fails safely', async () => {
    // Malformed tenant UUID throws ValidationError
    await expect(
      runInTenantTransaction('not-a-valid-uuid', async () => {}, { pool }),
    ).rejects.toThrow(ValidationError);

    // Non-existent tenant UUID returns 0 rows safely
    const nonExistentUuid = '00000000-0000-0000-0000-000000000000';
    await runInTenantTransaction(
      nonExistentUuid,
      async (client) => {
        const result = await client.query('SELECT * FROM organizations');
        expect(result.rows).toHaveLength(0);
      },
      { pool },
    );
  });

  it('6. Connection reused from pool cannot retain another tenant context', async () => {
    // Execute tenant A transaction
    await runInTenantTransaction(
      orgA.id,
      async (client) => {
        const result = await client.query(
          "SELECT current_setting('app.current_tenant_id', true) as tid",
        );
        expect(result.rows[0].tid).toBe(orgA.id);
      },
      { pool },
    );

    // Acquire client directly from pool to simulate next HTTP request reuse
    const client = await pool.connect();
    try {
      const sessionResult = await client.query(
        "SELECT NULLIF(current_setting('app.current_tenant_id', true), '') as tid",
      );
      // Confirms session state was wiped by RESET ALL in finally
      expect(sessionResult.rows[0].tid).toBeNull();

      // Querying without setting context yields zero rows
      const dataCheck = await client.query('SELECT * FROM organizations');
      expect(dataCheck.rows).toHaveLength(0);
    } finally {
      client.release();
    }
  });

  it('7. Unauthorized membership cannot access an organization', async () => {
    const memberRepo = new PostgresMembershipRepository();
    const middleware = new TenantContextMiddleware(memberRepo, pool);

    // User A attempts to access Org B
    const request = {
      headers: { 'x-organization-id': orgB.id },
      user: { id: userA.id, email: userA.email },
    };

    await expect(middleware.resolveTenantContext(request)).rejects.toThrow(ForbiddenError);
  });

  it('8. Database tables enforce FORCE ROW LEVEL SECURITY', async () => {
    const client = await pool.connect();
    try {
      const res = await client.query(`
        SELECT relname, relrowsecurity, relforcerowsecurity
        FROM pg_class
        WHERE relname IN ('organizations', 'organization_memberships', 'membership_roles', 'roles');
      `);

      expect(res.rows.length).toBe(4);
      for (const row of res.rows) {
        expect(row.relrowsecurity).toBe(true);
        expect(row.relforcerowsecurity).toBe(true);
      }
    } finally {
      client.release();
    }
  });
});
