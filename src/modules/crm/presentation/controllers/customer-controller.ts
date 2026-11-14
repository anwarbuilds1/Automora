import { CustomerService } from '../../application/services/customer-service';
import { ContactService } from '../../application/services/contact-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CreateContactDto,
  UpdateContactDto,
} from '../../application/dtos/customer-dtos';

export class CustomerController {
  constructor(
    private readonly customerService: CustomerService,
    private readonly contactService: ContactService,
  ) {}

  async createCustomer(req: TenantRequest, body: CreateCustomerDto) {
    RbacGuard.assertPermission(req, 'customer:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const customer = await this.customerService.createCustomer(tenantId, actorId, body);
    return { success: true, data: customer };
  }

  async updateCustomer(req: TenantRequest, customerId: string, body: UpdateCustomerDto) {
    RbacGuard.assertPermission(req, 'customer:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.customerService.updateCustomer(tenantId, actorId, customerId, body);
    return { success: true, data: updated };
  }

  async getCustomer(req: TenantRequest, customerId: string) {
    RbacGuard.assertPermission(req, 'customer:read');
    const tenantId = req.tenant!.id;
    const result = await this.customerService.getCustomer(tenantId, customerId);
    return { success: true, data: result };
  }

  async listCustomers(
    req: TenantRequest,
    query?: { status?: string; search?: string; limit?: number; offset?: number },
  ) {
    RbacGuard.assertPermission(req, 'customer:read');
    const tenantId = req.tenant!.id;
    const result = await this.customerService.listCustomers(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }

  async deleteCustomer(req: TenantRequest, customerId: string) {
    RbacGuard.assertPermission(req, 'customer:delete');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    await this.customerService.deleteCustomer(tenantId, actorId, customerId);
    return { success: true, message: 'Customer archived successfully.' };
  }

  async addContact(req: TenantRequest, customerId: string, body: CreateContactDto) {
    RbacGuard.assertPermission(req, 'customer:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const contact = await this.contactService.addContact(tenantId, actorId, customerId, body);
    return { success: true, data: contact };
  }

  async updateContact(req: TenantRequest, contactId: string, body: UpdateContactDto) {
    RbacGuard.assertPermission(req, 'customer:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const contact = await this.contactService.updateContact(tenantId, actorId, contactId, body);
    return { success: true, data: contact };
  }
}
