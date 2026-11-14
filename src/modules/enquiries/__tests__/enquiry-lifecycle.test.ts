import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createEnquiryTestContext, EnquiryTestContext } from './enquiry-test-helpers';

describe('Technical Enquiry Lifecycle & State Machine Integration', () => {
  let pool: Pool;
  let ctx: EnquiryTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createEnquiryTestContext(pool, 'lifecycle');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates an enquiry in RECEIVED state with structured requirements', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      contactId: ctx.contact.id,
      leadId: ctx.lead.id,
      title: 'SCADA & PLC Migration for Automotive Line 4',
      applicationType: 'SCADA_MIGRATION',
      priority: 'HIGH',
      salesOwnerId: ctx.membershipId,
      technicalReviewerId: ctx.membershipId,
      plantSiteInfo: {
        plantName: 'Detroit Assembly Plant',
        ambientTemperature: '35C max',
      },
    });

    expect(enquiry.id).toBeDefined();
    expect(enquiry.status).toBe('RECEIVED');
    expect(enquiry.priority).toBe('HIGH');
    expect(enquiry.customerId).toBe(ctx.customer.id);

    // Add structured requirements
    const req1 = await ctx.enquiries.requirementService.addRequirement(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      {
        title: 'PLC IO Count',
        technicalParameter: 'Digital Inputs / Outputs',
        requiredValue: '256 DI, 128 DO',
        unit: 'channels',
        dataType: 'STRING',
        isMandatory: true,
      },
    );

    const req2 = await ctx.enquiries.requirementService.addRequirement(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      {
        title: 'Communication Protocol',
        technicalParameter: 'Fieldbus Protocol',
        requiredValue: 'PROFINET RT / Modbus TCP',
        dataType: 'STRING',
        isMandatory: true,
      },
    );

    expect(req1.id).toBeDefined();
    expect(req2.id).toBeDefined();

    const requirements = await ctx.enquiries.requirementService.listRequirements(
      ctx.org.id,
      enquiry.id,
    );
    expect(requirements.length).toBe(2);
    const plcReq = requirements.find((r) => r.title === 'PLC IO Count');
    expect(plcReq).toBeDefined();
    expect(plcReq!.isMandatory).toBe(true);
    expect(plcReq!.technicalParameter).toBe('Digital Inputs / Outputs');
  });

  it('enforces that QUOTATION_READY requires an accepted technical review', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'Robotic Pick and Place Cell',
      priority: 'MEDIUM',
    });

    // Attempting direct jump to QUOTATION_READY from RECEIVED must fail
    await expect(
      ctx.enquiries.enquiryService.transitionStatus(ctx.org.id, ctx.user.id, enquiry.id, {
        status: 'QUOTATION_READY',
      }),
    ).rejects.toThrow(/Invalid enquiry status transition/);

    // Submit for review -> transitions to UNDER_REVIEW
    const initialReview = await ctx.enquiries.reviewService.submitForReview(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      ctx.membershipId,
    );
    expect(initialReview.reviewStatus).toBe('IN_PROGRESS');

    const underReviewEnquiry = await ctx.enquiries.enquiryService.getEnquiry(
      ctx.org.id,
      enquiry.id,
    );
    expect(underReviewEnquiry.status).toBe('UNDER_REVIEW');

    // Attempting QUOTATION_READY directly from UNDER_REVIEW must fail
    await expect(
      ctx.enquiries.enquiryService.transitionStatus(ctx.org.id, ctx.user.id, enquiry.id, {
        status: 'QUOTATION_READY',
      }),
    ).rejects.toThrow(/Invalid enquiry status transition/);

    // Complete review with ACCEPTED outcome
    const completedReview = await ctx.enquiries.reviewService.recordReviewOutcome(
      ctx.org.id,
      ctx.user.id,
      initialReview.id,
      {
        reviewStatus: 'ACCEPTED',
        outcome: 'ACCEPTED',
        feasibilityAssessment: 'FEASIBLE',
        technicalObservations: 'Rockwell GuardLogix architecture is standard and fully feasible.',
      },
    );
    expect(completedReview.outcome).toBe('ACCEPTED');

    // Enquiry status is now TECHNICALLY_ACCEPTED
    const acceptedEnquiry = await ctx.enquiries.enquiryService.getEnquiry(ctx.org.id, enquiry.id);
    expect(acceptedEnquiry.status).toBe('TECHNICALLY_ACCEPTED');

    // Now transition to QUOTATION_READY succeeds
    const quotationReady = await ctx.enquiries.enquiryService.transitionStatus(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      { status: 'QUOTATION_READY' },
    );
    expect(quotationReady.status).toBe('QUOTATION_READY');
  });

  it('enforces rejection reason when transitioning to TECHNICALLY_REJECTED', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'Explosion Proof Batch Reactor Automation',
      priority: 'URGENT',
    });

    await ctx.enquiries.enquiryService.transitionStatus(ctx.org.id, ctx.user.id, enquiry.id, {
      status: 'UNDER_REVIEW',
    });

    // Rejection without reason must fail
    await expect(
      ctx.enquiries.enquiryService.transitionStatus(ctx.org.id, ctx.user.id, enquiry.id, {
        status: 'TECHNICALLY_REJECTED',
      }),
    ).rejects.toThrow(/rejection reason is required/i);

    // Rejection with reason succeeds
    const rejected = await ctx.enquiries.enquiryService.transitionStatus(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      {
        status: 'TECHNICALLY_REJECTED',
        rejectionReason: 'Zone 0 ATEX certification requirements exceed capabilities.',
      },
    );
    expect(rejected.status).toBe('TECHNICALLY_REJECTED');
    expect(rejected.rejectionReason).toContain('ATEX certification');
  });

  it('allows holding and resuming enquiry lifecycle', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'Plant Water Treatment SCADA',
    });

    const onHold = await ctx.enquiries.enquiryService.transitionStatus(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      { status: 'ON_HOLD' },
    );
    expect(onHold.status).toBe('ON_HOLD');

    const resumed = await ctx.enquiries.enquiryService.transitionStatus(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      { status: 'UNDER_REVIEW' },
    );
    expect(resumed.status).toBe('UNDER_REVIEW');
  });
});
