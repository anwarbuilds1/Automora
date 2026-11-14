import { PoolClient } from 'pg';
import { CatalogActivity, CatalogEntityType } from '../../domain/entities/catalog-activity';

interface ActivityRow {
  id: string;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  activity_type: string;
  actor_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  created_at: Date;
}

function mapActivity(row: ActivityRow): CatalogActivity {
  return {
    id: row.id,
    organizationId: row.organization_id,
    entityType: row.entity_type as CatalogEntityType,
    entityId: row.entity_id,
    activityType: row.activity_type,
    actorId: row.actor_id,
    description: row.description,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

export class PostgresCatalogActivityRepository {
  async append(
    client: PoolClient,
    data: Omit<CatalogActivity, 'id' | 'createdAt'>,
  ): Promise<CatalogActivity> {
    const query = `
      INSERT INTO catalog_activities (
        organization_id, entity_type, entity_id, activity_type,
        actor_id, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      data.organizationId,
      data.entityType,
      data.entityId,
      data.activityType,
      data.actorId ?? null,
      data.description,
      JSON.stringify(data.metadata ?? {}),
    ];
    const res = await client.query<ActivityRow>(query, values);
    return mapActivity(res.rows[0]);
  }

  async listByEntity(
    client: PoolClient,
    entityType: CatalogEntityType,
    entityId: string,
  ): Promise<CatalogActivity[]> {
    const query = `
      SELECT * FROM catalog_activities
      WHERE entity_type = $1 AND entity_id = $2
      ORDER BY created_at DESC
    `;
    const res = await client.query<ActivityRow>(query, [entityType, entityId]);
    return res.rows.map(mapActivity);
  }
}
