import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { DomainError } from '../../../../shared/errors/domain-error';
import { CustomerService } from '../../../crm';
import {
  EnquiryRequirement,
  EnquiryService,
  RequirementService,
  ReviewService,
} from '../../../enquiries';
import { PostgresQuotationRepository } from '../../infrastructure/repositories/postgres-quotation-repository';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { Quotation } from '../../domain/entities/quotation';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import {
  CreateQuotationFromEnquiryDto,
  createQuotationFromEnquirySchema,
} from '../dtos/quotation-dtos';

export class QuotationEnquiryService {
  constructor(
    private readonly quotationRepo: PostgresQuotationRepository,
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly customerService: CustomerService,
    private readonly enquiryService: EnquiryService,
    private readonly reviewService: ReviewService,
    private readonly requirementService: RequirementService,
    private readonly pool: Pool,
  ) {}

  async createQuotationFromEnquiry(
    tenantId: string,
    actorId: string,
    dto: CreateQuotationFromEnquiryDto,
  ): Promise<{ quotation: Quotation; version: QuotationVersion }> {
    const validated = createQuotationFromEnquirySchema.parse(dto);

    // 1. Fetch enquiry via public API
    const enquiry = await this.enquiryService.getEnquiry(tenantId, validated.enquiryId);

    // 2. Invariant: Customer must be ACTIVE
    const { customer, contacts } = await this.customerService.getCustomer(
      tenantId,
      enquiry.customerId,
    );
    if (customer.status !== 'ACTIVE') {
      throw new DomainError('Cannot quote for INACTIVE or BLOCKED customer.');
    }

    const contactId = enquiry.contactId ?? contacts[0]?.id;
    if (!contactId) {
      throw new DomainError('Customer has no registered contact for quotation.');
    }

    // 3. Invariant: Enquiry must be QUOTATION_READY
    if (enquiry.status !== 'QUOTATION_READY') {
      throw new DomainError('Cannot quote an enquiry that is not QUOTATION_READY.');
    }

    // 4. Invariant: Latest technical review must be ACCEPTED
    const reviews = await this.reviewService.listReviewsByEnquiry(tenantId, enquiry.id);
    const latestReview = reviews[reviews.length - 1];
    if (!latestReview || latestReview.outcome !== 'ACCEPTED') {
      throw new DomainError('Technical review must be ACCEPTED prior to quotation.');
    }

    // 5. Invariant: No mandatory requirement can be NOT_FEASIBLE
    const requirements: EnquiryRequirement[] = await this.requirementService.listRequirements(
      tenantId,
      enquiry.id,
    );
    const infeasibleMandatory = requirements.find(
      (r: EnquiryRequirement) => r.isMandatory && r.status === 'NOT_FEASIBLE',
    );
    if (infeasibleMandatory) {
      throw new DomainError('Unresolved infeasible requirements block quotation.');
    }

    // 6. Deep Technical Scope Snapshot
    const technicalScopeSnapshot = {
      sourceEnquiryId: enquiry.id,
      sourceEnquiryNumber: enquiry.enquiryNumber,
      sourceEnquiryUpdatedAt: enquiry.updatedAt.toISOString(),
      technicalReviewId: latestReview.id,
      applicationType: enquiry.applicationType,
      plantSiteInfo: enquiry.plantSiteInfo,
      specifications: requirements.map((r: EnquiryRequirement) => ({
        requirementId: r.id,
        title: r.title,
        technicalParameter: r.technicalParameter,
        requiredValue: r.requiredValue,
        unit: r.unit,
        isMandatory: r.isMandatory,
        status: r.status,
      })),
    };

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + validated.validityDays);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        // 7. Create Quotation Container
        const quotation = await this.quotationRepo.create(client, {
          organizationId: tenantId,
          quotationNumber: validated.quotationNumber,
          customerId: enquiry.customerId,
          contactId,
          enquiryId: enquiry.id,
          leadId: enquiry.leadId ?? null,
          currentVersionId: null,
          currentVersionNumber: 0,
          status: 'DRAFT',
          createdBy: actorId,
        });

        // 8. Create Rev 0 with frozen technical scope snapshot
        const version = await this.versionRepo.create(client, {
          organizationId: tenantId,
          quotationId: quotation.id,
          versionNumber: 0,
          status: 'DRAFT',
          currency: validated.currency,
          exchangeRate: validated.exchangeRate,
          exchangeRateBufferPercent: '0.00',
          changeReason: `Initial quotation from enquiry ${enquiry.enquiryNumber}`,
          previousVersionId: null,
          sourceEnquiryReviewId: latestReview.id,
          pricingMode: validated.pricingMode,
          taxTreatment: validated.taxTreatment,
          targetGrossMarginPercent: validated.targetGrossMarginPercent,
          targetMarkupPercent: validated.targetMarkupPercent,
          projectDiscountPercent: '0.00',
          projectDiscountAmount: '0.0000',
          outboundFreight: '0.0000',
          validityDays: validated.validityDays,
          validUntil,
          paymentTerms: validated.paymentTerms ?? null,
          deliveryTerms: validated.deliveryTerms ?? null,
          warrantyTerms: validated.warrantyTerms ?? null,
          baseSubtotal: '0.0000',
          optionalItemsSubtotal: '0.0000',
          baseTaxes: '0.0000',
          optionalItemsTaxes: '0.0000',
          baseGrandTotal: '0.0000',
          combinedIndicativeTotal: '0.0000',
          totalCost: '0.0000',
          trueGrossProfit: '0.0000',
          trueGrossMarginPercent: null,
          trueMarkupPercent: null,
          technicalScopeSnapshot,
          commercialTermsSnapshot: {
            paymentTerms: validated.paymentTerms,
            deliveryTerms: validated.deliveryTerms,
            warrantyTerms: validated.warrantyTerms,
          },
          financialCalculationSnapshot: {},
          approvalProofDigest: null,
          approvalProof: null,
          createdBy: actorId,
          approvedBy: null,
          approvedAt: null,
        });

        const updatedQuotation = await this.quotationRepo.updateCurrentVersion(
          client,
          quotation.id,
          version.id,
          0,
        );

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId: quotation.id,
          quotationVersionId: version.id,
          activityType: 'QUOTATION_CREATED_FROM_ENQUIRY',
          actorId,
          description: `Quotation ${quotation.quotationNumber} initialized from enquiry ${enquiry.enquiryNumber}.`,
          metadata: { enquiryId: enquiry.id, enquiryNumber: enquiry.enquiryNumber },
        });

        return { quotation: updatedQuotation, version };
      },
      { pool: this.pool },
    );
  }
}
