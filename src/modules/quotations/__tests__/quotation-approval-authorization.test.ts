import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  createQuotationTestContext,
  getTestPool,
  QuotationTestContext,
  seedCustomerAndContact,
} from './quotation-test-helpers';
import { TenantRequest } from '../../organization';

describe('HIGH-02: Segregation of Duties & Approval Authorization', () => {
  let pool: Pool;
  let ctx: QuotationTestContext;
  let customerId: string;
  let contactId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createQuotationTestContext(pool, 'appr_auth');
    const seeded = await seedCustomerAndContact(ctx);
    customerId = seeded.customer.id;
    contactId = seeded.contactId;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. rejects submitter from self-approving their own quotation in service layer', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-SELF-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'SELF-APPR-ITEM',
        description: 'Test item',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '150.00',
      },
    );

    await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    // Creator ctx.user.id attempts to self-approve
    await expect(
      ctx.quotations.lifecycleService.applyApprovalProof(
        ctx.organization.id,
        ctx.user.id,
        quotation.id,
        rev0.versionNumber,
        {
          approvalProofDigest: 'sha256-mock-self-approval',
          approvalProof: { tier: 'TIER_1' },
        },
      ),
    ).rejects.toThrow(
      /Segregation of duties violation: Submitter cannot approve their own quotation/,
    );
  });

  it('2. rejects sales engineer lacking quotation:approve in controller', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-RBAC-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'RBAC-TEST-ITEM',
        description: 'Test item',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '150.00',
      },
    );

    await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    const salesEngineerReq = {
      tenant: {
        id: ctx.organization.id,
        slug: ctx.organization.slug,
        roles: ['SALES_ENGINEER'],
        permissions: ['quotation:submit_approval', 'quotation:read_commercial'],
      },
      user: {
        id: '99999999-9999-9999-9999-999999999999',
        email: 'sales.engineer@example.com',
      },
    } as unknown as TenantRequest;

    await expect(
      ctx.quotations.versionController.applyApprovalProof(
        salesEngineerReq,
        quotation.id,
        rev0.versionNumber,
        {
          approvalProofDigest: 'sha256-unauthorized',
          approvalProof: { role: 'SALES_ENGINEER' },
        },
      ),
    ).rejects.toThrow(/Missing required permission: 'quotation:approve'/);
  });

  it('3. allows designated manager with quotation:approve to attach proof', async () => {
    const { quotation, version: rev0 } = await ctx.quotations.quotationService.createQuotation(
      ctx.organization.id,
      ctx.user.id,
      {
        quotationNumber: `AZ-Q-MGR-${Math.floor(Math.random() * 100000)}`,
        customerId,
        contactId,
      },
    );

    await ctx.quotations.itemService.addItem(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
      {
        itemGroup: 'A',
        itemType: 'PRODUCT',
        partNumber: 'MGR-APPROVE-ITEM',
        description: 'Test item',
        quantity: '1.000',
        unitCost: '100.00',
        unitSellingPrice: '150.00',
      },
    );

    await ctx.quotations.lifecycleService.submitForApproval(
      ctx.organization.id,
      ctx.user.id,
      quotation.id,
      rev0.versionNumber,
    );

    const managerReq = {
      tenant: {
        id: ctx.organization.id,
        slug: ctx.organization.slug,
        roles: ['SALES_MANAGER'],
        permissions: ['quotation:approve', 'quotation:read_commercial'],
      },
      user: {
        id: ctx.managerUser.id,
        email: ctx.managerUser.email,
      },
    } as unknown as TenantRequest;

    const res = await ctx.quotations.versionController.applyApprovalProof(
      managerReq,
      quotation.id,
      rev0.versionNumber,
      {
        approvalProofDigest: 'sha256-valid-manager-proof',
        approvalProof: { approvedBy: 'Sales Manager' },
      },
    );

    const approvedVer = res.data as Record<string, unknown>;
    expect(approvedVer.status).toBe('APPROVED');
    expect(approvedVer.approvedBy).toBe(ctx.managerUser.id);
  });
});
