import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { Lead, LeadPriority, LeadSource, LeadStatus } from '../../domain/entities/lead';

interface LeadRow {
  id: string;
  organization_id: string;
  title: string;
  source: string;
  customer_id: string | null;
  contact_id: string | null;
  company_name: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  description: string | null;
  requirements: string | null;
  assigned_to: string | null;
  priority: string;
  status: string;
  estimated_value: string | null;
  currency: string;
  next_follow_up_at: Date | null;
  lost_reason: string | null;
  disqualified_at: Date | null;
  converted_at: Date | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapRow(row: LeadRow): Lead {
  return {
    id: row.id,
    organizationId: row.organization_id,
    title: row.title,
    source: row.source as LeadSource,
    customerId: row.customer_id,
    contactId: row.contact_id,
    companyName: row.company_name,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    description: row.description,
    requirements: row.requirements,
    assignedTo: row.assigned_to,
    priority: row.priority as LeadPriority,
    status: row.status as LeadStatus,
    estimatedValue: row.estimated_value ? parseFloat(row.estimated_value) : null,
    currency: row.currency,
    nextFollowUpAt: row.next_follow_up_at,
    lostReason: row.lost_reason,
    disqualifiedAt: row.disqualified_at,
    convertedAt: row.converted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresLeadRepository {
  async create(
    client: PoolClient,
    lead: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<Lead> {
    const leadId = id ?? randomUUID();
    const query = `
      INSERT INTO leads (
        id, organization_id, title, source, customer_id, contact_id,
        company_name, contact_name, contact_email, contact_phone,
        description, requirements, assigned_to, priority, status,
        estimated_value, currency, next_follow_up_at, lost_reason,
        disqualified_at, converted_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21
      )
      RETURNING *
    `;
    const values = [
      leadId,
      lead.organizationId,
      lead.title,
      lead.source ?? 'MANUAL',
      lead.customerId ?? null,
      lead.contactId ?? null,
      lead.companyName ?? null,
      lead.contactName ?? null,
      lead.contactEmail ?? null,
      lead.contactPhone ?? null,
      lead.description ?? null,
      lead.requirements ?? null,
      lead.assignedTo ?? null,
      lead.priority ?? 'MEDIUM',
      lead.status ?? 'NEW',
      lead.estimatedValue ?? null,
      lead.currency ?? 'USD',
      lead.nextFollowUpAt ?? null,
      lead.lostReason ?? null,
      lead.disqualifiedAt ?? null,
      lead.convertedAt ?? null,
    ];

    const result = await client.query<LeadRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<Lead | null> {
    const query = `
      SELECT * FROM leads 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query<LeadRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async update(client: PoolClient, id: string, updates: Partial<Lead>): Promise<Lead | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    const columnMap: Record<string, string> = {
      title: 'title',
      source: 'source',
      customerId: 'customer_id',
      contactId: 'contact_id',
      companyName: 'company_name',
      contactName: 'contact_name',
      contactEmail: 'contact_email',
      contactPhone: 'contact_phone',
      description: 'description',
      requirements: 'requirements',
      assignedTo: 'assigned_to',
      priority: 'priority',
      status: 'status',
      estimatedValue: 'estimated_value',
      currency: 'currency',
      nextFollowUpAt: 'next_follow_up_at',
      lostReason: 'lost_reason',
      disqualifiedAt: 'disqualified_at',
      convertedAt: 'converted_at',
    };

    for (const [key, col] of Object.entries(columnMap)) {
      if ((updates as Record<string, unknown>)[key] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        values.push((updates as Record<string, unknown>)[key]);
      }
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE leads 
      SET ${fields.join(', ')} 
      WHERE id = $1 AND deleted_at IS NULL 
      RETURNING *
    `;
    const result = await client.query<LeadRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async list(
    client: PoolClient,
    options?: {
      status?: string;
      priority?: string;
      assignedTo?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: Lead[]; total: number }> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.status) {
      conditions.push(`status = $${idx++}`);
      values.push(options.status);
    }
    if (options?.priority) {
      conditions.push(`priority = $${idx++}`);
      values.push(options.priority);
    }
    if (options?.assignedTo) {
      conditions.push(`assigned_to = $${idx++}`);
      values.push(options.assignedTo);
    }
    if (options?.search) {
      conditions.push(`(title ILIKE $${idx} OR company_name ILIKE $${idx})`);
      values.push(`%${options.search}%`);
      idx++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countResult = await client.query<{ count: string }>(
      `SELECT count(*) FROM leads ${whereClause}`,
      values,
    );
    const total = parseInt(countResult.rows[0]?.count ?? '0', 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    const dataValues = [...values, limit, offset];
    const dataResult = await client.query<LeadRow>(
      `SELECT * FROM leads ${whereClause} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      dataValues,
    );

    return {
      items: dataResult.rows.map(mapRow),
      total,
    };
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const query = `
      UPDATE leads 
      SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
