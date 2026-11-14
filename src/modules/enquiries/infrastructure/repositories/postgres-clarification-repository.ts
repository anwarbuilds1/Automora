import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { EnquiryClarification, ClarificationStatus } from '../../domain/entities/clarification';

interface ClarificationRow {
  id: string;
  organization_id: string;
  enquiry_id: string;
  requirement_id: string | null;
  question: string;
  raised_by: string;
  assigned_to: string | null;
  customer_response: string | null;
  status: string;
  resolved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: ClarificationRow): EnquiryClarification {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryId: row.enquiry_id,
    requirementId: row.requirement_id,
    question: row.question,
    raisedBy: row.raised_by,
    assignedTo: row.assigned_to,
    customerResponse: row.customer_response,
    status: row.status as ClarificationStatus,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresClarificationRepository {
  async create(
    client: PoolClient,
    clarification: Omit<EnquiryClarification, 'id' | 'createdAt' | 'updatedAt' | 'resolvedAt'>,
    id?: string,
  ): Promise<EnquiryClarification> {
    const clarificationId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiry_clarifications (
        id, organization_id, enquiry_id, requirement_id,
        question, raised_by, assigned_to, customer_response, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      clarificationId,
      clarification.organizationId,
      clarification.enquiryId,
      clarification.requirementId ?? null,
      clarification.question,
      clarification.raisedBy,
      clarification.assignedTo ?? null,
      clarification.customerResponse ?? null,
      clarification.status ?? 'OPEN',
    ];

    const result = await client.query<ClarificationRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<EnquiryClarification | null> {
    const query = 'SELECT * FROM enquiry_clarifications WHERE id = $1';
    const result = await client.query<ClarificationRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByEnquiry(client: PoolClient, enquiryId: string): Promise<EnquiryClarification[]> {
    const query = `
      SELECT * FROM enquiry_clarifications 
      WHERE enquiry_id = $1 
      ORDER BY created_at ASC
    `;
    const result = await client.query<ClarificationRow>(query, [enquiryId]);
    return result.rows.map(mapRow);
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<EnquiryClarification>,
  ): Promise<EnquiryClarification | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.assignedTo !== undefined) {
      fields.push(`assigned_to = $${idx++}`);
      values.push(updates.assignedTo);
    }
    if (updates.customerResponse !== undefined) {
      fields.push(`customer_response = $${idx++}`);
      values.push(updates.customerResponse);
    }
    if (updates.status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(updates.status);
    }
    if (updates.resolvedAt !== undefined) {
      fields.push(`resolved_at = $${idx++}`);
      values.push(updates.resolvedAt);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE enquiry_clarifications 
      SET ${fields.join(', ')} 
      WHERE id = $1 
      RETURNING *
    `;
    const result = await client.query<ClarificationRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }
}
