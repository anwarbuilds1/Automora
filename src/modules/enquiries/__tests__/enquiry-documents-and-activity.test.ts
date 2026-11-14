import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createEnquiryTestContext, EnquiryTestContext } from './enquiry-test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';

describe('Enquiry Documents & Activity Timeline Integration', () => {
  let pool: Pool;
  let ctx: EnquiryTestContext;

  beforeAll(async () => {
    pool = getTestPool();
    ctx = await createEnquiryTestContext(pool, 'docs_act');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. manages document upload presigning, metadata storage and download without blobs in PG', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'BOM and Architecture Drawings',
    });

    // 1. Generate presigned upload URL
    const uploadInfo = await ctx.enquiries.documentService.requestUploadUrl(
      ctx.org.id,
      enquiry.id,
      {
        fileName: 'PID-Drawing-Rev3.dwg',
        documentType: 'PID_DRAWING',
        mimeType: 'application/acad',
        fileSizeBytes: 10485760, // 10MB
      },
    );

    expect(uploadInfo.uploadUrl).toContain('https://');
    expect(uploadInfo.storageReference).toBeDefined();

    // 2. Record document metadata
    const doc = await ctx.enquiries.documentService.recordDocumentMetadata(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      {
        documentName: 'PID-Drawing-Rev3.dwg',
        documentType: 'PID_DRAWING',
        storageReference: uploadInfo.storageReference,
        mimeType: 'application/acad',
        fileSizeBytes: 10485760,
      },
    );

    expect(doc.id).toBeDefined();
    expect(doc.storageReference).toBe(uploadInfo.storageReference);

    // 3. Verify PostgreSQL only stores metadata, not raw bytes
    await runInTenantTransaction(
      ctx.org.id,
      async (client) => {
        const row = await client.query('SELECT * FROM enquiry_documents WHERE id = $1', [doc.id]);
        expect(row.rows[0].storage_reference).toBe(uploadInfo.storageReference);
        expect(row.rows[0].file_size_bytes).toBe('10485760');
      },
      { pool },
    );

    // 4. Generate presigned download URL
    const downloadRes = await ctx.enquiries.documentService.generateDownloadUrl(ctx.org.id, doc.id);
    expect(downloadRes.downloadUrl).toContain('https://');
  });

  it('2. tracks full clarification lifecycle and changes enquiry state', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'Boiler Feedwater Control Upgrade',
    });

    // Raise clarification
    const clar = await ctx.enquiries.clarificationService.raiseClarification(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      ctx.membershipId,
      {
        question: 'Are existing RTD sensors 3-wire PT100 or thermocouple type K?',
      },
    );

    expect(clar.status).toBe('OPEN');
    expect(clar.question).toContain('RTD sensors');

    // Verify enquiry status automatically moved to CLARIFICATION_REQUIRED
    const updatedEnquiry = await ctx.enquiries.enquiryService.getEnquiry(ctx.org.id, enquiry.id);
    expect(updatedEnquiry.status).toBe('CLARIFICATION_REQUIRED');

    // Customer provides response -> resolve clarification
    const resolved = await ctx.enquiries.clarificationService.respondClarification(
      ctx.org.id,
      ctx.user.id,
      clar.id,
      {
        customerResponse: 'All existing sensors are 3-wire PT100 DIN standard.',
        status: 'RESOLVED',
      },
    );

    expect(resolved.status).toBe('RESOLVED');
    expect(resolved.customerResponse).toContain('3-wire PT100');
    expect(resolved.resolvedAt).toBeInstanceOf(Date);
  });

  it('3. generates an immutable activity audit timeline for enquiry events', async () => {
    const enquiry = await ctx.enquiries.enquiryService.createEnquiry(ctx.org.id, ctx.user.id, {
      customerId: ctx.customer.id,
      title: 'Turbine Governor Upgrade',
    });

    await ctx.enquiries.requirementService.addRequirement(ctx.org.id, ctx.user.id, enquiry.id, {
      title: 'Safety PLC SIL Level',
      technicalParameter: 'Safety Integrity',
      requiredValue: 'SIL 3',
      dataType: 'STRING',
      isMandatory: true,
    });

    await ctx.enquiries.reviewService.submitForReview(
      ctx.org.id,
      ctx.user.id,
      enquiry.id,
      ctx.membershipId,
    );

    const activities = await ctx.enquiries.activityService.getTimeline(ctx.org.id, enquiry.id);

    expect(activities.length).toBeGreaterThanOrEqual(3);
    const types = activities.map((a) => a.activityType);
    expect(types).toContain('enquiry:created');
    expect(types).toContain('enquiry:requirement_added');
    expect(types).toContain('enquiry:submitted_for_review');

    // Verify all activities contain required actor and timestamp
    for (const activity of activities) {
      expect(activity.actorId).toBe(ctx.user.id);
      expect(activity.createdAt).toBeInstanceOf(Date);
      expect(activity.organizationId).toBe(ctx.org.id);
    }
  });
});
