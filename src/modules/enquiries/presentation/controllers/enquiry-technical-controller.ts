import { RequirementService } from '../../application/services/requirement-service';
import { ReviewService } from '../../application/services/review-service';
import { ClarificationService } from '../../application/services/clarification-service';
import { DocumentService } from '../../application/services/document-service';
import { EnquiryActivityService } from '../../application/services/enquiry-activity-service';
import { RbacGuard, TenantRequest } from '../../../../modules/organization';
import { CreateRequirementDto } from '../../application/dtos/requirement-dtos';
import { RecordReviewOutcomeDto } from '../../application/dtos/review-dtos';
import {
  RaiseClarificationDto,
  RespondClarificationDto,
} from '../../application/dtos/clarification-dtos';
import {
  RequestUploadUrlDto,
  RecordDocumentMetadataDto,
} from '../../application/dtos/document-dtos';

export class EnquiryTechnicalController {
  constructor(
    private readonly requirementService: RequirementService,
    private readonly reviewService: ReviewService,
    private readonly clarificationService: ClarificationService,
    private readonly documentService: DocumentService,
    private readonly activityService: EnquiryActivityService,
  ) {}

  async addRequirement(req: TenantRequest, enquiryId: string, body: CreateRequirementDto) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const reqItem = await this.requirementService.addRequirement(
      tenantId,
      actorId,
      enquiryId,
      body,
    );
    return { success: true, data: reqItem };
  }

  async listRequirements(req: TenantRequest, enquiryId: string) {
    RbacGuard.assertPermission(req, 'enquiry:read');
    const tenantId = req.tenant!.id;
    const items = await this.requirementService.listRequirements(tenantId, enquiryId);
    return { success: true, data: items };
  }

  async submitForReview(req: TenantRequest, enquiryId: string, reviewerId: string) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const review = await this.reviewService.submitForReview(
      tenantId,
      actorId,
      enquiryId,
      reviewerId,
    );
    return { success: true, data: review };
  }

  async recordReviewOutcome(req: TenantRequest, reviewId: string, body: RecordReviewOutcomeDto) {
    RbacGuard.assertPermission(req, 'enquiry:review');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const review = await this.reviewService.recordReviewOutcome(tenantId, actorId, reviewId, body);
    return { success: true, data: review };
  }

  async raiseClarification(req: TenantRequest, enquiryId: string, body: RaiseClarificationDto) {
    RbacGuard.assertPermission(req, 'enquiry:clarify');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const clarification = await this.clarificationService.raiseClarification(
      tenantId,
      actorId,
      enquiryId,
      actorId,
      body,
    );
    return { success: true, data: clarification };
  }

  async respondClarification(
    req: TenantRequest,
    clarificationId: string,
    body: RespondClarificationDto,
  ) {
    RbacGuard.assertPermission(req, 'enquiry:clarify');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const updated = await this.clarificationService.respondClarification(
      tenantId,
      actorId,
      clarificationId,
      body,
    );
    return { success: true, data: updated };
  }

  async requestUploadUrl(req: TenantRequest, enquiryId: string, body: RequestUploadUrlDto) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const result = await this.documentService.requestUploadUrl(tenantId, enquiryId, body);
    return { success: true, data: result };
  }

  async recordDocumentMetadata(
    req: TenantRequest,
    enquiryId: string,
    body: RecordDocumentMetadataDto,
  ) {
    RbacGuard.assertPermission(req, 'enquiry:update');
    const tenantId = req.tenant!.id;
    const actorId = req.user!.id;
    const doc = await this.documentService.recordDocumentMetadata(
      tenantId,
      actorId,
      enquiryId,
      body,
    );
    return { success: true, data: doc };
  }

  async getTimeline(req: TenantRequest, enquiryId: string, limit = 50) {
    RbacGuard.assertPermission(req, 'enquiry:read');
    const tenantId = req.tenant!.id;
    const items = await this.activityService.getTimeline(tenantId, enquiryId, limit);
    return { success: true, data: items };
  }
}
