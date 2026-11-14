import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { PostgresCatalogActivityRepository } from '../../infrastructure/repositories/postgres-catalog-activity-repository';
import { CatalogActivity, CatalogEntityType } from '../../domain/entities/catalog-activity';

export class CatalogActivityService {
  constructor(
    private readonly activityRepo: PostgresCatalogActivityRepository,
    private readonly pool: Pool,
  ) {}

  async listActivities(
    tenantId: string,
    entityType: CatalogEntityType,
    entityId: string,
  ): Promise<CatalogActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listByEntity(client, entityType, entityId);
      },
      { pool: this.pool },
    );
  }
}
