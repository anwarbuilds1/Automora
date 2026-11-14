import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createTestUser, createTestOrganizationWithAdmin } from './test-helpers';
import {
  runInTenantTransaction,
  runWithoutTenantContext,
} from '../../../shared/infrastructure/database/tenant-transaction';
import { PostgresMembershipRepository } from '../infrastructure/repositories/postgres-membership-repository';
import { PostgresOrganizationRepository } from '../infrastructure/repositories/postgres-organization-repository';
import { TenantContextMiddleware } from '../presentation/middleware/tenant-context-middleware';
import { formatErrorResponse } from '../../../shared/errors/error-formatter';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { closeDatabasePool } from '../../../shared/infrastructure/database/connection-pool';

describe('Deep Security Audit: Roles, Atomicity & Error Sanitization', () => {
  let pool: Pool;
  let testUser: { id: string; email: string };
  let testOrg: { id: string; name: string };
  let membershipId: string;
  let memberRepo: PostgresMembershipRepository;
  let orgRepo: PostgresOrganizationRepository;

  beforeAll(async () => {
    pool = getTestPool();
    memberRepo = new PostgresMembershipRepository();
    orgRepo = new PostgresOrganizationRepository();

    testUser = await createTestUser(pool, 'deep_audit');
    const created = await createTestOrganizationWithAdmin(pool, 'deep-org', testUser as any);
    testOrg = created.organization;
    membershipId = created.membershipId;
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  it('1. Verifies all 8 system roles resolve their catalog permissions', async () => {
    const systemRoles = [
      'ORG_ADMIN',
      'MANAGING_DIRECTOR',
      'SALES_MANAGER',
      'SALES_ENGINEER',
      'ESTIMATION_ENGINEER',
      'PROJECT_MANAGER',
      'FINANCE_CONTROLLER',
      'READ_ONLY_AUDITOR',
    ];

    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        for (const roleCode of systemRoles) {
          const role = await memberRepo.findRoleByCode(client, roleCode);
          expect(role).not.toBeNull();
          expect(role!.isSystem).toBe(true);

          // Assign role to member
          await memberRepo.assignRole(client, testOrg.id, membershipId, role!.id);
          const context = await memberRepo.getRolesAndPermissions(client, testOrg.id, testUser.id);
          expect(context.roles).toContain(roleCode);
          expect(context.permissions.length).toBeGreaterThan(0);

          // Remove role for next iteration
          await memberRepo.removeRole(client, testOrg.id, membershipId, role!.id);
        }
      },
      { pool },
    );
  });

  it('2. Rejects membership when status is INVITED or SUSPENDED', async () => {
    const middleware = new TenantContextMiddleware(memberRepo, pool);
    const req = {
      headers: { 'x-organization-id': testOrg.id },
      user: { id: testUser.id, email: testUser.email },
    };

    // Test INVITED status
    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        await client.query("UPDATE organization_memberships SET status = 'INVITED' WHERE id = $1", [
          membershipId,
        ]);
      },
      { pool },
    );

    await expect(middleware.resolveTenantContext(req)).rejects.toThrow(ForbiddenError);

    // Test SUSPENDED status
    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        await client.query(
          "UPDATE organization_memberships SET status = 'SUSPENDED' WHERE id = $1",
          [membershipId],
        );
      },
      { pool },
    );

    await expect(middleware.resolveTenantContext(req)).rejects.toThrow(ForbiddenError);

    // Restore ACTIVE status
    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        await client.query("UPDATE organization_memberships SET status = 'ACTIVE' WHERE id = $1", [
          membershipId,
        ]);
      },
      { pool },
    );
  });

  it('3. Permission changes take effect immediately without token reissuance', async () => {
    const middleware = new TenantContextMiddleware(memberRepo, pool);
    const staticTokenReq = {
      headers: { 'x-organization-id': testOrg.id },
      user: { id: testUser.id, email: testUser.email },
    };

    // Ensure member has ORG_ADMIN
    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        const adminRole = await memberRepo.findRoleByCode(client, 'ORG_ADMIN');
        await memberRepo.assignRole(client, testOrg.id, membershipId, adminRole!.id);
      },
      { pool },
    );

    // Initially member has ORG_ADMIN
    let context = await middleware.resolveTenantContext(staticTokenReq);
    expect(context.roles).toContain('ORG_ADMIN');

    // Remove ORG_ADMIN and assign SALES_ENGINEER
    await runInTenantTransaction(
      testOrg.id,
      async (client) => {
        const adminRole = await memberRepo.findRoleByCode(client, 'ORG_ADMIN');
        const salesRole = await memberRepo.findRoleByCode(client, 'SALES_ENGINEER');
        await memberRepo.removeRole(client, testOrg.id, membershipId, adminRole!.id);
        await memberRepo.assignRole(client, testOrg.id, membershipId, salesRole!.id);
      },
      { pool },
    );

    // Without changing request or token, context dynamically reflects new role
    context = await middleware.resolveTenantContext(staticTokenReq);
    expect(context.roles).not.toContain('ORG_ADMIN');
    expect(context.roles).toContain('SALES_ENGINEER');
  });

  it('4. Simulates mid-transaction failure and verifies zero orphaned records', async () => {
    const abortedSlug = `aborted-slug-${Date.now()}`;

    // Transaction fails after organization insert
    await expect(
      runWithoutTenantContext(
        async (client) => {
          await orgRepo.create(client, {
            name: 'Aborted Org',
            slug: abortedSlug,
            currency: 'USD',
          });
          throw new Error('Simulated network disconnect mid-onboarding');
        },
        { pool },
      ),
    ).rejects.toThrow('Simulated network disconnect mid-onboarding');

    // Verify zero orphaned organizations exist for this slug
    const client = await pool.connect();
    try {
      const check = await client.query('SELECT count(*) FROM organizations WHERE slug = $1', [
        abortedSlug,
      ]);
      expect(Number(check.rows[0].count)).toBe(0);
    } finally {
      client.release();
    }
  });

  it('5. Error formatter sanitizes unexpected errors in production mode', () => {
    const dbError = new Error('FATAL: connection to 192.168.1.50:5432 failed. User: postgres');
    const sanitized = formatErrorResponse(dbError, true);

    expect(sanitized.statusCode).toBe(500);
    expect(sanitized.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(sanitized.error.message).toBe('An unexpected internal error occurred.');
    expect(sanitized.error.details).toBeUndefined(); // Sensitive credentials masked
  });
});
