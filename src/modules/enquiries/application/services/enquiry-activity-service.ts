import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { EnquiryActivity } from '../../domain/entities/activity';

export class EnquiryActivityService {
  constructor(
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly pool: Pool,
  ) {}

  async getTimeline(tenantId: string, enquiryId: string, limit = 50): Promise<EnquiryActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listByEnquiry(client, enquiryId, limit);
      },
      { pool: this.pool },
    );
  }

  async getOrganizationTimeline(tenantId: string, limit = 50): Promise<EnquiryActivity[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.activityRepo.listOrganizationTimeline(client, limit);
      },
      { pool: this.pool },
    );
  }
}
