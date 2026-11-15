/**
 * Automora Workers Express Spike - Test Helpers & Fixtures
 */

import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { getDatabasePool } from '../../../src/shared/infrastructure/database/connection-pool';
import { BcryptPasswordHasher } from '../../../src/modules/organization/infrastructure/auth/bcrypt-password-hasher';
import { PostgresUserRepository } from '../../../src/modules/organization/infrastructure/repositories/postgres-user-repository';
import { PostgresOrganizationRepository } from '../../../src/modules/organization/infrastructure/repositories/postgres-organization-repository';
import { PostgresMembershipRepository } from '../../../src/modules/organization/infrastructure/repositories/postgres-membership-repository';
import { User } from '../../../src/modules/organization/domain/entities/user';
import { Organization } from '../../../src/modules/organization/domain/entities/organization';
import {
  QuotationTestContext,
  seedCustomerAndContact,
} from '../../../src/modules/quotations/__tests__/quotation-test-helpers';

export const TEST_JWT_SECRET = 'automora_spike_test_secret_key_32chars';
export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getSpikeTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export function generateTestJwt(
  userId: string,
  email: string,
  options?: { secret?: string; expiresIn?: string },
): string {
  return jwt.sign({ sub: userId, email }, options?.secret ?? TEST_JWT_SECRET, {
    algorithm: 'HS256',
    issuer: 'automora',
    audience: 'automora-api',
    expiresIn: (options?.expiresIn ?? '1h') as jwt.SignOptions['expiresIn'],
  });
}

export async function createSpikeTestUser(pool: Pool, emailPrefix: string): Promise<User> {
  const hasher = new BcryptPasswordHasher(4);
  const userRepo = new PostgresUserRepository();
  const client = await pool.connect();
  try {
    const passwordHash = await hasher.hash('SecurePassword123!');
    const random = Math.floor(Math.random() * 1000000);
    return await userRepo.create(client, {
      email: `${emailPrefix}_${random}@example.com`,
      passwordHash,
      firstName: 'Spike',
      lastName: 'User',
    });
  } finally {
    client.release();
  }
}

export async function createSpikeTestOrgWithRole(
  pool: Pool,
  slugPrefix: string,
  user: User,
  roleCode: string = 'ORG_ADMIN',
): Promise<{ organization: Organization; membershipId: string }> {
  const orgRepo = new PostgresOrganizationRepository();
  const memberRepo = new PostgresMembershipRepository();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const random = Math.floor(Math.random() * 1000000);
    const org = await orgRepo.create(client, {
      name: `Spike Org ${slugPrefix}`,
      slug: `${slugPrefix}-${random}`,
      currency: 'USD',
    });

    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [org.id]);

    const membership = await memberRepo.createMembership(client, org.id, user.id, 'ACTIVE');
    const role = await memberRepo.findRoleByCode(client, roleCode);
    if (role) {
      await memberRepo.assignRole(client, org.id, membership.id, role.id);
    }

    await client.query('COMMIT');
    return { organization: org, membershipId: membership.id };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function seedQuotationForRls(
  ctx: QuotationTestContext,
  numPrefix: string,
): Promise<{ quoteId: string; custId: string; contactId: string }> {
  const seeded = await seedCustomerAndContact(ctx);
  const q = await ctx.quotations.quotationService.createQuotation(
    ctx.organization.id,
    ctx.user.id,
    {
      quotationNumber: `${numPrefix}-${Math.floor(Math.random() * 100000)}`,
      customerId: seeded.customer.id,
      contactId: seeded.contactId,
      currency: 'USD',
      exchangeRate: '1.000000',
      pricingMode: 'MARGIN_DRIVEN',
      taxTreatment: 'EXCLUSIVE',
      targetGrossMarginPercent: '25.00',
      targetMarkupPercent: '33.33',
      validityDays: 30,
    },
  );
  return { quoteId: q.quotation.id, custId: seeded.customer.id, contactId: seeded.contactId };
}
