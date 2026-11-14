import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createTestUser, createTestOrganizationWithAdmin } from './test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';
import { BcryptPasswordHasher } from '../infrastructure/auth/bcrypt-password-hasher';
import { JwtTokenService } from '../infrastructure/auth/jwt-token-service';
import { PostgresMembershipRepository } from '../infrastructure/repositories/postgres-membership-repository';
import { PostgresOrganizationRepository } from '../infrastructure/repositories/postgres-organization-repository';
import { PostgresUserRepository } from '../infrastructure/repositories/postgres-user-repository';
import { OrganizationService } from '../application/services/organization-service';
import { TenantContextMiddleware } from '../presentation/middleware/tenant-context-middleware';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { ConflictError } from '../../../shared/errors/conflict-error';
import { UnauthorizedError } from '../../../shared/errors/unauthorized-error';
import { closeDatabasePool } from '../../../shared/infrastructure/database/connection-pool';

describe('Adversarial Security & Exploit Verification', () => {
  let pool: Pool;
  let userA: { id: string; email: string };
  let userB: { id: string; email: string };
  let orgA: { id: string; name: string };
  let orgB: { id: string; name: string };
  let membershipAId: string;
  let membershipBId: string;

  beforeAll(async () => {
    pool = getTestPool();
    userA = await createTestUser(pool, 'adv_a');
    userB = await createTestUser(pool, 'adv_b');

    const createdA = await createTestOrganizationWithAdmin(pool, 'adv-org-a', userA as any);
    const createdB = await createTestOrganizationWithAdmin(pool, 'adv-org-b', userB as any);

    orgA = createdA.organization;
    orgB = createdB.organization;
    membershipAId = createdA.membershipId;
    membershipBId = createdB.membershipId;
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  it('1. Blocks tenant session from injecting a global system role', async () => {
    await expect(
      runInTenantTransaction(
        orgA.id,
        async (client) => {
          await client.query(`
          INSERT INTO roles (organization_id, code, name, is_system)
          VALUES (NULL, 'MALICIOUS_GLOBAL_ROLE', 'Injected Role', true);
        `);
        },
        { pool },
      ),
    ).rejects.toThrow(/violates row-level security policy/i);
  });

  it('2. Blocks cross-tenant role assignment to another tenant membership', async () => {
    await expect(
      runInTenantTransaction(
        orgA.id,
        async (client) => {
          const adminRole = await client.query(
            "SELECT id FROM roles WHERE code = 'ORG_ADMIN' LIMIT 1",
          );
          await client.query(
            `
          INSERT INTO membership_roles (organization_id, membership_id, role_id)
          VALUES ($1, $2, $3);
        `,
            [orgA.id, membershipBId, adminRole.rows[0].id],
          );
        },
        { pool },
      ),
    ).rejects.toThrow(/violates row-level security policy/i);
  });

  it('3. Blocks assigning another tenant private custom role to own member', async () => {
    // Org B creates private custom role
    let orgBCustomRoleId: string;
    await runInTenantTransaction(
      orgB.id,
      async (client) => {
        const res = await client.query(
          `
        INSERT INTO roles (organization_id, code, name, is_system)
        VALUES ($1, 'ORG_B_SECRET_ROLE', 'Secret Role', false)
        RETURNING id;
      `,
          [orgB.id],
        );
        orgBCustomRoleId = res.rows[0].id;
      },
      { pool },
    );

    // Org A attempts to assign Org B's custom role to its own membership
    await expect(
      runInTenantTransaction(
        orgA.id,
        async (client) => {
          await client.query(
            `
          INSERT INTO membership_roles (organization_id, membership_id, role_id)
          VALUES ($1, $2, $3);
        `,
            [orgA.id, membershipAId, orgBCustomRoleId],
          );
        },
        { pool },
      ),
    ).rejects.toThrow(/violates row-level security policy/i);
  });

  it('4. Rejects deactivated user even if token signature and membership are active', async () => {
    const memberRepo = new PostgresMembershipRepository();
    const middleware = new TenantContextMiddleware(memberRepo, pool);

    // Deactivate userA globally in users table
    const client = await pool.connect();
    try {
      await client.query('UPDATE users SET is_active = false WHERE id = $1', [userA.id]);
    } finally {
      client.release();
    }

    const request = {
      headers: { 'x-organization-id': orgA.id },
      user: { id: userA.id, email: userA.email },
    };

    await expect(middleware.resolveTenantContext(request)).rejects.toThrow(ForbiddenError);

    // Restore userA
    const restoreClient = await pool.connect();
    try {
      await restoreClient.query('UPDATE users SET is_active = true WHERE id = $1', [userA.id]);
    } finally {
      restoreClient.release();
    }
  });

  it('5. Rejects access when organization status is SUSPENDED', async () => {
    const memberRepo = new PostgresMembershipRepository();
    const middleware = new TenantContextMiddleware(memberRepo, pool);

    // Suspend orgB within its tenant context
    await runInTenantTransaction(
      orgB.id,
      async (client) => {
        await client.query("UPDATE organizations SET status = 'SUSPENDED' WHERE id = $1", [
          orgB.id,
        ]);
      },
      { pool },
    );

    const request = {
      headers: { 'x-organization-id': orgB.id },
      user: { id: userB.id, email: userB.email },
    };

    await expect(middleware.resolveTenantContext(request)).rejects.toThrow(ForbiddenError);

    // Restore orgB
    await runInTenantTransaction(
      orgB.id,
      async (client) => {
        await client.query("UPDATE organizations SET status = 'ACTIVE' WHERE id = $1", [orgB.id]);
      },
      { pool },
    );
  });

  it('6. Defends against bcrypt 72-byte password truncation attacks', async () => {
    const hasher = new BcryptPasswordHasher(4);
    const basePassword = 'P'.repeat(72);
    const tamperedPassword = basePassword + 'MALICIOUS_TAIL';

    const hash = await hasher.hash(basePassword);
    expect(await hasher.compare(basePassword, hash)).toBe(true);
    // Standard bcrypt would match true; our SHA-256 pre-hashed defense must reject it
    expect(await hasher.compare(tamperedPassword, hash)).toBe(false);
  });

  it('7. Handles concurrent slug collisions with clean ConflictError', async () => {
    const orgRepo = new PostgresOrganizationRepository();
    const memberRepo = new PostgresMembershipRepository();
    const userRepo = new PostgresUserRepository();
    const orgService = new OrganizationService(orgRepo, memberRepo, userRepo, pool);

    const collisionSlug = `collision-slug-${Date.now()}`;
    await orgService.createOrganization(userA.id, {
      name: 'First Registered Org',
      slug: collisionSlug,
      currency: 'USD',
    });

    await expect(
      orgService.createOrganization(userB.id, {
        name: 'Second Conflicting Org',
        slug: collisionSlug,
        currency: 'USD',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('8. Enforces HS256 algorithm pinning and rejects unapproved algorithms', () => {
    const tokenService = new JwtTokenService({ secret: 'adversarial-secret' });
    const forgedNoneAlg = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxMjMifQ.';
    expect(() => tokenService.verifyToken(forgedNoneAlg)).toThrow(UnauthorizedError);
  });
});
