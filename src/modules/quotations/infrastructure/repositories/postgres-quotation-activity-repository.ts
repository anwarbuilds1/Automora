import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  QuotationActivity,
  QuotationActivityProps,
} from '../../domain/entities/quotation-activity';

interface ActivityRow {
  id: string;
  organization_id: string;
  quotation_id: string;
  quotation_version_id: string | null;
  activity_type: string;
  actor_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  created_at: Date;
}

function mapActivity(row: ActivityRow): QuotationActivity {
  return new QuotationActivity({
    id: row.id,
    organizationId: row.organization_id,
    quotationId: row.quotation_id,
    quotationVersionId: row.quotation_version_id,
    activityType: row.activity_type,
    actorId: row.actor_id,
    description: row.description,
    metadata: row.metadata,
    createdAt: row.created_at,
  });
}

export class PostgresQuotationActivityRepository {
  async append(
    client: PoolClient,
    data: Omit<QuotationActivityProps, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<QuotationActivity> {
    const aId = id ?? randomUUID();
    const query = `
      INSERT INTO quotation_activities (
        id, organization_id, quotation_id, quotation_version_id,
        activity_type, actor_id, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const values = [
      aId,
      data.organizationId,
      data.quotationId,
      data.quotationVersionId ?? null,
      data.activityType,
      data.actorId ?? null,
      data.description,
      JSON.stringify(data.metadata ?? {}),
    ];
    const res = await client.query<ActivityRow>(query, values);
    return mapActivity(res.rows[0]);
  }

  async listByQuotationId(client: PoolClient, quotationId: string): Promise<QuotationActivity[]> {
    const query = `
      SELECT * FROM quotation_activities
      WHERE quotation_id = $1
      ORDER BY created_at ASC
    `;
    const res = await client.query<ActivityRow>(query, [quotationId]);
    return res.rows.map(mapActivity);
  }
}
