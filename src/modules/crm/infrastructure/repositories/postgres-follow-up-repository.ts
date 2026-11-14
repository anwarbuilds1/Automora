import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { FollowUp, FollowUpStatus, FollowUpType } from '../../domain/entities/follow-up';

interface FollowUpRow {
  id: string;
  organization_id: string;
  lead_id: string;
  scheduled_at: Date;
  assigned_to: string | null;
  follow_up_type: string;
  notes: string | null;
  outcome: string | null;
  status: string;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: FollowUpRow): FollowUp {
  return {
    id: row.id,
    organizationId: row.organization_id,
    leadId: row.lead_id,
    scheduledAt: row.scheduled_at,
    assignedTo: row.assigned_to,
    followUpType: row.follow_up_type as FollowUpType,
    notes: row.notes,
    outcome: row.outcome,
    status: row.status as FollowUpStatus,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresFollowUpRepository {
  async create(
    client: PoolClient,
    followUp: Omit<FollowUp, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string,
  ): Promise<FollowUp> {
    const followUpId = id ?? randomUUID();
    const query = `
      INSERT INTO lead_follow_ups (
        id, organization_id, lead_id, scheduled_at, assigned_to,
        follow_up_type, notes, outcome, status, completed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    const values = [
      followUpId,
      followUp.organizationId,
      followUp.leadId,
      followUp.scheduledAt,
      followUp.assignedTo ?? null,
      followUp.followUpType ?? 'CALL',
      followUp.notes ?? null,
      followUp.outcome ?? null,
      followUp.status ?? 'PENDING',
      followUp.completedAt ?? null,
    ];

    const result = await client.query<FollowUpRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<FollowUp | null> {
    const query = 'SELECT * FROM lead_follow_ups WHERE id = $1';
    const result = await client.query<FollowUpRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByLead(client: PoolClient, leadId: string): Promise<FollowUp[]> {
    const query = `
      SELECT * FROM lead_follow_ups 
      WHERE lead_id = $1 
      ORDER BY scheduled_at ASC
    `;
    const result = await client.query<FollowUpRow>(query, [leadId]);
    return result.rows.map(mapRow);
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<FollowUp>,
  ): Promise<FollowUp | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.scheduledAt !== undefined) {
      fields.push(`scheduled_at = $${idx++}`);
      values.push(updates.scheduledAt);
    }
    if (updates.assignedTo !== undefined) {
      fields.push(`assigned_to = $${idx++}`);
      values.push(updates.assignedTo);
    }
    if (updates.followUpType !== undefined) {
      fields.push(`follow_up_type = $${idx++}`);
      values.push(updates.followUpType);
    }
    if (updates.notes !== undefined) {
      fields.push(`notes = $${idx++}`);
      values.push(updates.notes);
    }
    if (updates.outcome !== undefined) {
      fields.push(`outcome = $${idx++}`);
      values.push(updates.outcome);
    }
    if (updates.status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(updates.status);
    }
    if (updates.completedAt !== undefined) {
      fields.push(`completed_at = $${idx++}`);
      values.push(updates.completedAt);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE lead_follow_ups 
      SET ${fields.join(', ')} 
      WHERE id = $1 
      RETURNING *
    `;
    const result = await client.query<FollowUpRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listPending(
    client: PoolClient,
    options?: { assignedTo?: string; limit?: number },
  ): Promise<FollowUp[]> {
    const conditions = ["status = 'PENDING'"];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.assignedTo) {
      conditions.push(`assigned_to = $${idx++}`);
      values.push(options.assignedTo);
    }

    const limit = options?.limit ?? 50;
    values.push(limit);

    const query = `
      SELECT * FROM lead_follow_ups 
      WHERE ${conditions.join(' AND ')} 
      ORDER BY scheduled_at ASC 
      LIMIT $${idx}
    `;
    const result = await client.query<FollowUpRow>(query, values);
    return result.rows.map(mapRow);
  }
}
