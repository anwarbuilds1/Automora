import { Pool } from 'pg';
import { getDatabasePool } from '../../../shared/infrastructure/database/connection-pool';
import {
  createOrganizationModule,
  UserProfile,
  Organization,
  OrganizationModule,
} from '../../organization';
import { createCrmModule, CrmModule, Customer, Contact, Lead } from '../../crm';
import { createEnquiriesModule, EnquiriesModule } from '../index';

export const TEST_DATABASE_URL =
  process.env.DATABASE_TEST_URL ||
  'postgres://automora_app:automora_pass@localhost:5432/automora_test';

export function getTestPool(): Pool {
  return getDatabasePool(TEST_DATABASE_URL);
}

export interface EnquiryTestContext {
  org: Organization;
  user: UserProfile;
  membershipId: string;
  crm: CrmModule;
  enquiries: EnquiriesModule;
  customer: Customer;
  contact: Contact;
  lead: Lead;
  pool: Pool;
  orgModule: OrganizationModule;
}

export async function createEnquiryTestContext(
  pool: Pool,
  prefix: string,
): Promise<EnquiryTestContext> {
  const orgModule = createOrganizationModule({ pool, bcryptRounds: 4 });
  const crm = createCrmModule({ pool });
  const enquiries = createEnquiriesModule({ pool, crmModule: crm });

  const random = Math.floor(Math.random() * 1000000);
  const cleanPrefix = prefix.replace(/_/g, '-').toLowerCase();
  const email = `${cleanPrefix}-${random}@example.com`;

  const auth = await orgModule.authService.register({
    email,
    password: 'SecurePassword123!',
    firstName: 'Enquiry',
    lastName: 'Tester',
  });

  const { organization, membership } = await orgModule.organizationService.createOrganization(
    auth.user.id,
    {
      name: `Test Org ${cleanPrefix} ${random}`,
      slug: `${cleanPrefix}-${random}`,
      currency: 'USD',
      settings: {},
    },
  );

  const customer = await crm.customerService.createCustomer(organization.id, auth.user.id, {
    name: `Industrial Systems ${random} Ltd`,
    customerType: 'END_USER',
    status: 'ACTIVE',
    industry: 'MANUFACTURING',
    billingAddress: {},
    shippingAddress: {},
  });

  const contact = await crm.contactService.addContact(organization.id, auth.user.id, customer.id, {
    firstName: 'Dev',
    lastName: 'Lead',
    email: `contact-${random}@industrial.com`,
    isPrimary: true,
  });

  const lead = await crm.leadService.createLead(organization.id, auth.user.id, {
    title: `PLC Automation ${random}`,
    customerId: customer.id,
    contactId: contact.id,
    assignedTo: membership.id,
    currency: 'USD',
    source: 'MANUAL',
    priority: 'MEDIUM',
  });

  return {
    org: organization,
    user: auth.user,
    membershipId: membership.id,
    crm,
    enquiries,
    customer,
    contact,
    lead,
    pool,
    orgModule,
  };
}
