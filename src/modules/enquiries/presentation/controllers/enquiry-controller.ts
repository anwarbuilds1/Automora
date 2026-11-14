import { EnquiryService } from '../../application/services/enquiry-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import {
  CreateEnquiryDto,
  UpdateEnquiryDto,
  AssignReviewerDto,
  TransitionEnquiryStatusDto,
} from '../../application/dtos/enquiry-dtos';

export class EnquiryController {
  constructor(private readonly enquiryService: EnquiryService) {}

  async createEnquiry(req: TenantRequest, body: CreateEnquiryDto) {
    RbacGuard.assertPermission(req, 'enquiry:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const enquiry = await this.enquiryService.createEnquiry(tenantId, actorId, body);
    return { success: true, data: enquiry };
  }

  async updateEnquiry(req: TenantRequest, enquiryId: string, body: UpdateEnquiryDto) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.enquiryService.updateEnquiry(tenantId, actorId, enquiryId, body);
    return { success: true, data: updated };
  }

  async getEnquiry(req: TenantRequest, enquiryId: string) {
    RbacGuard.assertPermission(req, 'enquiry:read');
    const tenantId = req.tenant!.id;
    const enquiry = await this.enquiryService.getEnquiry(tenantId, enquiryId);
    return { success: true, data: enquiry };
  }

  async listEnquiries(
    req: TenantRequest,
    query?: {
      status?: string;
      priority?: string;
      customerId?: string;
      salesOwnerId?: string;
      technicalReviewerId?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ) {
    RbacGuard.assertPermission(req, 'enquiry:read');
    const tenantId = req.tenant!.id;
    const result = await this.enquiryService.listEnquiries(tenantId, query);
    return { success: true, data: result.items, total: result.total };
  }

  async assignReviewer(req: TenantRequest, enquiryId: string, body: AssignReviewerDto) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.enquiryService.assignReviewer(tenantId, actorId, enquiryId, body);
    return { success: true, data: updated };
  }

  async transitionStatus(req: TenantRequest, enquiryId: string, body: TransitionEnquiryStatusDto) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.enquiryService.transitionStatus(tenantId, actorId, enquiryId, body);
    return { success: true, data: updated };
  }
}
