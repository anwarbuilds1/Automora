import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresEnquiryRepository } from '../../infrastructure/repositories/postgres-enquiry-repository';
import { PostgresClarificationRepository } from '../../infrastructure/repositories/postgres-clarification-repository';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { EnquiryClarification } from '../../domain/entities/clarification';
import {
  RaiseClarificationDto,
  raiseClarificationSchema,
  RespondClarificationDto,
  respondClarificationSchema,
} from '../dtos/clarification-dtos';

export class ClarificationService {
  constructor(
    private readonly clarificationRepo: PostgresClarificationRepository,
    private readonly enquiryRepo: PostgresEnquiryRepository,
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly pool: Pool,
  ) {}

  async raiseClarification(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    raisedByMembershipId: string,
    dto: RaiseClarificationDto,
  ): Promise<EnquiryClarification> {
    const validated = raiseClarificationSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        if (!enquiry) {
          throw new NotFoundError(`Enquiry with ID '${enquiryId}' was not found.`);
        }

        const clarification = await this.clarificationRepo.create(client, {
          organizationId: tenantId,
          enquiryId,
          requirementId: validated.requirementId,
          question: validated.question,
          raisedBy: raisedByMembershipId,
          assignedTo: validated.assignedTo ?? enquiry.salesOwnerId,
          status: 'OPEN',
        });

        // Set enquiry to CLARIFICATION_REQUIRED
        await this.enquiryRepo.update(client, enquiryId, {
          status: 'CLARIFICATION_REQUIRED',
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId,
          actorId,
          activityType: 'enquiry:clarification_raised',
          description: `Clarification raised: "${clarification.question.slice(0, 80)}"`,
          metadata: { clarificationId: clarification.id },
        });

        return clarification;
      },
      { pool: this.pool },
    );
  }

  async respondClarification(
    tenantId: string,
    actorId: string,
    clarificationId: string,
    dto: RespondClarificationDto,
  ): Promise<EnquiryClarification> {
    const validated = respondClarificationSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.clarificationRepo.findById(client, clarificationId);
        if (!existing) {
          throw new NotFoundError(`Clarification with ID '${clarificationId}' was not found.`);
        }

        const updated = await this.clarificationRepo.update(client, clarificationId, {
          customerResponse: validated.customerResponse,
          status: validated.status,
          resolvedAt: validated.status === 'RESOLVED' ? new Date() : undefined,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId: existing.enquiryId,
          actorId,
          activityType: 'enquiry:clarification_answered',
          description: `Customer response recorded for clarification '${clarificationId}'`,
          metadata: { clarificationId, status: validated.status },
        });

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async listClarificationsByEnquiry(
    tenantId: string,
    enquiryId: string,
  ): Promise<EnquiryClarification[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.clarificationRepo.listByEnquiry(client, enquiryId);
      },
      { pool: this.pool },
    );
  }
}
