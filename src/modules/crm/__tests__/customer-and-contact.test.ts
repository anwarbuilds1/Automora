import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCrmTestContext, CrmTestContext } from './crm-test-helpers';
import { ConflictError } from '../../../shared/errors/conflict-error';
import { NotFoundError } from '../../../shared/errors/not-found-error';

describe('CRM Foundation: Customers and Contacts', () => {
  let pool: Pool;
  let ctx: CrmTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createCrmTestContext(pool, 'cust_test');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. creates customer account with commercial details and addresses', async () => {
    const customer = await ctx.crm.customerService.createCustomer(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Siemens Industrial Automation Ltd',
        code: 'SIEM-001',
        customerType: 'OEM',
        industry: 'AUTOMOTIVE',
        gstin: '27AAACS1234A1Z1',
        pan: 'AAACS1234A',
        billingAddress: {
          street: '100 Factory Rd',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411001',
          country: 'India',
        },
        shippingAddress: {
          street: 'Plant 4, MIDC Bhosari',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411026',
          country: 'India',
        },
        notes: 'Strategic OEM account for PLC/SCADA projects',
      },
    );

    expect(customer.id).toBeDefined();
    expect(customer.organizationId).toBe(ctx.organization.id);
    expect(customer.name).toBe('Siemens Industrial Automation Ltd');
    expect(customer.code).toBe('SIEM-001');
    expect(customer.customerType).toBe('OEM');
    expect(customer.billingAddress.city).toBe('Pune');
    expect(customer.status).toBe('ACTIVE');

    const fetched = await ctx.crm.customerService.getCustomer(ctx.organization.id, customer.id);
    expect(fetched.customer.id).toBe(customer.id);
    expect(fetched.contacts).toHaveLength(0);
  });

  it('2. enforces unique customer code within the same organization', async () => {
    await expect(
      ctx.crm.customerService.createCustomer(ctx.organization.id, ctx.user.id, {
        name: 'Duplicate Siemens Entry',
        code: 'SIEM-001',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('3. allows duplicate customer code across different organizations', async () => {
    const ctx2 = await createCrmTestContext(pool, 'cust_test2');
    const cust2 = await ctx2.crm.customerService.createCustomer(
      ctx2.organization.id,
      ctx2.user.id,
      {
        name: 'Another Tenant Siemens',
        code: 'SIEM-001',
      },
    );
    expect(cust2.id).toBeDefined();
    expect(cust2.organizationId).toBe(ctx2.organization.id);
    expect(cust2.code).toBe('SIEM-001');
  });

  it('4. updates customer details and detects code collisions', async () => {
    const c1 = await ctx.crm.customerService.createCustomer(ctx.organization.id, ctx.user.id, {
      name: 'Customer One',
      code: 'CODE-AAA',
    });
    const c2 = await ctx.crm.customerService.createCustomer(ctx.organization.id, ctx.user.id, {
      name: 'Customer Two',
      code: 'CODE-BBB',
    });

    const updated = await ctx.crm.customerService.updateCustomer(
      ctx.organization.id,
      ctx.user.id,
      c1.id,
      { name: 'Customer One Updated', industry: 'PHARMACEUTICAL' },
    );
    expect(updated.name).toBe('Customer One Updated');
    expect(updated.industry).toBe('PHARMACEUTICAL');

    await expect(
      ctx.crm.customerService.updateCustomer(ctx.organization.id, ctx.user.id, c2.id, {
        code: 'CODE-AAA',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('5. soft deletes customer and excludes from normal retrieval', async () => {
    const toDelete = await ctx.crm.customerService.createCustomer(
      ctx.organization.id,
      ctx.user.id,
      { name: 'Temporary Customer', code: 'TEMP-001' },
    );

    await ctx.crm.customerService.deleteCustomer(ctx.organization.id, ctx.user.id, toDelete.id);

    await expect(
      ctx.crm.customerService.getCustomer(ctx.organization.id, toDelete.id),
    ).rejects.toThrow(NotFoundError);

    const list = await ctx.crm.customerService.listCustomers(ctx.organization.id, {
      search: 'TEMP-001',
    });
    expect(list.items.find((c) => c.id === toDelete.id)).toBeUndefined();
  });

  it('6. manages customer contacts and ensures primary contact uniqueness', async () => {
    const customer = await ctx.crm.customerService.createCustomer(
      ctx.organization.id,
      ctx.user.id,
      { name: 'Tata Steel Processing Ltd' },
    );

    const contact1 = await ctx.crm.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      customer.id,
      {
        firstName: 'Rajesh',
        lastName: 'Sharma',
        designation: 'Procurement Manager',
        department: 'Purchase',
        email: 'rajesh.sharma@tatasteel.com',
        phone: '+91 9820011223',
        isPrimary: true,
      },
    );
    expect(contact1.isPrimary).toBe(true);

    const contact2 = await ctx.crm.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      customer.id,
      {
        firstName: 'Anil',
        lastName: 'Patel',
        designation: 'Chief Electrical Engineer',
        department: 'Engineering',
        email: 'anil.patel@tatasteel.com',
        isPrimary: true,
      },
    );
    expect(contact2.isPrimary).toBe(true);

    const refreshed = await ctx.crm.customerService.getCustomer(ctx.organization.id, customer.id);
    expect(refreshed.contacts).toHaveLength(2);

    const c1Refreshed = refreshed.contacts.find((c) => c.id === contact1.id);
    const c2Refreshed = refreshed.contacts.find((c) => c.id === contact2.id);
    expect(c1Refreshed?.isPrimary).toBe(false);
    expect(c2Refreshed?.isPrimary).toBe(true);
  });
});
