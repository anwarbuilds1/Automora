import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation & Enquiry Hand-off Scope Snapshot', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_enq_snap');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('4. initializes quotation and deep-freezes technical scope snapshot from accepted enquiry', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(
      ctx.organization.id,
      ctx.user.id,
      {
        customerId,
        contactId,
        source: 'DIRECT',
        title: 'Full Ready Turnkey Project',
        priority: 'HIGH',
        receivedDate: new Date().toISOString(),
      },
    );

    // Add mandatory feasible requirement
    await ctx.enquiries.requirementService.addRequirement(
      ctx.organization.id,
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

    // Technical evaluation & accept
    const review = await ctx.enquiries.reviewService.submitForReview(
      ctx.organization.id,
      ctx.user.id,
      enquiry.id,
      ctx.membershipId,
    );
    await ctx.enquiries.reviewService.recordReviewOutcome(
      ctx.organization.id,
      ctx.user.id,
      review.id,
      {
        feasibilityAssessment: 'FEASIBLE',
        outcome: 'ACCEPTED',
      },
    );

    await ctx.enquiries.enquiryService.transitionStatus(
      ctx.organization.id,
      ctx.user.id,
      enquiry.id,
      { status: 'QUOTATION_READY' },
    );

    // Initialize Quotation
    const quoteNum = `AZ-Q-2026-${Math.floor(Math.random() * 100000)}`;
    const { quotation, version } =
      await ctx.quotations.quotationEnquiryService.createQuotationFromEnquiry(
        ctx.organization.id,
        ctx.user.id,
        {
          enquiryId: enquiry.id,
          quotationNumber: quoteNum,
          currency: 'USD',
          targetGrossMarginPercent: '28.00',
          pricingMode: 'MARGIN_DRIVEN',
        },
      );

    expect(quotation.quotationNumber).toBe(quoteNum);
    expect(quotation.enquiryId).toBe(enquiry.id);
    expect(quotation.customerId).toBe(customerId);
    expect(quotation.contactId).toBe(contactId);

    // Verify deep technical scope snapshot
    const scope = version.technicalScopeSnapshot as Record<string, any>;
    expect(scope.sourceEnquiryId).toBe(enquiry.id);
    expect(scope.sourceEnquiryNumber).toBe(enquiry.enquiryNumber);
    expect(scope.specifications.length).toBe(1);
    expect(scope.specifications[0].title).toBe('PLC IO Count');
    expect(scope.specifications[0].requiredValue).toBe('256 DI, 128 DO');

    // Add another requirement to live enquiry after quotation creation (enquiry drift simulation)
    await ctx.enquiries.requirementService.addRequirement(
      ctx.organization.id,
      ctx.user.id,
      enquiry.id,
      {
        title: 'HMI Screen Size',
        technicalParameter: 'Display Size',
        requiredValue: '15 inch',
        dataType: 'STRING',
        isMandatory: false,
      },
    );

    // Verify quotation snapshot is frozen and retains only the original quoted specification
    const fetchedVersion = await ctx.quotations.versionController.getVersion(
      {
        tenant: {
          id: ctx.organization.id,
          roles: ['ORG_ADMIN'],
          permissions: [],
        },
      } as any,
      quotation.id,
      0,
    );
    const frozenScope = (fetchedVersion.data as any).version.technicalScopeSnapshot as Record<
      string,
      any
    >;
    expect(frozenScope.specifications.length).toBe(1);
    expect(frozenScope.specifications[0].title).toBe('PLC IO Count');
  });
});
