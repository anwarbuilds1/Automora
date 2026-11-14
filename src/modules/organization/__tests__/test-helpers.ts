import { Pool } from 'pg';
import { getDatabasePool } from '../../../shared/infrastructure/database/connection-pool';
import { BcryptPasswordHasher } from '../infrastructure/auth/bcrypt-password-hasher';
import { PostgresUserRepository } from '../infrastructure/repositories/postgres-user-repository';
import { PostgresOrganizationRepository } from '../infrastructure/repositories/postgres-organization-repository';
import { PostgresMembershipRepository } from '../infrastructure/repositories/postgres-membership-repository';
import { User } from '../domain/entities/user';
import { Organization } from '../domain/entities/organization';

export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export async function createTestUser(pool: Pool, emailPrefix: string): Promise<User> {
  const hasher = new BcryptPasswordHasher(4); // fast rounds for tests
  const userRepo = new PostgresUserRepository();
  const client = await pool.connect();
  try {
    const passwordHash = await hasher.hash('SecurePassword123!');
    const random = Math.floor(Math.random() * 1000000);
    return await userRepo.create(client, {
      email: `${emailPrefix}_${random}@example.com`,
      passwordHash,
      firstName: 'Test',
      lastName: 'User',
    });
  } finally {
    client.release();
  }
}

export async function createTestOrganizationWithAdmin(
  pool: Pool,
  slugPrefix: string,
  user: User,
): Promise<{ organization: Organization; membershipId: string }> {
  const orgRepo = new PostgresOrganizationRepository();
  const memberRepo = new PostgresMembershipRepository();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const random = Math.floor(Math.random() * 1000000);
    const org = await orgRepo.create(client, {
      name: `Test Org ${slugPrefix}`,
      slug: `${slugPrefix}-${random}`,
      currency: 'USD',
    });

    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [org.id]);

    const membership = await memberRepo.createMembership(client, org.id, user.id, 'ACTIVE');
    const adminRole = await memberRepo.findRoleByCode(client, 'ORG_ADMIN');
    if (adminRole) {
      await memberRepo.assignRole(client, org.id, membership.id, adminRole.id);
    }

    await client.query('COMMIT');
    return { organization: org, membershipId: membership.id };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.query('RESET ALL');
    client.release();
  }
}
