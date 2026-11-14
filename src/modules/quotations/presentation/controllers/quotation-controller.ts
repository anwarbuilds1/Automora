import { RbacGuard, TenantRequest } from '../../../organization';
import { QuotationService } from '../../application/services/quotation-service';
import { QuotationEnquiryService } from '../../application/services/quotation-enquiry-service';
import {
  CreateQuotationDto,
  CreateQuotationFromEnquiryDto,
} from '../../application/dtos/quotation-dtos';
import { QuotationMaskingHelper } from './quotation-masking-helper';

export class QuotationController {
  constructor(
    private readonly quotationService: QuotationService,
    private readonly quotationEnquiryService: QuotationEnquiryService,
  ) {}

  async createQuotation(req: TenantRequest, body: CreateQuotationDto) {
    RbacGuard.assertPermission(req, 'quotation:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.quotationService.createQuotation(tenantId, actorId, body);
    return {
      success: true,
      data: {
        quotation: result.quotation,
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
      },
    };
  }

  async createFromEnquiry(req: TenantRequest, body: CreateQuotationFromEnquiryDto) {
    RbacGuard.assertPermission(req, 'quotation:create');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.quotationEnquiryService.createQuotationFromEnquiry(
      tenantId,
      actorId,
      body,
    );
    return {
      success: true,
      data: {
        quotation: result.quotation,
        version: QuotationMaskingHelper.maskVersion(result.version, hasCostAccess),
      },
    };
  }

  async getQuotation(req: TenantRequest, id: string) {
    RbacGuard.assertPermission(req, 'quotation:read_commercial');
    const tenantId = req.tenant!.id;
    const hasCostAccess = QuotationMaskingHelper.hasCostMarginAccess(req);
    const result = await this.quotationService.getQuotationWithActiveVersion(tenantId, id);
    return {
      success: true,
      data: {
        quotation: result.quotation,
        activeVersion: result.activeVersion
          ? QuotationMaskingHelper.maskVersion(result.activeVersion, hasCostAccess)
          : null,
      },
    };
  }

  async listQuotations(
    req: TenantRequest,
    query?: { customerId?: string; enquiryId?: string; status?: string },
  ) {
    RbacGuard.assertPermission(req, 'quotation:read_commercial');
    const tenantId = req.tenant!.id;
    const result = await this.quotationService.listQuotations(tenantId, query);
    return { success: true, data: result };
  }

  async cancelQuotation(req: TenantRequest, id: string, reason?: string) {
    RbacGuard.assertPermission(req, 'quotation:cancel');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const result = await this.quotationService.cancelQuotation(tenantId, actorId, id, reason);
    return { success: true, data: result };
  }
}
