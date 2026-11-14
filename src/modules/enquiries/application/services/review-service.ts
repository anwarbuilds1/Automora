import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresEnquiryRepository } from '../../infrastructure/repositories/postgres-enquiry-repository';
import { PostgresReviewRepository } from '../../infrastructure/repositories/postgres-review-repository';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { TechnicalReview } from '../../domain/entities/review';
import { verifyActiveMembership } from './member-validator';
import { RecordReviewOutcomeDto, recordReviewOutcomeSchema } from '../dtos/review-dtos';

export class ReviewService {
  constructor(
    private readonly reviewRepo: PostgresReviewRepository,
    private readonly enquiryRepo: PostgresEnquiryRepository,
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly pool: Pool,
  ) {}

  async submitForReview(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    reviewerId: string,
  ): Promise<TechnicalReview> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        if (!enquiry) {
          throw new NotFoundError(`Enquiry with ID '${enquiryId}' was not found.`);
        }

        await verifyActiveMembership(client, reviewerId);

        await this.enquiryRepo.update(client, enquiryId, {
          technicalReviewerId: reviewerId,
          status: 'UNDER_REVIEW',
        });

        const review = await this.reviewRepo.create(client, {
          organizationId: tenantId,
          enquiryId,
          reviewerId,
          reviewStatus: 'IN_PROGRESS',
          feasibilityAssessment: 'FEASIBLE',
          reviewDate: new Date(),
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId,
          actorId,
          activityType: 'enquiry:submitted_for_review',
          description: `Enquiry submitted for technical review to engineer '${reviewerId}'`,
          metadata: { reviewerId, reviewId: review.id },
        });

        return review;
      },
      { pool: this.pool },
    );
  }

  async recordReviewOutcome(
    tenantId: string,
    actorId: string,
    reviewId: string,
    dto: RecordReviewOutcomeDto,
  ): Promise<TechnicalReview> {
    const validated = recordReviewOutcomeSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const review = await this.reviewRepo.findById(client, reviewId);
        if (!review) {
          throw new NotFoundError(`Technical review with ID '${reviewId}' was not found.`);
        }

        const updatedReview = await this.reviewRepo.update(client, reviewId, {
          reviewStatus: validated.reviewStatus,
          feasibilityAssessment: validated.feasibilityAssessment,
          outcome: validated.outcome,
          technicalObservations: validated.technicalObservations,
          missingInformation: validated.missingInformation,
        });

        // Sync enquiry status based on outcome
        let newEnquiryStatus:
          'TECHNICALLY_ACCEPTED' | 'TECHNICALLY_REJECTED' | 'CLARIFICATION_REQUIRED';
        if (validated.outcome === 'ACCEPTED') {
          newEnquiryStatus = 'TECHNICALLY_ACCEPTED';
        } else if (validated.outcome === 'REJECTED') {
          newEnquiryStatus = 'TECHNICALLY_REJECTED';
        } else {
          newEnquiryStatus = 'CLARIFICATION_REQUIRED';
        }

        await this.enquiryRepo.update(client, review.enquiryId, {
          status: newEnquiryStatus,
          rejectionReason:
            validated.outcome === 'REJECTED'
              ? (validated.technicalObservations ?? 'Rejected during technical review')
              : undefined,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId: review.enquiryId,
          actorId,
          activityType: 'enquiry:review_recorded',
          description: `Technical review outcome recorded: ${validated.outcome} (${validated.feasibilityAssessment})`,
          metadata: { reviewId, outcome: validated.outcome, status: newEnquiryStatus },
        });

        return updatedReview!;
      },
      { pool: this.pool },
    );
  }

  async listReviewsByEnquiry(tenantId: string, enquiryId: string): Promise<TechnicalReview[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.reviewRepo.listByEnquiry(client, enquiryId);
      },
      { pool: this.pool },
    );
  }
}
