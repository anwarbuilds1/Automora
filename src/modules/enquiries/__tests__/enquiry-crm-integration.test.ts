import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { getTestPool, createEnquiryTestContext, EnquiryTestContext } from './enquiry-test-helpers';
import { NotFoundError } from '../../../shared/errors/not-found-error';
import { ValidationError } from '../../../shared/errors/validation-error';

describe('Technical Enquiry & CRM Module Integration', () => {
  let pool: Pool;
  let ctxA: EnquiryTestContext;
  let ctxB: EnquiryTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctxA = await createEnquiryTestContext(pool, 'crm_int_a');
    ctxB = await createEnquiryTestContext(pool, 'crm_int_b');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('successfully creates enquiry linked to valid customer, contact, and lead', async () => {
    const enquiry = await ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
      customerId: ctxA.customer.id,
      contactId: ctxA.contact.id,
      leadId: ctxA.lead.id,
      title: 'Complete Packaging Line Automation',
      priority: 'HIGH',
    });

    expect(enquiry.id).toBeDefined();
    expect(enquiry.customerId).toBe(ctxA.customer.id);
    expect(enquiry.contactId).toBe(ctxA.contact.id);
    expect(enquiry.leadId).toBe(ctxA.lead.id);

    const fetched = await ctxA.enquiries.enquiryService.getEnquiry(ctxA.org.id, enquiry.id);
    expect(fetched.customerId).toBe(ctxA.customer.id);
  });

  it('rejects enquiry creation if customer does not exist in tenant', async () => {
    const nonExistentCustomerId = randomUUID();

    await expect(
      ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
        customerId: nonExistentCustomerId,
        title: 'Orphaned Enquiry Attempt',
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it('rejects enquiry creation if contact belongs to a different customer in the same tenant', async () => {
    // Create customer 2 in Org A
    const customer2 = await ctxA.crm.customerService.createCustomer(ctxA.org.id, ctxA.user.id, {
      name: 'Second Automation Corp',
      customerType: 'OEM',
    });

    // ctxA.contact belongs to ctxA.customer, not customer2
    await expect(
      ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
        customerId: customer2.id,
        contactId: ctxA.contact.id,
        title: 'Mismatched Customer and Contact Enquiry',
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('rejects enquiry creation when referencing customer from another tenant (cross-tenant leakage)', async () => {
    // ctxA attempts to reference ctxB.customer
    await expect(
      ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
        customerId: ctxB.customer.id,
        title: 'Cross-Tenant Customer Reference Attempt',
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it('rejects enquiry creation when referencing contact from another tenant', async () => {
    // ctxA attempts to use ctxB.contact with its own customer
    await expect(
      ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
        customerId: ctxA.customer.id,
        contactId: ctxB.contact.id,
        title: 'Cross-Tenant Contact Reference Attempt',
      }),
    ).rejects.toThrow(NotFoundError);
  });
});
