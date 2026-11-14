import { Pool } from 'pg';
import { getDatabasePool } from '../../../shared/infrastructure/database/connection-pool';
import { createOrganizationModule, Organization, UserProfile } from '../../organization';
import { createCrmModule, CrmModule, Customer } from '../../crm';
import { createEnquiriesModule, EnquiriesModule } from '../../enquiries';
import { createCatalogModule, CatalogModule } from '../../catalog';
import { createSuppliersModule, SuppliersModule } from '../../suppliers';
import { createQuotationsModule, QuotationsModule } from '../index';

export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export interface QuotationTestContext {
  organization: Organization;
  user: UserProfile;
  managerUser: UserProfile;
  membershipId: string;
  crm: CrmModule;
  enquiries: EnquiriesModule;
  catalog: CatalogModule;
  suppliers: SuppliersModule;
  quotations: QuotationsModule;
  pool: Pool;
}

export async function createQuotationTestContext(
  pool: Pool,
  prefix: string,
): Promise<QuotationTestContext> {
  const orgModule = createOrganizationModule({ pool, bcryptRounds: 4 });
  const crm = createCrmModule({ pool });
  const enquiries = createEnquiriesModule({ pool });
  const catalog = createCatalogModule({ pool });
  const suppliers = createSuppliersModule({ pool });
  const quotations = createQuotationsModule({ pool });

  const random = Math.floor(Math.random() * 1000000);
  const cleanPrefix = prefix.replace(/_/g, '-').toLowerCase();
  const email = `${cleanPrefix}-${random}@example.com`;

  const auth = await orgModule.authService.register({
    email,
    password: 'SecurePassword123!',
    firstName: 'Quotation',
    lastName: 'Tester',
  });

  const { organization, membership } = await orgModule.organizationService.createOrganization(
    auth.user.id,
    {
      name: `Quotation Org ${cleanPrefix} ${random}`,
      slug: `${cleanPrefix}-${random}`,
      currency: 'USD',
      settings: {},
    },
  );

  const managerAuth = await orgModule.authService.register({
    email: `mgr-${cleanPrefix}-${random}@example.com`,
    password: 'SecurePassword123!',
    firstName: 'Manager',
    lastName: 'Approver',
  });

  await orgModule.organizationService.addMember(organization.id, {
    userId: managerAuth.user.id,
    roles: ['SALES_MANAGER'],
  });

  return {
    organization,
    user: auth.user,
    managerUser: managerAuth.user,
    membershipId: membership.id,
    crm,
    enquiries,
    catalog,
    suppliers,
    quotations,
    pool,
  };
}

export async function seedCustomerAndContact(
  ctx: QuotationTestContext,
): Promise<{ customer: Customer; contactId: string }> {
  const customer = await ctx.crm.customerService.createCustomer(ctx.organization.id, ctx.user.id, {
    name: 'Industrial Automation Client Corp',
    industry: 'Automotive & Discrete Manufacturing',
    customerType: 'SYSTEM_INTEGRATOR',
    status: 'ACTIVE',
    billingAddress: {
      street: '100 Industrial Parkway',
      city: 'Detroit',
      state: 'MI',
      postalCode: '48201',
      country: 'USA',
    },
    shippingAddress: {},
  });

  const contact = await ctx.crm.contactService.addContact(
    ctx.organization.id,
    ctx.user.id,
    customer.id,
    {
      firstName: 'John',
      lastName: 'Engineer',
      email: `john.eng-${Math.floor(Math.random() * 100000)}@clientcorp.com`,
      isPrimary: true,
    },
  );

  return { customer, contactId: contact.id };
}
