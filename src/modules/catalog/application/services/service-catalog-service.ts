import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresServiceRepository } from '../../infrastructure/repositories/postgres-service-repository';
import { PostgresServiceRateRepository } from '../../infrastructure/repositories/postgres-service-rate-repository';
import { PostgresCatalogActivityRepository } from '../../infrastructure/repositories/postgres-catalog-activity-repository';
import {
  CatalogService,
  ServiceRateHistory,
  ServiceType,
} from '../../domain/entities/catalog-service';
import {
  CreateServiceDto,
  createServiceSchema,
  UpdateServiceDto,
  updateServiceSchema,
  UpdateServiceRateDto,
  updateServiceRateSchema,
} from '../dtos/service-dtos';

export class ServiceCatalogService {
  constructor(
    private readonly serviceRepo: PostgresServiceRepository,
    private readonly rateRepo: PostgresServiceRateRepository,
    private readonly activityRepo: PostgresCatalogActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createService(
    tenantId: string,
    actorId: string,
    dto: CreateServiceDto,
  ): Promise<CatalogService> {
    const validated = createServiceSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.serviceRepo.findByCode(client, validated.serviceCode);
        if (existing) {
          throw new ConflictError(`Service code '${validated.serviceCode}' is already registered.`);
        }

        const service = await this.serviceRepo.create(client, {
          organizationId: tenantId,
          serviceCode: validated.serviceCode,
          name: validated.name,
          serviceType: validated.serviceType,
          description: validated.description ?? null,
          unitOfMeasure: validated.unitOfMeasure,
          standardHourlyRate: validated.standardHourlyRate,
          currency: validated.currency,
          isActive: validated.isActive,
        });

        await this.rateRepo.recordRateHistory(client, {
          organizationId: tenantId,
          serviceId: service.id,
          previousRate: '0.0000',
          newRate: service.standardHourlyRate,
          currency: service.currency,
          changeReason: 'Initial rate setup',
          changedBy: null,
          effectiveDate: new Date(),
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SERVICE',
          entityId: service.id,
          activityType: 'SERVICE_CREATED',
          actorId,
          description: `Service '${service.name}' (${service.serviceCode}) created.`,
          metadata: { serviceCode: service.serviceCode, rate: service.standardHourlyRate },
        });

        return service;
      },
      { pool: this.pool },
    );
  }

  async updateService(
    tenantId: string,
    actorId: string,
    id: string,
    dto: UpdateServiceDto,
  ): Promise<CatalogService> {
    const validated = updateServiceSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.serviceRepo.findById(client, id);
        if (!existing) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }

        const updated = await this.serviceRepo.update(client, id, validated);
        if (!updated) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SERVICE',
          entityId: id,
          activityType: 'SERVICE_UPDATED',
          actorId,
          description: `Service '${updated.name}' updated.`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async updateServiceRate(
    tenantId: string,
    actorId: string,
    membershipId: string | null,
    id: string,
    dto: UpdateServiceRateDto,
  ): Promise<CatalogService> {
    const validated = updateServiceRateSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.serviceRepo.findById(client, id);
        if (!existing) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }

        const updated = await this.serviceRepo.update(client, id, {
          standardHourlyRate: validated.newRate,
        });

        await this.rateRepo.recordRateHistory(client, {
          organizationId: tenantId,
          serviceId: id,
          previousRate: existing.standardHourlyRate,
          newRate: validated.newRate,
          currency: existing.currency,
          changeReason: validated.changeReason,
          changedBy: membershipId,
          effectiveDate: validated.effectiveDate ? new Date(validated.effectiveDate) : new Date(),
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SERVICE',
          entityId: id,
          activityType: 'SERVICE_RATE_UPDATED',
          actorId,
          description: `Hourly rate for '${existing.name}' updated to ${validated.newRate}.`,
          metadata: { previousRate: existing.standardHourlyRate, newRate: validated.newRate },
        });

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async getService(tenantId: string, id: string): Promise<CatalogService> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const service = await this.serviceRepo.findById(client, id);
        if (!service) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }
        return service;
      },
      { pool: this.pool },
    );
  }

  async getServiceRateHistory(tenantId: string, id: string): Promise<ServiceRateHistory[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const service = await this.serviceRepo.findById(client, id);
        if (!service) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }
        return this.rateRepo.getRateHistory(client, id);
      },
      { pool: this.pool },
    );
  }

  async archiveService(tenantId: string, actorId: string, id: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const service = await this.serviceRepo.findById(client, id);
        if (!service) {
          throw new NotFoundError(`Service with ID '${id}' not found.`);
        }

        await this.serviceRepo.softDelete(client, id);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SERVICE',
          entityId: id,
          activityType: 'SERVICE_ARCHIVED',
          actorId,
          description: `Service '${service.name}' (${service.serviceCode}) archived.`,
          metadata: { serviceCode: service.serviceCode },
        });
      },
      { pool: this.pool },
    );
  }

  async listServices(
    tenantId: string,
    options?: {
      serviceType?: ServiceType;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: CatalogService[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.serviceRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }
}
