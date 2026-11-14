import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresEnquiryRepository } from '../../infrastructure/repositories/postgres-enquiry-repository';
import { PostgresReviewRepository } from '../../infrastructure/repositories/postgres-review-repository';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { TechnicalEnquiry } from '../../domain/entities/enquiry';
import { validateEnquiryTransition } from '../../domain/services/enquiry-state-machine';
import { verifyActiveMembership } from './member-validator';
import { validateCrmReferences } from './crm-validator';
import { logEnquiryActivity } from './enquiry-activity-helper';
import { CrmModule } from '../../../crm';
import {
  CreateEnquiryDto,
  createEnquirySchema,
  UpdateEnquiryDto,
  updateEnquirySchema,
  AssignReviewerDto,
  assignReviewerSchema,
  TransitionEnquiryStatusDto,
  transitionEnquiryStatusSchema,
  EnquiryListOptions,
} from '../dtos/enquiry-dtos';

function assertEnquiryFound<T>(
  entity: T | null | undefined,
  id: string,
): asserts entity is NonNullable<T> {
  if (!entity) {
    throw new NotFoundError(`Enquiry with ID '${id}' was not found.`);
  }
}

export class EnquiryService {
  constructor(
    private readonly enquiryRepo: PostgresEnquiryRepository,
    private readonly reviewRepo: PostgresReviewRepository,
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly crmModule: CrmModule,
    private readonly pool: Pool,
  ) {}

  async createEnquiry(
    tenantId: string,
    actorId: string,
    dto: CreateEnquiryDto,
  ): Promise<TechnicalEnquiry> {
    const validated = createEnquirySchema.parse(dto);
    await validateCrmReferences(
      this.crmModule,
      tenantId,
      validated.customerId,
      validated.contactId,
      validated.leadId,
    );

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        if (validated.salesOwnerId) {
          await verifyActiveMembership(client, validated.salesOwnerId);
        }
        if (validated.technicalReviewerId) {
          await verifyActiveMembership(client, validated.technicalReviewerId);
        }

        const enquiryNumber =
          validated.enquiryNumber ??
          `ENQ-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;

        const existingNum = await this.enquiryRepo.findByNumber(client, enquiryNumber);
        if (existingNum) {
          throw new ConflictError(`Enquiry reference '${enquiryNumber}' is already in use.`);
        }

        const enquiry = await this.enquiryRepo.create(client, {
          ...validated,
          organizationId: tenantId,
          enquiryNumber,
          status: 'RECEIVED',
        });

        await logEnquiryActivity(
          this.activityRepo,
          client,
          tenantId,
          enquiry.id,
          actorId,
          'enquiry:created',
          `Technical enquiry '${enquiry.enquiryNumber}' created: ${enquiry.title}`,
          { customerId: enquiry.customerId, priority: enquiry.priority },
        );

        return enquiry;
      },
      { pool: this.pool },
    );
  }

  async updateEnquiry(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    dto: UpdateEnquiryDto,
  ): Promise<TechnicalEnquiry> {
    const validated = updateEnquirySchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.enquiryRepo.findById(client, enquiryId);
        assertEnquiryFound(existing, enquiryId);

        const updated = await this.enquiryRepo.update(client, enquiryId, validated);
        assertEnquiryFound(updated, enquiryId);

        await logEnquiryActivity(
          this.activityRepo,
          client,
          tenantId,
          enquiryId,
          actorId,
          'enquiry:updated',
          `Enquiry '${existing.enquiryNumber}' details updated`,
          { updates: validated },
        );

        return updated;
      },
      { pool: this.pool },
    );
  }

  async assignReviewer(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    dto: AssignReviewerDto,
  ): Promise<TechnicalEnquiry> {
    const validated = assignReviewerSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.enquiryRepo.findById(client, enquiryId);
        assertEnquiryFound(existing, enquiryId);

        await verifyActiveMembership(client, validated.technicalReviewerId);

        const updated = await this.enquiryRepo.update(client, enquiryId, {
          technicalReviewerId: validated.technicalReviewerId,
        });

        await logEnquiryActivity(
          this.activityRepo,
          client,
          tenantId,
          enquiryId,
          actorId,
          'enquiry:reviewer_assigned',
          `Assigned technical reviewer to enquiry '${existing.enquiryNumber}'`,
          { technicalReviewerId: validated.technicalReviewerId },
        );

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async transitionStatus(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    dto: TransitionEnquiryStatusDto,
  ): Promise<TechnicalEnquiry> {
    const validated = transitionEnquiryStatusSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.enquiryRepo.findById(client, enquiryId);
        assertEnquiryFound(existing, enquiryId);

        const latestReview = await this.reviewRepo.findLatestReview(client, enquiryId);
        const hasAcceptedReview =
          latestReview !== null &&
          (latestReview.reviewStatus === 'ACCEPTED' || latestReview.outcome === 'ACCEPTED');

        validateEnquiryTransition(existing.status, validated.status, {
          rejectionReason: validated.rejectionReason,
          hasAcceptedReview,
        });

        const updates: Partial<TechnicalEnquiry> = { status: validated.status };
        if (validated.status === 'TECHNICALLY_REJECTED') {
          updates.rejectionReason = validated.rejectionReason;
        }

        const updated = await this.enquiryRepo.update(client, enquiryId, updates);
        const actType =
          validated.status === 'QUOTATION_READY'
            ? 'enquiry:quotation_ready'
            : 'enquiry:status_changed';

        await logEnquiryActivity(
          this.activityRepo,
          client,
          tenantId,
          enquiryId,
          actorId,
          actType,
          `Enquiry status changed from '${existing.status}' to '${validated.status}'`,
          { from: existing.status, to: validated.status },
        );

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async getEnquiry(tenantId: string, enquiryId: string): Promise<TechnicalEnquiry> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        assertEnquiryFound(enquiry, enquiryId);
        return enquiry;
      },
      { pool: this.pool },
    );
  }

  async listEnquiries(
    tenantId: string,
    options?: EnquiryListOptions,
  ): Promise<{ items: TechnicalEnquiry[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => this.enquiryRepo.list(client, options),
      { pool: this.pool },
    );
  }
}
