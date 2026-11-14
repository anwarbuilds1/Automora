import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresSupplierRepository } from '../../infrastructure/repositories/postgres-supplier-repository';
import { PostgresSupplierActivityRepository } from '../../infrastructure/repositories/postgres-supplier-activity-repository';
import { Supplier, SupplierStatus, SupplierType } from '../../domain/entities/supplier';
import {
  CreateSupplierDto,
  createSupplierSchema,
  UpdateSupplierDto,
  updateSupplierSchema,
} from '../dtos/supplier-dtos';

export class SupplierService {
  constructor(
    private readonly supplierRepo: PostgresSupplierRepository,
    private readonly activityRepo: PostgresSupplierActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createSupplier(
    tenantId: string,
    actorId: string,
    dto: CreateSupplierDto,
  ): Promise<Supplier> {
    const validated = createSupplierSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.supplierRepo.findByCode(client, validated.code);
        if (existing) {
          throw new ConflictError(`Supplier code '${validated.code}' is already registered.`);
        }

        const supplier = await this.supplierRepo.create(client, {
          organizationId: tenantId,
          name: validated.name,
          code: validated.code,
          supplierType: validated.supplierType,
          taxId: validated.taxId ?? null,
          currency: validated.currency,
          paymentTerms: validated.paymentTerms,
          status: validated.status,
          rating: validated.rating ?? null,
          notes: validated.notes ?? null,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: supplier.id,
          activityType: 'SUPPLIER_CREATED',
          actorId,
          description: `Supplier '${supplier.name}' (${supplier.code}) created.`,
          metadata: { code: supplier.code },
        });

        return supplier;
      },
      { pool: this.pool },
    );
  }

  async updateSupplier(
    tenantId: string,
    actorId: string,
    id: string,
    dto: UpdateSupplierDto,
  ): Promise<Supplier> {
    const validated = updateSupplierSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.supplierRepo.findById(client, id);
        if (!existing) {
          throw new NotFoundError(`Supplier with ID '${id}' not found.`);
        }

        const updated = await this.supplierRepo.update(client, id, validated);
        if (!updated) {
          throw new NotFoundError(`Supplier with ID '${id}' not found.`);
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: id,
          activityType: 'SUPPLIER_UPDATED',
          actorId,
          description: `Supplier '${updated.name}' updated.`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async getSupplier(tenantId: string, id: string): Promise<Supplier> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const supplier = await this.supplierRepo.findById(client, id);
        if (!supplier) {
          throw new NotFoundError(`Supplier with ID '${id}' not found.`);
        }
        return supplier;
      },
      { pool: this.pool },
    );
  }

  async listSuppliers(
    tenantId: string,
    options?: {
      search?: string;
      status?: SupplierStatus;
      supplierType?: SupplierType;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: Supplier[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.supplierRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }

  async archiveSupplier(tenantId: string, actorId: string, id: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const supplier = await this.supplierRepo.findById(client, id);
        if (!supplier) {
          throw new NotFoundError(`Supplier with ID '${id}' not found.`);
        }

        await this.supplierRepo.softDelete(client, id);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: id,
          activityType: 'SUPPLIER_ARCHIVED',
          actorId,
          description: `Supplier '${supplier.name}' (${supplier.code}) archived.`,
          metadata: { code: supplier.code },
        });
      },
      { pool: this.pool },
    );
  }
}
