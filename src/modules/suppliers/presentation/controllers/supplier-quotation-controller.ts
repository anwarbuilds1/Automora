import { SupplierQuotationService } from '../../application/services/supplier-quotation-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import { SupplierQuotationStatus } from '../../domain/entities/supplier-quotation';
import {
  CreateSupplierQuotationDto,
  ReviseSupplierQuotationDto,
  MapSupplierProductDto,
} from '../../application/dtos/supplier-quotation-dtos';

export class SupplierQuotationController {
  constructor(private readonly quotationService: SupplierQuotationService) {}

  async createQuotation(req: TenantRequest, body: CreateSupplierQuotationDto) {
    RbacGuard.assertPermission(req, 'supplier:quote');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const result = await this.quotationService.createQuotation(tenantId, actorId, body);
    return { success: true, data: result.quotation, items: result.items };
  }

  async reviseQuotation(req: TenantRequest, quotationId: string, body: ReviseSupplierQuotationDto) {
    RbacGuard.assertPermission(req, 'supplier:quote');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const result = await this.quotationService.reviseQuotation(
      tenantId,
      actorId,
      quotationId,
      body,
    );
    return { success: true, data: result.quotation, items: result.items };
  }

  async getQuotation(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const result = await this.quotationService.getQuotation(tenantId, id);
    return { success: true, data: result.quotation, items: result.items };
  }

  async listQuotations(
    req: TenantRequest,
    query?: {
      supplierId?: string;
      status?: SupplierQuotationStatus;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const result = await this.quotationService.listQuotations(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }

  async mapProduct(req: TenantRequest, supplierId: string, body: MapSupplierProductDto) {
    RbacGuard.assertPermission(req, 'supplier:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const mapping = await this.quotationService.mapProduct(tenantId, actorId, supplierId, body);
    return { success: true, data: mapping };
  }

  async listProductMappings(req: TenantRequest, supplierId: string) {
    RbacGuard.assertPermission(req, 'supplier:read');
    const tenantId = req.tenant!.id;
    const mappings = await this.quotationService.listProductMappings(tenantId, supplierId);
    return { success: true, data: mappings };
  }
}
