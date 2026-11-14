import { Pool, PoolClient } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ValidationError } from '../../../../shared/errors/validation-error';
import { PostgresLeadRepository } from '../../infrastructure/repositories/postgres-lead-repository';
import { PostgresFollowUpRepository } from '../../infrastructure/repositories/postgres-follow-up-repository';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';
import { FollowUp } from '../../domain/entities/follow-up';
import {
  ScheduleFollowUpDto,
  scheduleFollowUpSchema,
  CompleteFollowUpDto,
  completeFollowUpSchema,
} from '../dtos/lead-dtos';

export class FollowUpService {
  constructor(
    private readonly followUpRepo: PostgresFollowUpRepository,
    private readonly leadRepo: PostgresLeadRepository,
    private readonly activityRepo: PostgresActivityRepository,
    private readonly pool: Pool,
  ) {}

  private async verifyActiveMembership(client: PoolClient, membershipId: string): Promise<void> {
    const res = await client.query(
      "SELECT id FROM organization_memberships WHERE id = $1 AND status = 'ACTIVE'",
      [membershipId],
    );
    if (res.rows.length === 0) {
      throw new ValidationError(
        `Assigned employee membership '${membershipId}' not found or inactive.`,
      );
    }
  }

  async scheduleFollowUp(
    tenantId: string,
    actorId: string,
    leadId: string,
    dto: ScheduleFollowUpDto,
  ): Promise<FollowUp> {
    const validated = scheduleFollowUpSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const lead = await this.leadRepo.findById(client, leadId);
        if (!lead) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        if (validated.assignedTo) {
          await this.verifyActiveMembership(client, validated.assignedTo);
        }

        const followUp = await this.followUpRepo.create(client, {
          organizationId: tenantId,
          leadId,
          scheduledAt: validated.scheduledAt,
          assignedTo: validated.assignedTo ?? lead.assignedTo,
          followUpType: validated.followUpType,
          status: 'PENDING',
          notes: validated.notes,
        });

        await this.leadRepo.update(client, leadId, { nextFollowUpAt: validated.scheduledAt });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'FOLLOW_UP',
          entityId: followUp.id,
          actorId,
          activityType: 'follow_up:scheduled',
          description: `Follow-up (${followUp.followUpType}) scheduled for lead '${lead.title}'`,
          metadata: { scheduledAt: followUp.scheduledAt, leadId },
        });

        return followUp;
      },
      { pool: this.pool },
    );
  }

  async completeFollowUp(
    tenantId: string,
    actorId: string,
    followUpId: string,
    dto: CompleteFollowUpDto,
  ): Promise<FollowUp> {
    const validated = completeFollowUpSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const followUp = await this.followUpRepo.findById(client, followUpId);
        if (!followUp) {
          throw new NotFoundError(`Follow-up with ID '${followUpId}' was not found.`);
        }

        const completed = await this.followUpRepo.update(client, followUpId, {
          status: 'COMPLETED',
          outcome: validated.outcome,
          notes: validated.notes ?? followUp.notes,
          completedAt: new Date(),
        });

        if (validated.nextFollowUpAt) {
          await this.leadRepo.update(client, followUp.leadId, {
            nextFollowUpAt: validated.nextFollowUpAt,
          });
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          entityType: 'FOLLOW_UP',
          entityId: followUpId,
          actorId,
          activityType: 'follow_up:completed',
          description: `Follow-up completed with outcome: ${validated.outcome}`,
          metadata: { outcome: validated.outcome, leadId: followUp.leadId },
        });

        return completed!;
      },
      { pool: this.pool },
    );
  }

  async listFollowUpsByLead(tenantId: string, leadId: string): Promise<FollowUp[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.followUpRepo.listByLead(client, leadId);
      },
      { pool: this.pool },
    );
  }

  async listPending(
    tenantId: string,
    options?: { assignedTo?: string; limit?: number },
  ): Promise<FollowUp[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.followUpRepo.listPending(client, options);
      },
      { pool: this.pool },
    );
  }
}
