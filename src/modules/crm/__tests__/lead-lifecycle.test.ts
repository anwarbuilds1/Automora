import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { getTestPool, createCrmTestContext, CrmTestContext } from './crm-test-helpers';
import { ValidationError } from '../../../shared/errors/validation-error';
import { DomainError } from '../../../shared/errors/domain-error';

describe('CRM Foundation: Lead Lifecycle & State Machine', () => {
  let pool: Pool;
  let ctx: CrmTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createCrmTestContext(pool, 'lead_test');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. creates sales lead in NEW status with estimated value', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'PLC & SCADA Upgrade for Plant 2',
      source: 'WEBSITE',
      companyName: 'Mahindra Heavy Auto',
      contactName: 'Suresh Patil',
      contactEmail: 'suresh@mahindra.example.com',
      contactPhone: '+91 9988776655',
      description: 'Replace legacy S7-300 with S7-1500 redundant PLC',
      requirements: '24V DC I/O panels, Profinet fiber ring, WinCC SCADA',
      priority: 'HIGH',
      estimatedValue: 45000,
      currency: 'USD',
      assignedTo: ctx.membershipId,
    });

    expect(lead.id).toBeDefined();
    expect(lead.status).toBe('NEW');
    expect(lead.priority).toBe('HIGH');
    expect(lead.estimatedValue).toBe(45000);
    expect(lead.assignedTo).toBe(ctx.membershipId);
  });

  it('2. rejects assigning lead to non-existent or foreign membership', async () => {
    const fakeMembershipId = randomUUID();
    await expect(
      ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
        title: 'Invalid Assignment Lead',
        assignedTo: fakeMembershipId,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('3. advances lead through valid lifecycle stages', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'Water Treatment Instrumentation Skid',
      priority: 'MEDIUM',
    });
    expect(lead.status).toBe('NEW');

    // NEW -> CONTACTED
    const contacted = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      { status: 'CONTACTED' },
    );
    expect(contacted.status).toBe('CONTACTED');

    // CONTACTED -> NURTURING
    const nurturing = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      { status: 'NURTURING' },
    );
    expect(nurturing.status).toBe('NURTURING');

    // NURTURING -> CONTACTED
    const recontacted = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      { status: 'CONTACTED' },
    );
    expect(recontacted.status).toBe('CONTACTED');

    // CONTACTED -> QUALIFIED
    const qualified = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      { status: 'QUALIFIED' },
    );
    expect(qualified.status).toBe('QUALIFIED');

    // QUALIFIED -> CONVERTED
    const converted = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      { status: 'CONVERTED' },
    );
    expect(converted.status).toBe('CONVERTED');
    expect(converted.convertedAt).toBeDefined();
  });

  it('4. strictly requires lostReason when transitioning to DISQUALIFIED', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'Competitor Inquiry',
    });

    // Attempt without lostReason
    await expect(
      ctx.crm.leadService.transitionStatus(ctx.organization.id, ctx.user.id, lead.id, {
        status: 'DISQUALIFIED',
      }),
    ).rejects.toThrow(DomainError);

    // Transition with non-empty lostReason
    const disqualified = await ctx.crm.leadService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      {
        status: 'DISQUALIFIED',
        lostReason: 'Price point rejected; opted for low-cost grey market',
      },
    );
    expect(disqualified.status).toBe('DISQUALIFIED');
    expect(disqualified.lostReason).toContain('Price point rejected');
    expect(disqualified.disqualifiedAt).toBeDefined();
  });

  it('5. rejects invalid transition shortcuts', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'Shortcut Attempt Lead',
    });

    // Cannot jump from NEW to CONVERTED directly without contact and qualification
    await expect(
      ctx.crm.leadService.transitionStatus(ctx.organization.id, ctx.user.id, lead.id, {
        status: 'CONVERTED',
      }),
    ).rejects.toThrow(DomainError);
  });

  it('6. schedules and completes follow-ups with recorded outcome', async () => {
    const lead = await ctx.crm.leadService.createLead(ctx.organization.id, ctx.user.id, {
      title: 'Pharma Cleanroom HVAC Control Panel',
    });

    const scheduledDate = new Date(Date.now() + 86400000 * 2);
    const followUp = await ctx.crm.followUpService.scheduleFollowUp(
      ctx.organization.id,
      ctx.user.id,
      lead.id,
      {
        scheduledAt: scheduledDate,
        followUpType: 'SITE_VISIT',
        notes: 'Inspect existing panel dimensions and cable entry routes',
      },
    );
    expect(followUp.status).toBe('PENDING');
    expect(followUp.followUpType).toBe('SITE_VISIT');

    const completed = await ctx.crm.followUpService.completeFollowUp(
      ctx.organization.id,
      ctx.user.id,
      followUp.id,
      {
        outcome: 'Site visit completed. Panel requires bottom cable entry with IP65 gland plates.',
      },
    );
    expect(completed.status).toBe('COMPLETED');
    expect(completed.outcome).toContain('bottom cable entry');
    expect(completed.completedAt).toBeDefined();
  });
});
