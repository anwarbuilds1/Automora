import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresCustomerRepository } from '../../infrastructure/repositories/postgres-customer-repository';
import { PostgresContactRepository } from '../../infrastructure/repositories/postgres-contact-repository';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';
import { Contact } from '../../domain/entities/contact';
import {
  CreateContactDto,
  createContactSchema,
  UpdateContactDto,
  updateContactSchema,
} from '../dtos/customer-dtos';

export class ContactService {
  constructor(
    private readonly contactRepo: PostgresContactRepository,
    private readonly customerRepo: PostgresCustomerRepository,
    private readonly activityRepo: PostgresActivityRepository,
    private readonly pool: Pool,
  ) {}

  async addContact(
    tenantId: string,
    actorId: string,
    customerId: string,
    dto: CreateContactDto,
  ): Promise<Contact> {
    const validated = createContactSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const customer = await this.customerRepo.findById(client, customerId);
        if (!customer) {
          throw new NotFoundError(`Customer with ID '${customerId}' was not found.`);
        }

        const contact = await this.contactRepo.create(client, {
          organizationId: tenantId,
          customerId,
          firstName: validated.firstName,
          lastName: validated.lastName,
          designation: validated.designation,
          department: validated.department,
          email: validated.email,
          phone: validated.phone,
          mobile: validated.mobile,
          isPrimary: validated.isPrimary,
          status: 'ACTIVE',
          notes: validated.notes,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CONTACT',
          entityId: contact.id,
          actorId,
          activityType: 'contact:added',
          description: `Contact '${contact.firstName} ${contact.lastName}' added to customer '${customer.name}'`,
          metadata: { customerId, isPrimary: contact.isPrimary },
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
    dto: UpdateContactDto,
  ): Promise<Contact> {
    const validated = updateContactSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const updated = await this.contactRepo.update(client, contactId, validated);
        if (!updated) {
          throw new NotFoundError(`Contact with ID '${contactId}' was not found.`);
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CONTACT',
          entityId: contactId,
          actorId,
          activityType: 'contact:updated',
          description: `Contact '${updated.firstName} ${updated.lastName}' details updated`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async listContactsByCustomer(tenantId: string, customerId: string): Promise<Contact[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.contactRepo.listByCustomer(client, customerId);
      },
      { pool: this.pool },
    );
  }

  async getContact(tenantId: string, contactId: string): Promise<Contact> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const contact = await this.contactRepo.findById(client, contactId);
        if (!contact) {
          throw new NotFoundError(`Contact with ID '${contactId}' was not found.`);
        }
        return contact;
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
          throw new NotFoundError(`Contact with ID '${contactId}' was not found.`);
        }

        await this.contactRepo.softDelete(client, contactId);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CONTACT',
          entityId: contactId,
          actorId,
          activityType: 'contact:updated',
          description: `Contact '${existing.firstName} ${existing.lastName}' archived`,
          metadata: { contactId },
        });
      },
      { pool: this.pool },
    );
  }
}
