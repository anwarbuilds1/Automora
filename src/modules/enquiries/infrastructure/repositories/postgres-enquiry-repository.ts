import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  TechnicalEnquiry,
  EnquiryPriority,
  EnquirySource,
  EnquiryStatus,
  PlantSiteInfo,
} from '../../domain/entities/enquiry';

interface EnquiryRow {
  id: string;
  organization_id: string;
  enquiry_number: string;
  customer_id: string;
  contact_id: string | null;
  lead_id: string | null;
  source: string;
  title: string;
  description: string | null;
  application_type: string | null;
  plant_site_info: PlantSiteInfo;
  priority: string;
  received_date: string | Date;
  required_delivery_date: string | Date | null;
  sales_owner_id: string | null;
  technical_reviewer_id: string | null;
  status: string;
  rejection_reason: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapRow(row: EnquiryRow): TechnicalEnquiry {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryNumber: row.enquiry_number,
    customerId: row.customer_id,
    contactId: row.contact_id,
    leadId: row.lead_id,
    source: row.source as EnquirySource,
    title: row.title,
    description: row.description,
    applicationType: row.application_type,
    plantSiteInfo: row.plant_site_info ?? {},
    priority: row.priority as EnquiryPriority,
    receivedDate: new Date(row.received_date),
    requiredDeliveryDate: row.required_delivery_date ? new Date(row.required_delivery_date) : null,
    salesOwnerId: row.sales_owner_id,
    technicalReviewerId: row.technical_reviewer_id,
    status: row.status as EnquiryStatus,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresEnquiryRepository {
  async create(
    client: PoolClient,
    enquiry: Omit<TechnicalEnquiry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<TechnicalEnquiry> {
    const enquiryId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiries (
        id, organization_id, enquiry_number, customer_id, contact_id,
        lead_id, source, title, description, application_type,
        plant_site_info, priority, received_date, required_delivery_date,
        sales_owner_id, technical_reviewer_id, status, rejection_reason
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18
      ) RETURNING *
    `;
    const values = [
      enquiryId,
      enquiry.organizationId,
      enquiry.enquiryNumber,
      enquiry.customerId,
      enquiry.contactId ?? null,
      enquiry.leadId ?? null,
      enquiry.source ?? 'DIRECT',
      enquiry.title,
      enquiry.description ?? null,
      enquiry.applicationType ?? null,
      JSON.stringify(enquiry.plantSiteInfo ?? {}),
      enquiry.priority ?? 'MEDIUM',
      enquiry.receivedDate ?? new Date(),
      enquiry.requiredDeliveryDate ?? null,
      enquiry.salesOwnerId ?? null,
      enquiry.technicalReviewerId ?? null,
      enquiry.status ?? 'RECEIVED',
      enquiry.rejectionReason ?? null,
    ];

    const result = await client.query<EnquiryRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<TechnicalEnquiry | null> {
    const query = 'SELECT * FROM enquiries WHERE id = $1 AND deleted_at IS NULL';
    const result = await client.query<EnquiryRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async findByNumber(client: PoolClient, enquiryNumber: string): Promise<TechnicalEnquiry | null> {
    const query = 'SELECT * FROM enquiries WHERE enquiry_number = $1 AND deleted_at IS NULL';
    const result = await client.query<EnquiryRow>(query, [enquiryNumber]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<TechnicalEnquiry>,
  ): Promise<TechnicalEnquiry | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    const columnMap: Record<string, string> = {
      title: 'title',
      description: 'description',
      applicationType: 'application_type',
      priority: 'priority',
      status: 'status',
      salesOwnerId: 'sales_owner_id',
      technicalReviewerId: 'technical_reviewer_id',
      rejectionReason: 'rejection_reason',
      requiredDeliveryDate: 'required_delivery_date',
      contactId: 'contact_id',
      leadId: 'lead_id',
    };

    for (const [key, col] of Object.entries(columnMap)) {
      if ((updates as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        values.push((updates as Record<string, unknown>)[key]);
      }
    }

    if (updates.plantSiteInfo !== undefined) {
      fields.push(`plant_site_info = $${idx++}`);
      values.push(JSON.stringify(updates.plantSiteInfo));
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE enquiries SET ${fields.join(', ')} 
      WHERE id = $1 AND deleted_at IS NULL RETURNING *
    `;
    const result = await client.query<EnquiryRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async list(
    client: PoolClient,
    opts?: {
      status?: string;
      priority?: string;
      customerId?: string;
      salesOwnerId?: string;
      technicalReviewerId?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: TechnicalEnquiry[]; total: number }> {
    const conds: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (opts?.status) {
      conds.push(`status = $${idx++}`);
      values.push(opts.status);
    }
    if (opts?.priority) {
      conds.push(`priority = $${idx++}`);
      values.push(opts.priority);
    }
    if (opts?.customerId) {
      conds.push(`customer_id = $${idx++}`);
      values.push(opts.customerId);
    }
    if (opts?.salesOwnerId) {
      conds.push(`sales_owner_id = $${idx++}`);
      values.push(opts.salesOwnerId);
    }
    if (opts?.technicalReviewerId) {
      conds.push(`technical_reviewer_id = $${idx++}`);
      values.push(opts.technicalReviewerId);
    }
    if (opts?.search) {
      conds.push(`(title ILIKE $${idx} OR enquiry_number ILIKE $${idx})`);
      values.push(`%${opts.search}%`);
      idx++;
    }

    const whereClause = `WHERE ${conds.join(' AND ')}`;
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM enquiries ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0]?.count ?? '0', 10);

    const limit = opts?.limit ?? 50;
    const offset = opts?.offset ?? 0;
    const dataValues = [...values, limit, offset];
    const dataRes = await client.query<EnquiryRow>(
      `SELECT * FROM enquiries ${whereClause} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      dataValues,
    );

    return { items: dataRes.rows.map(mapRow), total };
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const query = `
      UPDATE enquiries 
      SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
