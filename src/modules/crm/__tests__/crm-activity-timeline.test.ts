import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createCrmTestContext, CrmTestContext } from './crm-test-helpers';
import { TenantRequest } from '../../organization';

describe('CRM Foundation: Activity Timeline & Controller RBAC', () => {
  let pool: Pool;
  let ctx: CrmTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createCrmTestContext(pool, 'act_test');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. logs immutable audit entries across lead and customer lifecycle', async () => {
    const customer = await ctx.crm.customerService.createCustomer(
      ctx.organization.id,
      ctx.user.id,
      { name: 'ABB Power Grids India' },
    );

    const contact = await ctx.crm.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      customer.id,
      { firstName: 'Vikas', lastName: 'Gupta', email: 'vikas.gupta@abb.com' },
    );

    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'ABB Substation RTU Automation',
      customerId: customer.id,
      contactId: contact.id,
    });

    await ctx.crm.leadService.transitionStatus(ctx.organization.id, ctx.user.id, lead.id, {
      status: 'CONTACTED',
    });

    // Inspect organization timeline
    const timeline = await ctx.crm.activityService.getTimeline(ctx.organization.id, 20);
    expect(timeline.length).toBeGreaterThanOrEqual(4);

    const types = timeline.map((a) => a.activityType);
    expect(types).toContain('lead:status_changed');
    expect(types).toContain('lead:created');
    expect(types).toContain('contact:added');
    expect(types).toContain('customer:created');

    // All events are attributed to the actor
    for (const item of timeline) {
      expect(item.actorId).toBe(ctx.user.id);
      expect(item.organizationId).toBe(ctx.organization.id);
    }
  });

  it('2. filters activities by specific entity', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'Schneider Electric Variable Frequency Drive',
    });

    await ctx.crm.leadService.assignLead(ctx.organization.id, ctx.user.id, lead.id, {
      assignedTo: ctx.membershipId,
    });

    const leadTimeline = await ctx.crm.activityService.getEntityTimeline(
      ctx.organization.id,
      'LEAD',
      lead.id,
    );

    expect(leadTimeline.length).toBeGreaterThanOrEqual(2);
    expect(leadTimeline[0].activityType).toBe('lead:assigned');
    expect(leadTimeline[1].activityType).toBe('lead:created');
  });

  it('3. enforces RBAC permissions via presentation controllers', async () => {
    // Construct simulated TenantRequest with full ORG_ADMIN privileges
    const adminReq: TenantRequest = {
      headers: { 'x-organization-id': ctx.organization.id },
      user: { id: ctx.user.id, email: ctx.user.email },
      tenant: {
        id: ctx.organization.id,
        roles: ['ORG_ADMIN'],
        permissions: [
          'customer:create',
          'customer:read',
          'lead:create',
          'lead:read',
          'activity:read',
        ],
      },
    };

    const custResponse = await ctx.crm.customerController.createCustomer(adminReq, {
      name: 'Controller Authorized Customer',
    });
    expect(custResponse.success).toBe(true);
    expect(custResponse.data.name).toBe('Controller Authorized Customer');

    // Construct unauthorized simulated request lacking 'customer:delete'
    const restrictedReq: TenantRequest = {
      headers: { 'x-organization-id': ctx.organization.id },
      user: { id: ctx.user.id, email: ctx.user.email },
      tenant: {
        id: ctx.organization.id,
        roles: ['SALES_ENGINEER'],
        permissions: ['customer:read'],
      },
    };

    await expect(
      ctx.crm.customerController.deleteCustomer(restrictedReq, custResponse.data.id),
    ).rejects.toThrow(/Insufficient privileges/);
  });
});
