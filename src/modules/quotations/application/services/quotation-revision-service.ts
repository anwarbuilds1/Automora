import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresQuotationRepository } from '../../infrastructure/repositories/postgres-quotation-repository';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from '../../infrastructure/repositories/postgres-quotation-item-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { Quotation } from '../../domain/entities/quotation';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { QuotationLineItem } from '../../domain/entities/quotation-line-item';
import { BranchRevisionDto, branchRevisionSchema } from '../dtos/revision-dtos';
import { FinancialCalculator } from '../../domain/services/financial-calculator';
import { QuotationItemHelper } from './quotation-item-helper';
import { QuotationRevisionHelper } from './quotation-revision-helper';

export class QuotationRevisionService {
  constructor(
    private readonly quotationRepo: PostgresQuotationRepository,
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly itemRepo: PostgresQuotationItemRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly pool: Pool,
  ) {}

  async branchRevision(
    tenantId: string,
    actorId: string,
    quotationId: string,
    dto: BranchRevisionDto,
  ): Promise<{ quotation: Quotation; version: QuotationVersion; items: QuotationLineItem[] }> {
    const validated = branchRevisionSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const locked = await this.quotationRepo.lockForUpdate(client, quotationId);
        if (!locked) {
          throw new NotFoundError(`Quotation ${quotationId} not found`);
        }

        const quotation = await this.quotationRepo.findById(client, quotationId);
        if (!quotation || !quotation.currentVersionId) {
          throw new NotFoundError(`Quotation ${quotationId} has no active version to branch from`);
        }

        const activeVersion = await this.versionRepo.findById(client, quotation.currentVersionId);
        if (!activeVersion) {
          throw new NotFoundError(`Active version ${quotation.currentVersionId} not found`);
        }

        const nextVersionNumber = activeVersion.versionNumber + 1;
        const validUntil = new Date();
        const validityDays = validated.validityDays ?? activeVersion.validityDays;
        validUntil.setDate(validUntil.getDate() + validityDays);

        const versionProps = QuotationRevisionHelper.buildBranchVersionProps(
          tenantId,
          actorId,
          quotationId,
          nextVersionNumber,
          activeVersion,
          validated,
          validUntil,
          validityDays,
        );
        const newVersion = await this.versionRepo.create(client, versionProps);

        const previousItems = await this.itemRepo.listByVersionId(client, activeVersion.id);
        const idMap = new Map<string, string>();

        for (const item of previousItems) {
          const cloned = await this.itemRepo.create(client, {
            ...item,
            quotationVersionId: newVersion.id,
            parentItemId: null,
          });
          idMap.set(item.id, cloned.id);
        }

        for (const item of previousItems) {
          if (item.parentItemId && idMap.has(item.parentItemId)) {
            const newParentId = idMap.get(item.parentItemId)!;
            const clonedId = idMap.get(item.id)!;
            await this.itemRepo.update(client, clonedId, {
              parentItemId: newParentId,
            });
          }
        }

        const clonedItems = await this.itemRepo.listByVersionId(client, newVersion.id);

        const rawInputs = clonedItems.map((it) => QuotationItemHelper.mapEntityToInput(it));
        const calcResult = FinancialCalculator.calculate(newVersion, rawInputs);
        const updatedVersion = await this.versionRepo.updateCalculations(
          client,
          newVersion.id,
          calcResult,
        );

        const updatedQuotation = await this.quotationRepo.updateCurrentVersion(
          client,
          quotationId,
          newVersion.id,
          nextVersionNumber,
        );

        if (['SENT', 'APPROVED'].includes(activeVersion.status)) {
          await this.versionRepo.updateStatus(client, activeVersion.id, 'SUPERSEDED');
        }

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: newVersion.id,
          activityType: 'REVISION_BRANCHED',
          actorId,
          description: `Branched Rev ${nextVersionNumber} from Rev ${activeVersion.versionNumber}: ${validated.changeReason}`,
          metadata: {
            fromVersion: activeVersion.versionNumber,
            toVersion: nextVersionNumber,
            reason: validated.changeReason,
          },
        });

        return { quotation: updatedQuotation, version: updatedVersion, items: clonedItems };
      },
      { pool: this.pool },
    );
  }
}
