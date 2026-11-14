import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { CrmActivity, CrmEntityType } from '../../domain/entities/activity';

interface ActivityRow {
  id: string;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  actor_id: string | null;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: Date;
}

function mapRow(row: ActivityRow): CrmActivity {
  return {
    id: row.id,
    organizationId: row.organization_id,
    entityType: row.entity_type as CrmEntityType,
    entityId: row.entity_id,
    actorId: row.actor_id,
    activityType: row.activity_type,
    description: row.description,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

export class PostgresActivityRepository {
  async append(
    client: PoolClient,
    activity: Omit<CrmActivity, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<CrmActivity> {
    const activityId = id ?? randomUUID();
    const query = `
      INSERT INTO crm_activities (
        id, organization_id, entity_type, entity_id, actor_id,
        activity_type, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const values = [
      activityId,
      activity.organizationId,
      activity.entityType,
      activity.entityId,
      activity.actorId ?? null,
      activity.activityType,
      activity.description,
      JSON.stringify(activity.metadata ?? {}),
    ];

    const result = await client.query<ActivityRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async listByEntity(
    client: PoolClient,
    entityType: CrmEntityType,
    entityId: string,
    limit = 100,
  ): Promise<CrmActivity[]> {
    const query = `
      SELECT * FROM crm_activities 
      WHERE entity_type = $1 AND entity_id = $2 
      ORDER BY created_at DESC 
      LIMIT $3
    `;
    const result = await client.query<ActivityRow>(query, [entityType, entityId, limit]);
    return result.rows.map(mapRow);
  }

  async listOrganizationTimeline(client: PoolClient, limit = 100): Promise<CrmActivity[]> {
    const query = `
      SELECT * FROM crm_activities 
      ORDER BY created_at DESC 
      LIMIT $1
    `;
    const result = await client.query<ActivityRow>(query, [limit]);
    return result.rows.map(mapRow);
  }
}
