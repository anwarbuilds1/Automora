import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresLeadRepository } from '../../infrastructure/repositories/postgres-lead-repository';
import { PostgresActivityRepository } from '../../infrastructure/repositories/postgres-activity-repository';
import { Lead, validateLeadTransition } from '../../domain/entities/lead';
import { CrmActivity } from '../../domain/entities/activity';
import { verifyActiveMembership } from './member-validator';
import { logLeadActivity } from './lead-activity-helper';
import {
  CreateLeadDto,
  createLeadSchema,
  UpdateLeadDto,
  updateLeadSchema,
  TransitionLeadStatusDto,
  transitionLeadStatusSchema,
  AssignLeadDto,
  assignLeadSchema,
} from '../dtos/lead-dtos';

export class LeadService {
  constructor(
    private readonly leadRepo: PostgresLeadRepository,
    private readonly activityRepo: PostgresActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createLead(tenantId: string, actorId: string, dto: CreateLeadDto): Promise<Lead> {
    const validated = createLeadSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        if (validated.assignedTo) {
          await verifyActiveMembership(client, validated.assignedTo);
        }

        const lead = await this.leadRepo.create(client, {
          organizationId: tenantId,
          title: validated.title,
          source: validated.source,
          customerId: validated.customerId,
          contactId: validated.contactId,
          companyName: validated.companyName,
          contactName: validated.contactName,
          contactEmail: validated.contactEmail,
          contactPhone: validated.contactPhone,
          description: validated.description,
          requirements: validated.requirements,
          assignedTo: validated.assignedTo,
          priority: validated.priority,
          status: 'NEW',
          estimatedValue: validated.estimatedValue,
          currency: validated.currency,
          nextFollowUpAt: validated.nextFollowUpAt,
        });

        await logLeadActivity(
          this.activityRepo,
          client,
          tenantId,
          lead.id,
          actorId,
          'lead:created',
          `Lead '${lead.title}' created with status 'NEW'`,
          { source: lead.source, priority: lead.priority },
        );

        return lead;
      },
      { pool: this.pool },
    );
  }

  async updateLead(
    tenantId: string,
    actorId: string,
    leadId: string,
    dto: UpdateLeadDto,
  ): Promise<Lead> {
    const validated = updateLeadSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.leadRepo.findById(client, leadId);
        if (!existing) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        if (validated.assignedTo && validated.assignedTo !== existing.assignedTo) {
          await verifyActiveMembership(client, validated.assignedTo);
        }

        const updated = await this.leadRepo.update(client, leadId, validated);
        if (!updated) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        await logLeadActivity(
          this.activityRepo,
          client,
          tenantId,
          leadId,
          actorId,
          'lead:updated',
          `Lead '${updated.title}' details updated`,
          { updates: validated },
        );

        return updated;
      },
      { pool: this.pool },
    );
  }

  async assignLead(
    tenantId: string,
    actorId: string,
    leadId: string,
    dto: AssignLeadDto,
  ): Promise<Lead> {
    const validated = assignLeadSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.leadRepo.findById(client, leadId);
        if (!existing) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        await verifyActiveMembership(client, validated.assignedTo);

        const updated = await this.leadRepo.update(client, leadId, {
          assignedTo: validated.assignedTo,
        });

        await logLeadActivity(
          this.activityRepo,
          client,
          tenantId,
          leadId,
          actorId,
          'lead:assigned',
          `Lead '${existing.title}' reassigned`,
          { assignedTo: validated.assignedTo, previous: existing.assignedTo },
        );

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async transitionStatus(
    tenantId: string,
    actorId: string,
    leadId: string,
    dto: TransitionLeadStatusDto,
  ): Promise<Lead> {
    const validated = transitionLeadStatusSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.leadRepo.findById(client, leadId);
        if (!existing) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        validateLeadTransition(existing.status, validated.status, {
          lostReason: validated.lostReason,
        });

        const updates: Partial<Lead> = { status: validated.status };
        if (validated.status === 'DISQUALIFIED') {
          updates.disqualifiedAt = new Date();
          updates.lostReason = validated.lostReason;
        } else if (validated.status === 'CONVERTED') {
          updates.convertedAt = new Date();
        }

        const updated = await this.leadRepo.update(client, leadId, updates);

        await logLeadActivity(
          this.activityRepo,
          client,
          tenantId,
          leadId,
          actorId,
          'lead:status_changed',
          `Lead status transitioned from '${existing.status}' to '${validated.status}'`,
          { from: existing.status, to: validated.status, lostReason: validated.lostReason },
        );

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async getLead(
    tenantId: string,
    leadId: string,
  ): Promise<{ lead: Lead; activities: CrmActivity[] }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const lead = await this.leadRepo.findById(client, leadId);
        if (!lead) {
          throw new NotFoundError(`Lead with ID '${leadId}' was not found.`);
        }

        const activities = await this.activityRepo.listByEntity(client, 'LEAD', leadId);
        return { lead, activities };
      },
      { pool: this.pool },
    );
  }

  async listLeads(
    tenantId: string,
    options?: {
      status?: string;
      priority?: string;
      assignedTo?: string;
      search?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: Lead[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.leadRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }
}
