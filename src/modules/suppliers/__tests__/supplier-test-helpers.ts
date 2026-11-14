import { Pool } from 'pg';
import { getDatabasePool } from '../../../shared/infrastructure/database/connection-pool';
import { createOrganizationModule, UserProfile, Organization } from '../../organization';
import { createCatalogModule, CatalogModule } from '../../catalog';
import { createSuppliersModule, SuppliersModule } from '../index';

export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export interface SupplierTestContext {
  organization: Organization;
  user: UserProfile;
  membershipId: string;
  suppliers: SuppliersModule;
  catalog: CatalogModule;
  pool: Pool;
}

export async function createSupplierTestContext(
  pool: Pool,
  prefix: string,
): Promise<SupplierTestContext> {
  const orgModule = createOrganizationModule({ pool, bcryptRounds: 4 });
  const catalog = createCatalogModule({ pool });
  const suppliers = createSuppliersModule({ pool });

  const random = Math.floor(Math.random() * 1000000);
  const cleanPrefix = prefix.replace(/_/g, '-').toLowerCase();
  const email = `${cleanPrefix}-${random}@example.com`;

  const auth = await orgModule.authService.register({
    email,
    password: 'SecurePassword123!',
    firstName: 'Supplier',
    lastName: 'Tester',
  });

  const { organization, membership } = await orgModule.organizationService.createOrganization(
    auth.user.id,
    {
      name: `Supplier Org ${cleanPrefix} ${random}`,
      slug: `${cleanPrefix}-${random}`,
      currency: 'USD',
      settings: {},
    },
  );

  return {
    organization,
    user: auth.user,
    membershipId: membership.id,
    suppliers,
    catalog,
    pool,
  };
}
