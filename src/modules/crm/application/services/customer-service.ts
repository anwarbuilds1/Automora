import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresCustomerRepository } from '../../infrastructure/repositories/postgres-customer-repository';
import { PostgresContactRepository } from '../../infrastructure/repositories/postgres-contact-repository';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';
import { Customer } from '../../domain/entities/customer';
import { Contact } from '../../domain/entities/contact';
import {
  CreateCustomerDto,
  createCustomerSchema,
  UpdateCustomerDto,
  updateCustomerSchema,
} from '../dtos/customer-dtos';

export class CustomerService {
  constructor(
    private readonly customerRepo: PostgresCustomerRepository,
    private readonly contactRepo: PostgresContactRepository,
    private readonly activityRepo: PostgresActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createCustomer(
    tenantId: string,
    actorId: string,
    dto: CreateCustomerDto,
  ): Promise<Customer> {
    const validated = createCustomerSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        if (validated.code) {
          const existingCode = await this.customerRepo.findByCode(client, validated.code);
          if (existingCode) {
            throw new ConflictError(`Customer code '${validated.code}' is already in use.`);
          }
        }

        const customer = await this.customerRepo.create(client, {
          organizationId: tenantId,
          name: validated.name,
          code: validated.code,
          customerType: validated.customerType,
          industry: validated.industry,
          gstin: validated.gstin,
          pan: validated.pan,
          billingAddress: validated.billingAddress,
          shippingAddress: validated.shippingAddress,
          status: validated.status,
          notes: validated.notes,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CUSTOMER',
          entityId: customer.id,
          actorId,
          activityType: 'customer:created',
          description: `Customer account '${customer.name}' created`,
          metadata: { customerCode: customer.code, customerType: customer.customerType },
        });

        return customer;
      },
      { pool: this.pool },
    );
  }

  async updateCustomer(
    tenantId: string,
    actorId: string,
    customerId: string,
    dto: UpdateCustomerDto,
  ): Promise<Customer> {
    const validated = updateCustomerSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.customerRepo.findById(client, customerId);
        if (!existing) {
          throw new NotFoundError(`Customer with ID '${customerId}' was not found.`);
        }

        if (validated.code && validated.code !== existing.code) {
          const duplicate = await this.customerRepo.findByCode(client, validated.code);
          if (duplicate && duplicate.id !== customerId) {
            throw new ConflictError(`Customer code '${validated.code}' is already in use.`);
          }
        }

        const updated = await this.customerRepo.update(client, customerId, validated);
        if (!updated) {
          throw new NotFoundError(`Customer with ID '${customerId}' was not found.`);
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CUSTOMER',
          entityId: customerId,
          actorId,
          activityType: 'customer:updated',
          description: `Customer account '${updated.name}' updated`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async getCustomer(
    tenantId: string,
    customerId: string,
  ): Promise<{ customer: Customer; contacts: Contact[] }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const customer = await this.customerRepo.findById(client, customerId);
        if (!customer) {
          throw new NotFoundError(`Customer with ID '${customerId}' was not found.`);
        }

        const contacts = await this.contactRepo.listByCustomer(client, customerId);
        return { customer, contacts };
      },
      { pool: this.pool },
    );
  }

  async listCustomers(
    tenantId: string,
    options?: { status?: string; search?: string; limit?: number; offset?: number },
  ): Promise<{ items: Customer[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.customerRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }

  async deleteCustomer(tenantId: string, actorId: string, customerId: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const customer = await this.customerRepo.findById(client, customerId);
        if (!customer) {
          throw new NotFoundError(`Customer with ID '${customerId}' was not found.`);
        }

        await this.customerRepo.softDelete(client, customerId);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'CUSTOMER',
          entityId: customerId,
          actorId,
          activityType: 'customer:deleted',
          description: `Customer account '${customer.name}' archived`,
          metadata: { customerName: customer.name },
        });
      },
      { pool: this.pool },
    );
  }
}
