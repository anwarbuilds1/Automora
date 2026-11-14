import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';
import { CrmActivity, CrmEntityType } from '../../domain/entities/activity';

export class ActivityService {
  constructor(
    private readonly activityRepo: PostgresActivityRepository,
    private readonly pool: Pool,
  ) {}

  async getTimeline(tenantId: string, limit = 50): Promise<CrmActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listOrganizationTimeline(client, limit);
      },
      { pool: this.pool },
    );
  }

  async getEntityTimeline(
    tenantId: string,
    entityType: CrmEntityType,
    entityId: string,
    limit = 50,
  ): Promise<CrmActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listByEntity(client, entityType, entityId, limit);
      },
      { pool: this.pool },
    );
  }
}
