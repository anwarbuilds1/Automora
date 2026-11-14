import { SupplierService } from '../../application/services/supplier-service';
import { SupplierContactService } from '../../application/services/supplier-contact-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import { SupplierStatus, SupplierType } from '../../domain/entities/supplier';
import {
  CreateSupplierDto,
  UpdateSupplierDto,
  CreateSupplierContactDto,
  UpdateSupplierContactDto,
} from '../../application/dtos/supplier-dtos';

export class SupplierController {
  constructor(
    private readonly supplierService: SupplierService,
    private readonly contactService: SupplierContactService,
  ) {}

  async createSupplier(req: TenantRequest, body: CreateSupplierDto) {
    RbacGuard.assertPermission(req, 'supplier:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const supplier = await this.supplierService.createSupplier(tenantId, actorId, body);
    return { success: true, data: supplier };
  }

  async updateSupplier(req: TenantRequest, id: string, body: UpdateSupplierDto) {
    RbacGuard.assertPermission(req, 'supplier:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.supplierService.updateSupplier(tenantId, actorId, id, body);
    return { success: true, data: updated };
  }

  async getSupplier(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const supplier = await this.supplierService.getSupplier(tenantId, id);
    return { success: true, data: supplier };
  }

  async listSuppliers(
    req: TenantRequest,
    query?: {
      search?: string;
      status?: SupplierStatus;
      supplierType?: SupplierType;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const result = await this.supplierService.listSuppliers(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }

  async archiveSupplier(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'supplier:delete');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    await this.supplierService.archiveSupplier(tenantId, actorId, id);
    return { success: true, message: 'Supplier archived successfully.' };
  }

  async addContact(req: TenantRequest, supplierId: string, body: CreateSupplierContactDto) {
    RbacGuard.assertPermission(req, 'supplier:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const contact = await this.contactService.addContact(tenantId, actorId, supplierId, body);
    return { success: true, data: contact };
  }

  async updateContact(req: TenantRequest, contactId: string, body: UpdateSupplierContactDto) {
    RbacGuard.assertPermission(req, 'supplier:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.contactService.updateContact(tenantId, actorId, contactId, body);
    return { success: true, data: updated };
  }

  async listContacts(req: TenantRequest, supplierId: string) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const contacts = await this.contactService.listContacts(tenantId, supplierId);
    return { success: true, data: contacts };
  }

  async deleteContact(req: TenantRequest, contactId: string) {
    RbacGuard.assertPermission(req, 'supplier:delete');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    await this.contactService.deleteContact(tenantId, actorId, contactId);
    return { success: true, message: 'Contact removed successfully.' };
  }
}
