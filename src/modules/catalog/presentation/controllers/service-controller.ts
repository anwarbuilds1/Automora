import { ServiceCatalogService } from '../../application/services/service-catalog-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import { ServiceType } from '../../domain/entities/catalog-service';
import {
  CreateServiceDto,
  UpdateServiceDto,
  UpdateServiceRateDto,
} from '../../application/dtos/service-dtos';

export class ServiceController {
  constructor(private readonly serviceService: ServiceCatalogService) {}

  async createService(req: TenantRequest, body: CreateServiceDto) {
    RbacGuard.assertPermission(req, 'catalog:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const service = await this.serviceService.createService(tenantId, actorId, body);
    return { success: true, data: service };
  }

  async updateService(req: TenantRequest, id: string, body: UpdateServiceDto) {
    RbacGuard.assertPermission(req, 'catalog:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.serviceService.updateService(tenantId, actorId, id, body);
    return { success: true, data: updated };
  }

  async updateRate(req: TenantRequest, id: string, body: UpdateServiceRateDto) {
    RbacGuard.assertPermission(req, 'catalog:manage_prices');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.serviceService.updateServiceRate(tenantId, actorId, null, id, body);
    return { success: true, data: updated };
  }

  async getService(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const service = await this.serviceService.getService(tenantId, id);
    return { success: true, data: service };
  }

  async getRateHistory(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const history = await this.serviceService.getServiceRateHistory(tenantId, id);
    return { success: true, data: history };
  }

  async archiveService(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'catalog:delete');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    await this.serviceService.archiveService(tenantId, actorId, id);
    return { success: true, message: 'Service archived successfully.' };
  }

  async listServices(
    req: TenantRequest,
    query?: {
      serviceType?: ServiceType;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'catalog:read');
    const tenantId = req.tenant!.id;
    const result = await this.serviceService.listServices(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }
}
