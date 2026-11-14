import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { Quotation, QuotationProps, QuotationStatus } from '../../domain/entities/quotation';

interface QuotationRow {
  id: string;
  organization_id: string;
  quotation_number: string;
  customer_id: string;
  contact_id: string;
  enquiry_id: string | null;
  lead_id: string | null;
  current_version_id: string | null;
  current_version_number: number;
  status: string;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapQuotation(row: QuotationRow): Quotation {
  return new Quotation({
    id: row.id,
    organizationId: row.organization_id,
    quotationNumber: row.quotation_number,
    customerId: row.customer_id,
    contactId: row.contact_id,
    enquiryId: row.enquiry_id,
    leadId: row.lead_id,
    currentVersionId: row.current_version_id,
    currentVersionNumber: row.current_version_number,
    status: row.status as QuotationStatus,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  });
}

export class PostgresQuotationRepository {
  async create(
    client: PoolClient,
    data: Omit<QuotationProps, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<Quotation> {
    const qId = id ?? randomUUID();
    const query = `
      INSERT INTO quotations (
        id, organization_id, quotation_number, customer_id, contact_id,
        enquiry_id, lead_id, current_version_id, current_version_number,
        status, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;
    const values = [
      qId,
      data.organizationId,
      data.quotationNumber,
      data.customerId,
      data.contactId,
      data.enquiryId ?? null,
      data.leadId ?? null,
      data.currentVersionId ?? null,
      data.currentVersionNumber,
      data.status,
      data.createdBy ?? null,
    ];
    const res = await client.query<QuotationRow>(query, values);
    return mapQuotation(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<Quotation | null> {
    const query = `SELECT * FROM quotations WHERE id = $1 AND deleted_at IS NULL`;
    const res = await client.query<QuotationRow>(query, [id]);
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async findByQuotationNumber(
    client: PoolClient,
    quotationNumber: string,
  ): Promise<Quotation | null> {
    const query = `SELECT * FROM quotations WHERE quotation_number = $1 AND deleted_at IS NULL`;
    const res = await client.query<QuotationRow>(query, [quotationNumber]);
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async lockForUpdate(
    client: PoolClient,
    id: string,
  ): Promise<{ id: string; currentVersionNumber: number } | null> {
    const query = `
      SELECT id, current_version_number
      FROM quotations
      WHERE id = $1 AND deleted_at IS NULL
      FOR UPDATE
    `;
    const res = await client.query<{ id: string; current_version_number: number }>(query, [id]);
    if (!res.rows[0]) {
      return null;
    }
    return { id: res.rows[0].id, currentVersionNumber: res.rows[0].current_version_number };
  }

  async updateCurrentVersion(
    client: PoolClient,
    id: string,
    currentVersionId: string,
    currentVersionNumber: number,
  ): Promise<Quotation> {
    const query = `
      UPDATE quotations
      SET current_version_id = $2,
          current_version_number = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<QuotationRow>(query, [
      id,
      currentVersionId,
      currentVersionNumber,
    ]);
    return mapQuotation(res.rows[0]);
  }

  async updateStatus(client: PoolClient, id: string, status: QuotationStatus): Promise<Quotation> {
    const query = `
      UPDATE quotations
      SET status = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<QuotationRow>(query, [id, status]);
    return mapQuotation(res.rows[0]);
  }

  async list(
    client: PoolClient,
    filters?: { customerId?: string; enquiryId?: string; status?: string },
  ): Promise<Quotation[]> {
    let query = `SELECT * FROM quotations WHERE deleted_at IS NULL`;
    const values: unknown[] = [];
    let idx = 1;

    if (filters?.customerId) {
      query += ` AND customer_id = $${idx++}`;
      values.push(filters.customerId);
    }
    if (filters?.enquiryId) {
      query += ` AND enquiry_id = $${idx++}`;
      values.push(filters.enquiryId);
    }
    if (filters?.status) {
      query += ` AND status = $${idx++}`;
      values.push(filters.status);
    }

    query += ` ORDER BY created_at DESC`;
    const res = await client.query<QuotationRow>(query, values);
    return res.rows.map(mapQuotation);
  }
}
