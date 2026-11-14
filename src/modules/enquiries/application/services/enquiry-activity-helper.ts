import { PoolClient } from 'pg';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { EnquiryActivityType } from '../../domain/entities/activity';

export async function logEnquiryActivity(
  repo: PostgresEnquiryActivityRepository,
  client: PoolClient,
  tenantId: string,
  enquiryId: string,
  actorId: string,
  activityType: EnquiryActivityType,
  description: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await repo.append(client, {
    organizationId: tenantId,
    enquiryId,
    actorId,
    activityType,
    description,
    metadata: metadata ?? {},
  });
}
