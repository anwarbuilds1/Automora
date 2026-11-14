import { QuotationLineItem } from '../entities/quotation-line-item';
import { QuotationVersion } from '../entities/quotation-version';
import { QuotationMath } from './quotation-math';

export interface ItemDiff {
  partNumber: string;
  description: string;
  changeType: 'ADDED' | 'REMOVED' | 'MODIFIED' | 'UNCHANGED';
  previousQuantity?: string;
  currentQuantity?: string;
  previousUnitPrice?: string;
  currentUnitPrice?: string;
  previousTotalSelling?: string;
  currentTotalSelling?: string;
}

export interface FinancialVariance {
  previousGrandTotal: string;
  currentGrandTotal: string;
  grandTotalDelta: string;
  previousTotalCost: string | null;
  currentTotalCost: string | null;
  totalCostDelta: string | null;
  previousGrossMarginPercent: string | null;
  currentGrossMarginPercent: string | null;
  grossMarginPercentDelta: string | null;
}

export interface RevisionDiffResult {
  fromVersionNumber: number;
  toVersionNumber: number;
  itemDiffs: ItemDiff[];
  financialVariance: FinancialVariance;
}

export class RevisionDiffEngine {
  static compare(
    versionA: QuotationVersion,
    itemsA: QuotationLineItem[],
    versionB: QuotationVersion,
    itemsB: QuotationLineItem[],
  ): RevisionDiffResult {
    const mapA = new Map<string, QuotationLineItem>();
    itemsA.forEach((it) => mapA.set(it.partNumber, it));

    const mapB = new Map<string, QuotationLineItem>();
    itemsB.forEach((it) => mapB.set(it.partNumber, it));

    const itemDiffs: ItemDiff[] = [];

    // Check items in B
    for (const [partNo, itemB] of mapB.entries()) {
      const itemA = mapA.get(partNo);
      if (!itemA) {
        itemDiffs.push({
          partNumber: partNo,
          description: itemB.description,
          changeType: 'ADDED',
          currentQuantity: itemB.quantity,
          currentUnitPrice: itemB.unitSellingPrice,
          currentTotalSelling: itemB.lineTotalSellingPrice,
        });
      } else {
        const qtyChanged = itemA.quantity !== itemB.quantity;
        const priceChanged = itemA.unitSellingPrice !== itemB.unitSellingPrice;
        if (qtyChanged || priceChanged) {
          itemDiffs.push({
            partNumber: partNo,
            description: itemB.description,
            changeType: 'MODIFIED',
            previousQuantity: itemA.quantity,
            currentQuantity: itemB.quantity,
            previousUnitPrice: itemA.unitSellingPrice,
            currentUnitPrice: itemB.unitSellingPrice,
            previousTotalSelling: itemA.lineTotalSellingPrice,
            currentTotalSelling: itemB.lineTotalSellingPrice,
          });
        }
      }
    }

    // Check items in A that are removed in B
    for (const [partNo, itemA] of mapA.entries()) {
      if (!mapB.has(partNo)) {
        itemDiffs.push({
          partNumber: partNo,
          description: itemA.description,
          changeType: 'REMOVED',
          previousQuantity: itemA.quantity,
          previousUnitPrice: itemA.unitSellingPrice,
          previousTotalSelling: itemA.lineTotalSellingPrice,
        });
      }
    }

    const bgtA = QuotationMath.parse(versionA.baseGrandTotal);
    const bgtB = QuotationMath.parse(versionB.baseGrandTotal);
    const tcA = QuotationMath.parse(versionA.totalCost);
    const tcB = QuotationMath.parse(versionB.totalCost);
    const hasGmA = versionA.trueGrossMarginPercent !== null;
    const hasGmB = versionB.trueGrossMarginPercent !== null;
    const gmDelta =
      hasGmA && hasGmB
        ? QuotationMath.format(
            QuotationMath.parse(versionB.trueGrossMarginPercent!) -
              QuotationMath.parse(versionA.trueGrossMarginPercent!),
            2,
          )
        : null;

    return {
      fromVersionNumber: versionA.versionNumber,
      toVersionNumber: versionB.versionNumber,
      itemDiffs,
      financialVariance: {
        previousGrandTotal: versionA.baseGrandTotal,
        currentGrandTotal: versionB.baseGrandTotal,
        grandTotalDelta: QuotationMath.format(bgtB - bgtA, 2),
        previousTotalCost: versionA.totalCost,
        currentTotalCost: versionB.totalCost,
        totalCostDelta: QuotationMath.format(tcB - tcA, 2),
        previousGrossMarginPercent: versionA.trueGrossMarginPercent,
        currentGrossMarginPercent: versionB.trueGrossMarginPercent,
        grossMarginPercentDelta: gmDelta,
      },
    };
  }
}
