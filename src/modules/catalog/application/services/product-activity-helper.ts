import { PoolClient } from 'pg';
import { PostgresCatalogActivityRepository } from '../../infrastructure/repositories/postgres-catalog-activity-repository';

export class ProductActivityHelper {
  static async log(
    client: PoolClient,
    repo: PostgresCatalogActivityRepository,
    data: {
      tenantId: string;
      productId: string;
      activityType: string;
      actorId: string;
      description: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    await repo.append(client, {
      organizationId: data.tenantId,
      entityType: 'PRODUCT',
      entityId: data.productId,
      activityType: data.activityType,
      actorId: data.actorId,
      description: data.description,
      metadata: data.metadata ?? {},
    });
  }
}
