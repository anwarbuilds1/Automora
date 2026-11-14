import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';

describe('Quotation & Enquiry Hand-off Preconditions', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'quote_enq_pre');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. rejects quotation creation if enquiry is not QUOTATION_READY', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(
      ctx.organization.id,
      ctx.user.id,
      {
        customerId,
        contactId,
        source: 'DIRECT',
        title: 'Draft Scada RFQ',
        priority: 'MEDIUM',
        receivedDate: new Date().toISOString(),
      },
    );

    await expect(
      ctx.quotations.quotationEnquiryService.createQuotationFromEnquiry(
        ctx.organization.id,
        ctx.user.id,
        {
          enquiryId: enquiry.id,
          quotationNumber: `AZ-Q-ENQ-${Math.floor(Math.random() * 100000)}`,
        },
      ),
    ).rejects.toThrow(/Cannot quote an enquiry that is not QUOTATION_READY/);
  });

  it('2. rejects quotation creation if technical review is not ACCEPTED', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(
      ctx.organization.id,
      ctx.user.id,
      {
        customerId,
        contactId,
        source: 'DIRECT',
        title: 'Feasibility Review RFQ',
        priority: 'HIGH',
        receivedDate: new Date().toISOString(),
      },
    );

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
        outcome: 'CLARIFICATION_REQUESTED',
      },
    );

    await expect(
      ctx.quotations.quotationEnquiryService.createQuotationFromEnquiry(
        ctx.organization.id,
        ctx.user.id,
        {
          enquiryId: enquiry.id,
          quotationNumber: `AZ-Q-ENQ-${Math.floor(Math.random() * 100000)}`,
        },
      ),
    ).rejects.toThrow();
  });

  it('3. rejects quotation creation if customer is not ACTIVE', async () => {
    const inactiveCust = await ctx.crm.customerService.createCustomer(
      ctx.organization.id,
      ctx.user.id,
      {
        name: 'Inactive Client Corp',
        industry: 'Chemicals',
        customerType: 'END_USER',
        status: 'INACTIVE',
        billingAddress: {
          street: '123 Chem St',
          city: 'Midland',
          state: 'MI',
          postalCode: '48640',
          country: 'USA',
        },
        shippingAddress: {},
      },
    );
    const inactiveContact = await ctx.crm.contactService.addContact(
      ctx.organization.id,
      ctx.user.id,
      inactiveCust.id,
      {
        firstName: 'Inactive',
        lastName: 'User',
        email: 'inactive@chem.com',
        isPrimary: true,
      },
    );

    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(
      ctx.organization.id,
      ctx.user.id,
      {
        customerId: inactiveCust.id,
        contactId: inactiveContact.id,
        source: 'DIRECT',
        title: 'Inactive Client RFQ',
        priority: 'MEDIUM',
        receivedDate: new Date().toISOString(),
      },
    );

    await expect(
      ctx.quotations.quotationEnquiryService.createQuotationFromEnquiry(
        ctx.organization.id,
        ctx.user.id,
        {
          enquiryId: enquiry.id,
          quotationNumber: `AZ-Q-ENQ-${Math.floor(Math.random() * 100000)}`,
        },
      ),
    ).rejects.toThrow(/Cannot quote for INACTIVE or BLOCKED customer/);
  });
});
