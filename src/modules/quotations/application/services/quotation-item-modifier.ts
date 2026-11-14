import { Pool, PoolClient } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { DomainError } from '../../../../shared/errors/domain-error';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from '../../infrastructure/repositories/postgres-quotation-item-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { QuotationLineItem } from '../../domain/entities/quotation-line-item';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { UpdateLineItemDto, updateLineItemSchema } from '../dtos/line-item-dtos';
import { FinancialCalculator } from '../../domain/services/financial-calculator';
import { CalculatorItemInput } from '../../domain/services/financial-calculator-types';
import { QuotationItemHelper } from './quotation-item-helper';

export class QuotationItemModifier {
  constructor(
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly itemRepo: PostgresQuotationItemRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly pool: Pool,
  ) {}

  async updateItem(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    itemId: string,
    dto: UpdateLineItemDto,
  ): Promise<{ item: QuotationLineItem; version: QuotationVersion }> {
    const validated = updateLineItemSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.assertDraftVersion(client, quotationId, versionNumber);
        const existingItems = await this.itemRepo.listByVersionId(client, version.id);
        const targetIdx = existingItems.findIndex((it) => it.id === itemId);
        if (targetIdx === -1) {
          throw new NotFoundError(`Item ${itemId} not found in Rev ${versionNumber}`);
        }

        const rawInputs: CalculatorItemInput[] = existingItems.map((it, idx) => {
          const base = QuotationItemHelper.mapEntityToInput(it);
          if (idx === targetIdx) {
            return { ...base, ...validated };
          }
          return base;
        });

        const calcResult = FinancialCalculator.calculate(version, rawInputs);
        const updatedCalc = calcResult.items[targetIdx];

        const updatedItem = await this.itemRepo.update(client, itemId, {
          ...updatedCalc,
        });

        for (let i = 0; i < existingItems.length; i++) {
          if (i !== targetIdx) {
            const calc = calcResult.items[i];
            await this.itemRepo.update(client, existingItems[i].id, {
              allocatedProjectDiscount: calc.allocatedProjectDiscount,
              effectiveSellingPrice: calc.effectiveSellingPrice,
              lineTaxAmount: calc.lineTaxAmount,
            });
          }
        }

        const updatedVersion = await this.versionRepo.updateCalculations(
          client,
          version.id,
          calcResult,
        );

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: version.id,
          activityType: 'LINE_ITEM_UPDATED',
          actorId,
          description: `Updated item '${updatedItem.partNumber}' in Rev ${versionNumber}.`,
          metadata: { itemId, partNumber: updatedItem.partNumber },
        });

        return { item: updatedItem, version: updatedVersion };
      },
      { pool: this.pool },
    );
  }

  async deleteItem(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    itemId: string,
  ): Promise<{ version: QuotationVersion }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.assertDraftVersion(client, quotationId, versionNumber);
        const existingItems = await this.itemRepo.listByVersionId(client, version.id);
        const target = existingItems.find((it) => it.id === itemId);
        if (!target) {
          throw new NotFoundError(`Item ${itemId} not found in Rev ${versionNumber}`);
        }

        await this.itemRepo.delete(client, itemId);
        const remainingItems = existingItems.filter((it) => it.id !== itemId);
        const rawInputs = remainingItems.map((it, idx) => ({
          ...QuotationItemHelper.mapEntityToInput(it),
          sortOrder: idx,
        }));

        const calcResult = FinancialCalculator.calculate(version, rawInputs);

        for (let i = 0; i < remainingItems.length; i++) {
          const calc = calcResult.items[i];
          await this.itemRepo.update(client, remainingItems[i].id, {
            sortOrder: calc.sortOrder,
            allocatedProjectDiscount: calc.allocatedProjectDiscount,
            effectiveSellingPrice: calc.effectiveSellingPrice,
            lineTaxAmount: calc.lineTaxAmount,
          });
        }

        const updatedVersion = await this.versionRepo.updateCalculations(
          client,
          version.id,
          calcResult,
        );

        await this.activityRepo.append(client, {
          organizationId: tenantId,
          quotationId,
          quotationVersionId: version.id,
          activityType: 'LINE_ITEM_DELETED',
          actorId,
          description: `Deleted item '${target.partNumber}' from Rev ${versionNumber}.`,
          metadata: { itemId, partNumber: target.partNumber },
        });

        return { version: updatedVersion };
      },
      { pool: this.pool },
    );
  }

  private async assertDraftVersion(
    client: PoolClient,
    quotationId: string,
    versionNumber: number,
  ): Promise<QuotationVersion> {
    const version = await this.versionRepo.findByVersionNumber(client, quotationId, versionNumber);
    if (!version) {
      throw new NotFoundError(`Quotation version Rev ${versionNumber} not found`);
    }
    if (version.status !== 'DRAFT') {
      throw new DomainError(
        `Cannot modify version in status '${version.status}'. Only DRAFT versions can be modified.`,
      );
    }
    return version;
  }
}
