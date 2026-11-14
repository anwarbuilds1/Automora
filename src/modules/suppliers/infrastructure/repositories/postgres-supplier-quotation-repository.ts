import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  SupplierQuotation,
  SupplierQuotationStatus,
} from '../../domain/entities/supplier-quotation';

interface QuotationRow {
  id: string;
  organization_id: string;
  supplier_id: string;
  quotation_reference_number: string;
  revision_number: number;
  previous_quotation_id: string | null;
  enquiry_reference: string | null;
  valid_until: string | Date;
  currency: string;
  payment_terms: string | null;
  status: string;
  storage_reference: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  is_expired_db?: boolean;
}

function mapQuotation(row: QuotationRow): SupplierQuotation {
  const validUntilStr =
    row.valid_until instanceof Date
      ? row.valid_until.toISOString().split('T')[0]
      : String(row.valid_until).split('T')[0];
  const today = new Date().toISOString().split('T')[0];
  const isExpired =
    row.status === 'EXPIRED' ||
    (row.status === 'ACTIVE' &&
      (row.is_expired_db !== undefined ? Boolean(row.is_expired_db) : validUntilStr < today));

  return {
    id: row.id,
    organizationId: row.organization_id,
    supplierId: row.supplier_id,
    quotationReferenceNumber: row.quotation_reference_number,
    revisionNumber: row.revision_number,
    previousQuotationId: row.previous_quotation_id,
    enquiryReference: row.enquiry_reference,
    validUntil: validUntilStr,
    currency: row.currency,
    paymentTerms: row.payment_terms,
    status: (isExpired ? 'EXPIRED' : row.status) as SupplierQuotationStatus,
    storageReference: row.storage_reference,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isExpired,
  };
}

export class PostgresSupplierQuotationRepository {
  async create(
    client: PoolClient,
    data: Omit<SupplierQuotation, 'id' | 'createdAt' | 'updatedAt' | 'isExpired'>,
    id?: string,
  ): Promise<SupplierQuotation> {
    const qId = id ?? randomUUID();
    const query = `
      INSERT INTO supplier_quotations (
        id, organization_id, supplier_id, quotation_reference_number,
        revision_number, previous_quotation_id, enquiry_reference,
        valid_until, currency, payment_terms, status, storage_reference, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;
    const values = [
      qId,
      data.organizationId,
      data.supplierId,
      data.quotationReferenceNumber,
      data.revisionNumber,
      data.previousQuotationId ?? null,
      data.enquiryReference ?? null,
      data.validUntil,
      data.currency,
      data.paymentTerms ?? null,
      data.status,
      data.storageReference ?? null,
      data.notes ?? null,
    ];
    const res = await client.query<QuotationRow>(query, values);
    return mapQuotation(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<SupplierQuotation | null> {
    const res = await client.query<QuotationRow>(
      'SELECT *, (valid_until < CURRENT_DATE) as is_expired_db FROM supplier_quotations WHERE id = $1',
      [id],
    );
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async findByIdForUpdate(client: PoolClient, id: string): Promise<SupplierQuotation | null> {
    const res = await client.query<QuotationRow>(
      'SELECT *, (valid_until < CURRENT_DATE) as is_expired_db FROM supplier_quotations WHERE id = $1 FOR UPDATE',
      [id],
    );
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async findLatestRevision(
    client: PoolClient,
    supplierId: string,
    referenceNumber: string,
  ): Promise<SupplierQuotation | null> {
    const res = await client.query<QuotationRow>(
      `SELECT *, (valid_until < CURRENT_DATE) as is_expired_db FROM supplier_quotations
       WHERE supplier_id = $1 AND quotation_reference_number = $2
       ORDER BY revision_number DESC LIMIT 1`,
      [supplierId, referenceNumber],
    );
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async updateStatus(
    client: PoolClient,
    id: string,
    status: SupplierQuotationStatus,
  ): Promise<SupplierQuotation | null> {
    const res = await client.query<QuotationRow>(
      `UPDATE supplier_quotations
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *, (valid_until < CURRENT_DATE) as is_expired_db`,
      [status, id],
    );
    return res.rows[0] ? mapQuotation(res.rows[0]) : null;
  }

  async list(
    client: PoolClient,
    options?: {
      supplierId?: string;
      status?: SupplierQuotationStatus;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: SupplierQuotation[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.supplierId) {
      conditions.push(`supplier_id = $${idx++}`);
      values.push(options.supplierId);
    }
    if (options?.status) {
      if (options.status === 'ACTIVE') {
        conditions.push(`status = 'ACTIVE' AND valid_until >= CURRENT_DATE`);
      } else if (options.status === 'EXPIRED') {
        conditions.push(
          `(status = 'EXPIRED' OR (status = 'ACTIVE' AND valid_until < CURRENT_DATE))`,
        );
      } else {
        conditions.push(`status = $${idx++}`);
        values.push(options.status);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM supplier_quotations ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0].count, 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    values.push(limit, offset);

    const query = `
      SELECT *, (valid_until < CURRENT_DATE) as is_expired_db FROM supplier_quotations
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const res = await client.query<QuotationRow>(query, values);
    return { items: res.rows.map(mapQuotation), total };
  }
}
