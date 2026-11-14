import { PoolClient } from 'pg';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';

export async function logLeadActivity(
  activityRepo: PostgresActivityRepository,
  client: PoolClient,
  tenantId: string,
  leadId: string,
  actorId: string,
  activityType: string,
  description: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await activityRepo.append(client, {
    organizationId: tenantId,
    entityType: 'LEAD',
    entityId: leadId,
    actorId,
    activityType,
    description,
    metadata,
  });
}
