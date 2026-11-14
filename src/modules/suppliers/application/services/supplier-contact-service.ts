import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresSupplierRepository } from '../../infrastructure/repositories/postgres-supplier-repository';
import { PostgresSupplierContactRepository } from '../../infrastructure/repositories/postgres-supplier-contact-repository';
import { PostgresSupplierActivityRepository } from '../../infrastructure/repositories/postgres-supplier-activity-repository';
import { SupplierContact } from '../../domain/entities/supplier';
import {
  CreateSupplierContactDto,
  createSupplierContactSchema,
  UpdateSupplierContactDto,
  updateSupplierContactSchema,
} from '../dtos/supplier-dtos';

export class SupplierContactService {
  constructor(
    private readonly supplierRepo: PostgresSupplierRepository,
    private readonly contactRepo: PostgresSupplierContactRepository,
    private readonly activityRepo: PostgresSupplierActivityRepository,
    private readonly pool: Pool,
  ) {}

  async addContact(
    tenantId: string,
    actorId: string,
    supplierId: string,
    dto: CreateSupplierContactDto,
  ): Promise<SupplierContact> {
    const validated = createSupplierContactSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const supplier = await this.supplierRepo.findById(client, supplierId);
        if (!supplier) {
          throw new NotFoundError(`Supplier with ID '${supplierId}' not found.`);
        }

        const contact = await this.contactRepo.create(client, {
          organizationId: tenantId,
          supplierId,
          name: validated.name,
          designation: validated.designation ?? null,
          department: validated.department ?? null,
          email: validated.email ?? null,
          phone: validated.phone ?? null,
          isPrimary: validated.isPrimary,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: supplierId,
          activityType: 'CONTACT_ADDED',
          actorId,
          description: `Contact '${contact.name}' added to supplier '${supplier.name}'.`,
          metadata: { contactId: contact.id },
        });

        return contact;
      },
      { pool: this.pool },
    );
  }

  async updateContact(
    tenantId: string,
    actorId: string,
    contactId: string,
    dto: UpdateSupplierContactDto,
  ): Promise<SupplierContact> {
    const validated = updateSupplierContactSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.contactRepo.findById(client, contactId);
        if (!existing) {
          throw new NotFoundError(`Supplier contact with ID '${contactId}' not found.`);
        }

        const updated = await this.contactRepo.update(client, contactId, validated);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: existing.supplierId,
          activityType: 'CONTACT_UPDATED',
          actorId,
          description: `Contact '${existing.name}' updated.`,
          metadata: { contactId },
        });

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async listContacts(tenantId: string, supplierId: string): Promise<SupplierContact[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.contactRepo.listBySupplier(client, supplierId);
      },
      { pool: this.pool },
    );
  }

  async deleteContact(tenantId: string, actorId: string, contactId: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.contactRepo.findById(client, contactId);
        if (!existing) {
          throw new NotFoundError(`Supplier contact with ID '${contactId}' not found.`);
        }
        await this.contactRepo.softDelete(client, contactId);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'SUPPLIER',
          entityId: existing.supplierId,
          activityType: 'CONTACT_DELETED',
          actorId,
          description: `Contact '${existing.name}' removed.`,
          metadata: { contactId },
        });
      },
      { pool: this.pool },
    );
  }
}
