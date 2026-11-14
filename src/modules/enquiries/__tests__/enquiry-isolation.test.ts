import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool, createEnquiryTestContext, EnquiryTestContext } from './enquiry-test-helpers';
import { runInTenantTransaction } from '../../../shared/infrastructure/database/tenant-transaction';

describe('Enquiry Module Multi-Tenancy & PostgreSQL RLS Adversarial Isolation', () => {
  let pool: Pool;
  let ctxA: EnquiryTestContext;
  let ctxB: EnquiryTestContext;
  let enquiryAId: string;
  let reqAId: string;
  let reviewAId: string;
  let clarAId: string;
  let docAId: string;

  beforeAll(async () => {
    pool = getTestPool();
    ctxA = await createEnquiryTestContext(pool, 'iso_a');
    ctxB = await createEnquiryTestContext(pool, 'iso_b');

    // Seed Org A complete aggregate
    const enquiry = await ctxA.enquiries.enquiryService.createEnquiry(ctxA.org.id, ctxA.user.id, {
      customerId: ctxA.customer.id,
      title: 'Org A Confidentially Protected Turbine Retrofit',
    });
    enquiryAId = enquiry.id;

    const req = await ctxA.enquiries.requirementService.addRequirement(
      ctxA.org.id,
      ctxA.user.id,
      enquiryAId,
      {
        title: 'Turbine RPM',
        technicalParameter: 'Speed',
        requiredValue: '3600 RPM',
        dataType: 'STRING',
        isMandatory: true,
      },
    );
    reqAId = req.id;

    const review = await ctxA.enquiries.reviewService.submitForReview(
      ctxA.org.id,
      ctxA.user.id,
      enquiryAId,
      ctxA.membershipId,
    );
    reviewAId = review.id;

    const clar = await ctxA.enquiries.clarificationService.raiseClarification(
      ctxA.org.id,
      ctxA.user.id,
      enquiryAId,
      ctxA.membershipId,
      {
        question: 'Is bypass valve included in scope?',
      },
    );
    clarAId = clar.id;

    const doc = await ctxA.enquiries.documentService.recordDocumentMetadata(
      ctxA.org.id,
      ctxA.user.id,
      enquiryAId,
      {
        documentName: 'confidential_spec.pdf',
        documentType: 'PID_DRAWING',
        storageReference: 's3://automora-docs/spec_123.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
      },
    );
    docAId = doc.id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. verifies FORCE ROW LEVEL SECURITY is enabled on all 6 enquiry tables', async () => {
    const tables = [
      'enquiries',
      'enquiry_requirements',
      'enquiry_technical_reviews',
      'enquiry_clarifications',
      'enquiry_documents',
      'enquiry_activities',
    ];

    for (const table of tables) {
      const result = await pool.query<{ rowsecurity: boolean; forcerowsecurity: boolean }>(
        `SELECT relrowsecurity AS rowsecurity, relforcerowsecurity AS forcerowsecurity
         FROM pg_class
         WHERE relname = $1`,
        [table],
      );
      expect(result.rows.length).toBe(1);
      expect(result.rows[0].rowsecurity).toBe(true);
      expect(result.rows[0].forcerowsecurity).toBe(true);
    }
  });

  it('2. prevents Org B from reading Org A enquiry, requirements, reviews, clarifications, documents, and activities', async () => {
    await runInTenantTransaction(
      ctxB.org.id,
      async (client) => {
        // Enquiries
        const enq = await client.query('SELECT * FROM enquiries WHERE id = $1', [enquiryAId]);
        expect(enq.rows.length).toBe(0);

        // Requirements
        const req = await client.query('SELECT * FROM enquiry_requirements WHERE id = $1', [
          reqAId,
        ]);
        expect(req.rows.length).toBe(0);

        // Reviews
        const rev = await client.query('SELECT * FROM enquiry_technical_reviews WHERE id = $1', [
          reviewAId,
        ]);
        expect(rev.rows.length).toBe(0);

        // Clarifications
        const clar = await client.query('SELECT * FROM enquiry_clarifications WHERE id = $1', [
          clarAId,
        ]);
        expect(clar.rows.length).toBe(0);

        // Documents
        const doc = await client.query('SELECT * FROM enquiry_documents WHERE id = $1', [docAId]);
        expect(doc.rows.length).toBe(0);

        // Activities
        const act = await client.query('SELECT * FROM enquiry_activities WHERE enquiry_id = $1', [
          enquiryAId,
        ]);
        expect(act.rows.length).toBe(0);
      },
      { pool },
    );
  });

  it('3. prevents Org B from updating or deleting Org A records', async () => {
    await runInTenantTransaction(
      ctxB.org.id,
      async (client) => {
        const updateRes = await client.query(
          "UPDATE enquiries SET title = 'Hacked Title' WHERE id = $1",
          [enquiryAId],
        );
        expect(updateRes.rowCount).toBe(0);

        const deleteRes = await client.query('DELETE FROM enquiries WHERE id = $1', [enquiryAId]);
        expect(deleteRes.rowCount).toBe(0);
      },
      { pool },
    );

    // Verify Org A enquiry remains unaltered
    const verified = await ctxA.enquiries.enquiryService.getEnquiry(ctxA.org.id, enquiryAId);
    expect(verified.title).toBe('Org A Confidentially Protected Turbine Retrofit');
  });

  it('4. blocks cross-tenant insertion into Org A from Org B tenant context', async () => {
    await runInTenantTransaction(
      ctxB.org.id,
      async (client) => {
        // Attempting to insert a row tagged with Org A's tenant ID under Org B's transaction
        await expect(
          client.query(
            `INSERT INTO enquiries (
              organization_id, enquiry_number, customer_id, title, status
            ) VALUES ($1, $2, $3, $4, 'RECEIVED')`,
            [ctxA.org.id, 'ENQ-INJECT-01', ctxA.customer.id, 'Spoofed Org A Enquiry'],
          ),
        ).rejects.toThrow(/row-level security policy/i);
      },
      { pool },
    );
  });

  it('5. yields 0 rows when querying without tenant context', async () => {
    const rawClient = await pool.connect();
    try {
      await rawClient.query('BEGIN');
      await rawClient.query("SET LOCAL app.current_tenant_id = ''");
      const res = await rawClient.query('SELECT * FROM enquiries WHERE id = $1', [enquiryAId]);
      expect(res.rows.length).toBe(0);
      await rawClient.query('ROLLBACK');
    } finally {
      rawClient.release();
    }
  });
});
