import { Pool, PoolClient } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { DomainError } from '../../../../shared/errors/domain-error';
import { PostgresQuotationVersionRepository } from '../../infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from '../../infrastructure/repositories/postgres-quotation-item-repository';
import { PostgresQuotationActivityRepository } from '../../infrastructure/repositories/postgres-quotation-activity-repository';
import { QuotationLineItem } from '../../domain/entities/quotation-line-item';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { AddLineItemDto, addLineItemSchema, UpdateLineItemDto } from '../dtos/line-item-dtos';
import { FinancialCalculator } from '../../domain/services/financial-calculator';
import { CalculatorItemInput } from '../../domain/services/financial-calculator-types';
import { QuotationItemHelper } from './quotation-item-helper';
import { QuotationItemModifier } from './quotation-item-modifier';

export class QuotationItemService {
  private readonly modifier: QuotationItemModifier;

  constructor(
    private readonly versionRepo: PostgresQuotationVersionRepository,
    private readonly itemRepo: PostgresQuotationItemRepository,
    private readonly activityRepo: PostgresQuotationActivityRepository,
    private readonly pool: Pool,
  ) {
    this.modifier = new QuotationItemModifier(versionRepo, itemRepo, activityRepo, pool);
  }

  async addItem(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    dto: AddLineItemDto,
  ): Promise<{ item: QuotationLineItem; version: QuotationVersion }> {
    const validated = addLineItemSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const version = await this.assertDraftVersion(client, quotationId, versionNumber);
        const existingItems = await this.itemRepo.listByVersionId(client, version.id);

        const rawInputs: CalculatorItemInput[] = existingItems.map((it) =>
          QuotationItemHelper.mapEntityToInput(it),
        );
        rawInputs.push({
          ...validated,
          sortOrder: existingItems.length,
        });

        const calcResult = FinancialCalculator.calculate(version, rawInputs);
        const calculatedNewItem = calcResult.items[calcResult.items.length - 1];

        const item = await this.itemRepo.create(client, {
          organizationId: tenantId,
          quotationVersionId: version.id,
          parentItemId: calculatedNewItem.parentItemId,
          assemblyPricingMode: calculatedNewItem.assemblyPricingMode,
          sortOrder: calculatedNewItem.sortOrder,
          itemGroup: calculatedNewItem.itemGroup,
          itemType: calculatedNewItem.itemType,
          catalogProductId: calculatedNewItem.catalogProductId,
          catalogServiceId: calculatedNewItem.catalogServiceId,
          supplierId: calculatedNewItem.supplierId,
          supplierQuotationItemId: calculatedNewItem.supplierQuotationItemId,
          partNumber: calculatedNewItem.partNumber,
          description: calculatedNewItem.description,
          technicalTag: calculatedNewItem.technicalTag,
          quantity: calculatedNewItem.quantity,
          unitOfMeasure: calculatedNewItem.unitOfMeasure,
          unitCost: calculatedNewItem.unitCost,
          unitSellingPrice: calculatedNewItem.unitSellingPrice,
          markupPercent: calculatedNewItem.markupPercent,
          grossMarginPercent: calculatedNewItem.grossMarginPercent,
          lineDiscountPercent: calculatedNewItem.lineDiscountPercent,
          discountEligibility: calculatedNewItem.discountEligibility,
          allocatedProjectDiscount: calculatedNewItem.allocatedProjectDiscount,
          effectiveSellingPrice: calculatedNewItem.effectiveSellingPrice,
          taxCode: calculatedNewItem.taxCode,
          taxRatePercent: calculatedNewItem.taxRatePercent,
          lineTaxAmount: calculatedNewItem.lineTaxAmount,
          isTaxExempt: calculatedNewItem.isTaxExempt,
          taxExemptionReason: calculatedNewItem.taxExemptionReason,
          lineTotalSellingPrice: calculatedNewItem.lineTotalSellingPrice,
          lineTotalCost: calculatedNewItem.lineTotalCost,
          isOptional: calculatedNewItem.isOptional,
          isClientSelected: calculatedNewItem.isClientSelected,
        });

        for (let i = 0; i < existingItems.length; i++) {
          const calc = calcResult.items[i];
          await this.itemRepo.update(client, existingItems[i].id, {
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
          activityType: 'LINE_ITEM_ADDED',
          actorId,
          description: `Added item '${item.partNumber}' to Rev ${versionNumber}.`,
          metadata: { itemId: item.id, partNumber: item.partNumber },
        });

        return { item, version: updatedVersion };
      },
      { pool: this.pool },
    );
  }

  async updateItem(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    itemId: string,
    dto: UpdateLineItemDto,
  ): Promise<{ item: QuotationLineItem; version: QuotationVersion }> {
    return this.modifier.updateItem(tenantId, actorId, quotationId, versionNumber, itemId, dto);
  }

  async deleteItem(
    tenantId: string,
    actorId: string,
    quotationId: string,
    versionNumber: number,
    itemId: string,
  ): Promise<{ version: QuotationVersion }> {
    return this.modifier.deleteItem(tenantId, actorId, quotationId, versionNumber, itemId);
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
