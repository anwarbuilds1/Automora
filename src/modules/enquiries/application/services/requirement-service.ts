import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresEnquiryRepository } from '../../infrastructure/repositories/postgres-enquiry-repository';
import { PostgresRequirementRepository } from '../../infrastructure/repositories/postgres-requirement-repository';
import { PostgresEnquiryActivityRepository } from '../../infrastructure/repositories/postgres-enquiry-activity-repository';
import { EnquiryRequirement } from '../../domain/entities/requirement';
import {
  CreateRequirementDto,
  createRequirementSchema,
  UpdateRequirementDto,
  updateRequirementSchema,
} from '../dtos/requirement-dtos';

export class RequirementService {
  constructor(
    private readonly requirementRepo: PostgresRequirementRepository,
    private readonly enquiryRepo: PostgresEnquiryRepository,
    private readonly activityRepo: PostgresEnquiryActivityRepository,
    private readonly pool: Pool,
  ) {}

  async addRequirement(
    tenantId: string,
    actorId: string,
    enquiryId: string,
    dto: CreateRequirementDto,
  ): Promise<EnquiryRequirement> {
    const validated = createRequirementSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const enquiry = await this.enquiryRepo.findById(client, enquiryId);
        if (!enquiry) {
          throw new NotFoundError(`Enquiry with ID '${enquiryId}' was not found.`);
        }

        const requirement = await this.requirementRepo.create(client, {
          organizationId: tenantId,
          enquiryId,
          title: validated.title,
          description: validated.description,
          technicalParameter: validated.technicalParameter,
          requiredValue: validated.requiredValue,
          unit: validated.unit,
          dataType: validated.dataType,
          isMandatory: validated.isMandatory,
          sourceReference: validated.sourceReference,
          remarks: validated.remarks,
          status: validated.status,
        });

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId,
          actorId,
          activityType: 'enquiry:requirement_added',
          description: `Added technical requirement: ${requirement.technicalParameter} = ${requirement.requiredValue}`,
          metadata: { requirementId: requirement.id, parameter: requirement.technicalParameter },
        });

        return requirement;
      },
      { pool: this.pool },
    );
  }

  async updateRequirement(
    tenantId: string,
    actorId: string,
    requirementId: string,
    dto: UpdateRequirementDto,
  ): Promise<EnquiryRequirement> {
    const validated = updateRequirementSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.requirementRepo.findById(client, requirementId);
        if (!existing) {
          throw new NotFoundError(`Requirement with ID '${requirementId}' was not found.`);
        }

        const updated = await this.requirementRepo.update(client, requirementId, validated);

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          enquiryId: existing.enquiryId,
          actorId,
          activityType: 'enquiry:updated',
          description: `Updated technical requirement: ${existing.technicalParameter}`,
          metadata: { requirementId, updates: validated },
        });

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async listRequirements(tenantId: string, enquiryId: string): Promise<EnquiryRequirement[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.requirementRepo.listByEnquiry(client, enquiryId);
      },
      { pool: this.pool },
    );
  }

  async deleteRequirement(tenantId: string, requirementId: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await this.requirementRepo.findById(client, requirementId);
        if (!existing) {
          throw new NotFoundError(`Requirement with ID '${requirementId}' was not found.`);
        }
        await this.requirementRepo.delete(client, requirementId);
      },
      { pool: this.pool },
    );
  }
}
