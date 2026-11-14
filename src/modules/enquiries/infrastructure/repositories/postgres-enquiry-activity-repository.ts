import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { EnquiryActivity } from '../../domain/entities/activity';

interface ActivityRow {
  id: string;
  organization_id: string;
  enquiry_id: string;
  actor_id: string | null;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: Date;
}

function mapRow(row: ActivityRow): EnquiryActivity {
  return {
    id: row.id,
    organizationId: row.organization_id,
    enquiryId: row.enquiry_id,
    actorId: row.actor_id,
    activityType: row.activity_type,
    description: row.description,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

export class PostgresEnquiryActivityRepository {
  async append(
    client: PoolClient,
    activity: Omit<EnquiryActivity, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<EnquiryActivity> {
    const activityId = id ?? randomUUID();
    const query = `
      INSERT INTO enquiry_activities (
        id, organization_id, enquiry_id, actor_id,
        activity_type, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      activityId,
      activity.organizationId,
      activity.enquiryId,
      activity.actorId ?? null,
      activity.activityType,
      activity.description,
      JSON.stringify(activity.metadata ?? {}),
    ];

    const result = await client.query<ActivityRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async listByEnquiry(
    client: PoolClient,
    enquiryId: string,
    limit = 100,
  ): Promise<EnquiryActivity[]> {
    const query = `
      SELECT * FROM enquiry_activities 
      WHERE enquiry_id = $1 
      ORDER BY created_at DESC 
      LIMIT $2
    `;
    const result = await client.query<ActivityRow>(query, [enquiryId, limit]);
    return result.rows.map(mapRow);
  }

  async listOrganizationTimeline(client: PoolClient, limit = 100): Promise<EnquiryActivity[]> {
    const query = `
      SELECT * FROM enquiry_activities 
      ORDER BY created_at DESC 
      LIMIT $1
    `;
    const result = await client.query<ActivityRow>(query, [limit]);
    return result.rows.map(mapRow);
  }
}
