import { Pool } from 'pg';
import { getDatabasePool } from '../../../shared/infrastructure/database/connection-pool';
import { createOrganizationModule, UserProfile, Organization } from '../../organization';
import { createCatalogModule, CatalogModule } from '../index';

export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export interface CatalogTestContext {
  organization: Organization;
  user: UserProfile;
  membershipId: string;
  catalog: CatalogModule;
  pool: Pool;
}

export async function createCatalogTestContext(
  pool: Pool,
  prefix: string,
): Promise<CatalogTestContext> {
  const orgModule = createOrganizationModule({ pool, bcryptRounds: 4 });
  const catalog = createCatalogModule({ pool });

  const random = Math.floor(Math.random() * 1000000);
  const cleanPrefix = prefix.replace(/_/g, '-').toLowerCase();
  const email = `${cleanPrefix}-${random}@example.com`;

  const auth = await orgModule.authService.register({
    email,
    password: 'SecurePassword123!',
    firstName: 'Catalog',
    lastName: 'Tester',
  });

  const { organization, membership } = await orgModule.organizationService.createOrganization(
    auth.user.id,
    {
      name: `Catalog Org ${cleanPrefix} ${random}`,
      slug: `${cleanPrefix}-${random}`,
      currency: 'USD',
      settings: {},
    },
  );

  return {
    organization,
    user: auth.user,
    membershipId: membership.id,
    catalog,
    pool,
  };
}
