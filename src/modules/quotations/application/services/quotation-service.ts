import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { DomainError } from '../../../../shared/errors/domain-error';
import { PostgresQuotationRepository } from '../../infrastructure/repositories/postgres-quotation-repository';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { Quotation } from '../../domain/entities/quotation';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { CreateQuotationDto, createQuotationSchema } from '../dtos/quotation-dtos';

export class QuotationService {
  constructor(
    private readonly quotationRepo: PostgresQuotationRepository,
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createQuotation(
    tenantId: string,
    actorId: string,
    dto: CreateQuotationDto,
  ): Promise<{ quotation: Quotation; version: QuotationVersion }> {
    const validated = createQuotationSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.quotationRepo.findByQuotationNumber(
          client,
          validated.quotationNumber,
        );
        if (existing) {
          throw new ConflictError(
            `Quotation number '${validated.quotationNumber}' is already registered.`,
          );
        }

        const validUntil = new Date();
        validUntil.setDate(validUntil.getDate() + validated.validityDays);

        // 1. Create quotation container
        const quotation = await this.quotationRepo.create(client, {
          organizationId: tenantId,
          quotationNumber: validated.quotationNumber,
          customerId: validated.customerId,
          contactId: validated.contactId,
          enquiryId: validated.enquiryId ?? null,
          leadId: validated.leadId ?? null,
          currentVersionId: null,
          currentVersionNumber: 0,
          status: 'DRAFT',
          createdBy: actorId,
        });

        // 2. Create Rev 0
        const version = await this.versionRepo.create(client, {
          organizationId: tenantId,
          quotationId: quotation.id,
          versionNumber: 0,
          status: 'DRAFT',
          currency: validated.currency,
          exchangeRate: validated.exchangeRate,
          exchangeRateBufferPercent: '0.00',
          changeReason: 'Initial proposal setup',
          previousVersionId: null,
          sourceEnquiryReviewId: null,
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
          technicalScopeSnapshot: {},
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

        // 3. Link active version
        const updatedQuotation = await this.quotationRepo.updateCurrentVersion(
          client,
          quotation.id,
          version.id,
          0,
        );

        // 4. Log activity
        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId: quotation.id,
          quotationVersionId: version.id,
          activityType: 'QUOTATION_CREATED',
          actorId,
          description: `Quotation ${quotation.quotationNumber} initialized (Rev 0).`,
          metadata: { quotationNumber: quotation.quotationNumber },
        });

        return { quotation: updatedQuotation, version };
      },
      { pool: this.pool },
    );
  }

  async getQuotation(tenantId: string, id: string): Promise<Quotation> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const quotation = await this.quotationRepo.findById(client, id);
        if (!quotation) {
          throw new NotFoundError(`Quotation ${id} not found`);
        }
        return quotation;
      },
      { pool: this.pool },
    );
  }

  async getQuotationWithActiveVersion(
    tenantId: string,
    id: string,
  ): Promise<{ quotation: Quotation; activeVersion: QuotationVersion }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const quotation = await this.quotationRepo.findById(client, id);
        if (!quotation) {
          throw new NotFoundError(`Quotation ${id} not found`);
        }
        if (!quotation.currentVersionId) {
          throw new NotFoundError(`Quotation ${id} has no active version`);
        }

        const version = await this.versionRepo.findById(client, quotation.currentVersionId);
        if (!version) {
          throw new NotFoundError(`Active version ${quotation.currentVersionId} not found`);
        }

        return { quotation, activeVersion: version };
      },
      { pool: this.pool },
    );
  }

  async listQuotations(
    tenantId: string,
    filters?: { customerId?: string; enquiryId?: string; status?: string },
  ): Promise<Quotation[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.quotationRepo.list(client, filters);
      },
      { pool: this.pool },
    );
  }

  async cancelQuotation(
    tenantId: string,
    actorId: string,
    id: string,
    reason?: string,
  ): Promise<Quotation> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const quotation = await this.quotationRepo.findById(client, id);
        if (!quotation) {
          throw new NotFoundError(`Quotation ${id} not found`);
        }

        if (['WON', 'CANCELLED'].includes(quotation.status)) {
          throw new DomainError(`Cannot cancel quotation in status '${quotation.status}'`);
        }

        const updated = await this.quotationRepo.updateStatus(client, id, 'CANCELLED');

        if (quotation.currentVersionId) {
          const ver = await this.versionRepo.findById(client, quotation.currentVersionId);
          if (ver && ['DRAFT', 'UNDER_REVIEW'].includes(ver.status)) {
            await this.versionRepo.updateStatus(client, ver.id, 'CANCELLED');
          }
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId: id,
          quotationVersionId: quotation.currentVersionId,
          activityType: 'QUOTATION_CANCELLED',
          actorId,
          description: `Quotation cancelled: ${reason ?? 'No reason provided'}`,
          metadata: { reason },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }
}
