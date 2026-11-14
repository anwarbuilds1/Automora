import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { DomainError } from '../../../../shared/errors/domain-error';
import { PostgresQuotationRepository } from '../../infrastructure/repositories/postgres-quotation-repository';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from '../../infrastructure/repositories/postgres-quotation-item-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { ApplyApprovalProofDto, applyApprovalProofSchema } from '../dtos/revision-dtos';
import { QuotationMath } from '../../domain/services/quotation-math';

export class QuotationLifecycleService {
  constructor(
    private readonly quotationRepo: PostgresQuotationRepository,
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly itemRepo: PostgresQuotationItemRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly pool: Pool,
  ) {}

  async submitForApproval(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
  ): Promise<QuotationVersion> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          versionNumber,
        );
        if (!version) {
          throw new NotFoundError(`Rev ${versionNumber} not found`);
        }
        if (version.status !== 'DRAFT') {
          throw new DomainError(
            `Only DRAFT versions can be submitted for approval (current: ${version.status})`,
          );
        }

        const items = await this.itemRepo.listByVersionId(client, version.id);
        const baseItems = items.filter((it) => !it.isOptional);
        if (items.length === 0 || baseItems.length === 0) {
          throw new DomainError(
            'Cannot submit quotation for approval without at least one base line item',
          );
        }
        if (QuotationMath.parse(version.baseGrandTotal) < 0n) {
          throw new DomainError('Cannot submit quotation for approval with negative grand total');
        }

        const updated = await this.versionRepo.updateStatus(client, version.id, 'UNDER_REVIEW');
        await this.quotationRepo.updateStatus(client, quotationId, 'UNDER_REVIEW');

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: version.id,
          activityType: 'SUBMITTED_FOR_APPROVAL',
          actorId,
          description: `Rev ${versionNumber} submitted for management approval.`,
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async applyApprovalProof(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    dto: ApplyApprovalProofDto,
  ): Promise<QuotationVersion> {
    const validated = applyApprovalProofSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          versionNumber,
        );
        if (!version) {
          throw new NotFoundError(`Rev ${versionNumber} not found`);
        }
        if (version.status !== 'UNDER_REVIEW') {
          throw new DomainError(
            `Version must be UNDER_REVIEW to attach approval proof (current: ${version.status})`,
          );
        }
        if (version.createdBy && version.createdBy === actorId) {
          throw new DomainError(
            'Segregation of duties violation: Submitter cannot approve their own quotation',
          );
        }

        const updated = await this.versionRepo.applyApprovalProof(
          client,
          version.id,
          validated.approvalProofDigest,
          validated.approvalProof,
          actorId,
        );
        await this.quotationRepo.updateStatus(client, quotationId, 'APPROVED');

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: version.id,
          activityType: 'APPROVAL_PROOF_APPLIED',
          actorId,
          description: `Approval proof attached to Rev ${versionNumber}. Version is now APPROVED.`,
          metadata: { digest: validated.approvalProofDigest },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async dispatchQuotation(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
  ): Promise<QuotationVersion> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.versionRepo.findByVersionNumber(
          client,
          quotationId,
          versionNumber,
        );
        if (!version) {
          throw new NotFoundError(`Rev ${versionNumber} not found`);
        }
        if (version.status !== 'APPROVED') {
          throw new DomainError(
            `Only APPROVED versions can be dispatched to customer (current: ${version.status})`,
          );
        }

        const updated = await this.versionRepo.updateStatus(client, version.id, 'SENT');
        await this.quotationRepo.updateStatus(client, quotationId, 'SENT');

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: version.id,
          activityType: 'QUOTATION_DISPATCHED',
          actorId,
          description: `Rev ${versionNumber} dispatched to customer. Version is now permanently IMMUTABLE.`,
        });

        return updated;
      },
      { pool: this.pool },
    );
  }
}
