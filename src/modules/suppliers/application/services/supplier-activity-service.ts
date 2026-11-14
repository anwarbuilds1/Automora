import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { PostgresSupplierActivityRepository } from '../../infrastructure/repositories/postgres-supplier-activity-repository';
import { SupplierActivity, SupplierEntityType } from '../../domain/entities/supplier-activity';

export class SupplierActivityService {
  constructor(
    private readonly activityRepo: PostgresSupplierActivityRepository,
    private readonly pool: Pool,
  ) {}

  async listActivities(
    tenantId: string,
    entityType: SupplierEntityType,
    entityId: string,
  ): Promise<SupplierActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listByEntity(client, entityType, entityId);
      },
      { pool: this.pool },
    );
  }
}
