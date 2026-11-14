import { PoolClient } from 'pg';
import {
  SupplierQuotationItemDto,
  CreateSupplierQuotationDto,
  ReviseSupplierQuotationDto,
} from '../dtos/supplier-quotation-dtos';
import { SupplierQuotation, SupplierQuotationItem } from '../../domain/entities/supplier-quotation';
import { Supplier } from '../../domain/entities/supplier';
import { PostgresSupplierRepository } from '../../infrastructure/repositories/postgres-supplier-repository';
import { PostgresSupplierActivityRepository } from '../../infrastructure/repositories/postgres-supplier-activity-repository';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';

function parseDecimalToScaled(str: string, scale: number): bigint {
  const parts = str.trim().split('.');
  const intPart = parts[0] || '0';
  const fracPart = (parts[1] || '').padEnd(scale, '0').slice(0, scale);
  return BigInt(intPart + fracPart);
}

export class SupplierQuotationHelper {
  static async validateSupplier(
    repo: PostgresSupplierRepository,
    client: PoolClient,
    supplierId: string,
    action = 'create quotation for',
  ): Promise<Supplier> {
    const supplier = await repo.findById(client, supplierId);
    if (!supplier) {
      throw new NotFoundError(`Supplier with ID '${supplierId}' not found.`);
    }
    if (supplier.status !== 'ACTIVE') {
      throw new ConflictError(
        `Cannot ${action} supplier with status '${supplier.status}'. Only ACTIVE suppliers can receive quotations.`,
      );
    }
    return supplier;
  }

  static async validateCatalogProducts(
    client: PoolClient,
    productIds: (string | null | undefined)[],
  ): Promise<void> {
    const ids = Array.from(new Set(productIds.filter((id): id is string => Boolean(id))));
    for (const id of ids) {
      const res = await client.query('SELECT id FROM catalog_products WHERE id = $1', [id]);
      if (res.rows.length === 0) {
        throw new NotFoundError(
          `Catalog product with ID '${id}' not found in current organization.`,
        );
      }
    }
  }

  static buildInitialData(
    tenantId: string,
    validated: CreateSupplierQuotationDto,
  ): Omit<SupplierQuotation, 'id' | 'createdAt' | 'updatedAt' | 'isExpired'> {
    return {
      organizationId: tenantId,
      supplierId: validated.supplierId,
      quotationReferenceNumber: validated.quotationReferenceNumber,
      revisionNumber: 0,
      previousQuotationId: null,
      enquiryReference: validated.enquiryReference ?? null,
      validUntil: validated.validUntil,
      currency: validated.currency,
      paymentTerms: validated.paymentTerms ?? null,
      status: 'ACTIVE',
      storageReference: validated.storageReference ?? null,
      notes: validated.notes ?? null,
    };
  }

  static buildRevisionData(
    tenantId: string,
    current: SupplierQuotation,
    validated: ReviseSupplierQuotationDto,
    newRevisionNumber: number,
  ): Omit<SupplierQuotation, 'id' | 'createdAt' | 'updatedAt' | 'isExpired'> {
    return {
      organizationId: tenantId,
      supplierId: current.supplierId,
      quotationReferenceNumber: current.quotationReferenceNumber,
      revisionNumber: newRevisionNumber,
      previousQuotationId: current.id,
      enquiryReference: current.enquiryReference,
      validUntil: validated.validUntil ?? current.validUntil,
      currency: current.currency,
      paymentTerms: validated.paymentTerms ?? current.paymentTerms,
      status: 'ACTIVE',
      storageReference: validated.storageReference ?? current.storageReference,
      notes: validated.notes ?? current.notes,
    };
  }

  /**
   * Deterministic net unit cost calculation compliant with ADR-0007:
   * Uses scaled integer arithmetic (BigInt) and Banker's Rounding (ROUND_HALF_EVEN)
   * to 4 decimal places.
   */
  static calculateNetUnitCost(unitCostStr: string, discountPercentStr: string): string {
    const unit = parseDecimalToScaled(unitCostStr, 8);
    const disc = parseDecimalToScaled(discountPercentStr, 4);
    const hundred = 1000000n;
    if (disc < 0n || disc > hundred) {
      throw new Error('Discount percentage must be between 0 and 100');
    }
    const num = unit * (hundred - disc);
    const divisor = 10000000000n;
    const quotient = num / divisor;
    const remainder = num % divisor;
    const halfDivisor = divisor / 2n;

    let rounded = quotient;
    if (remainder > halfDivisor) {
      rounded += 1n;
    } else if (remainder === halfDivisor) {
      if (quotient % 2n !== 0n) {
        rounded += 1n;
      }
    }

    const isNeg = rounded < 0n;
    const absVal = isNeg ? -rounded : rounded;
    const intPart = absVal / 10000n;
    const fracPart = (absVal % 10000n).toString().padStart(4, '0');
    return (isNeg ? '-' : '') + intPart.toString() + '.' + fracPart;
  }

  static mapItemsToCreate(
    tenantId: string,
    quotationId: string,
    items: SupplierQuotationItemDto[],
  ): Omit<SupplierQuotationItem, 'id' | 'createdAt'>[] {
    return items.map((i) => ({
      organizationId: tenantId,
      supplierQuotationId: quotationId,
      catalogProductId: i.catalogProductId ?? null,
      partNumber: i.partNumber,
      description: i.description,
      quantity: i.quantity,
      unitCost: i.unitCost,
      discountPercent: i.discountPercent,
      netUnitCost: i.netUnitCost ?? this.calculateNetUnitCost(i.unitCost, i.discountPercent),
      leadTimeDays: i.leadTimeDays ?? null,
      notes: i.notes ?? null,
    }));
  }

  static cloneItemsForRevision(
    tenantId: string,
    newQuotationId: string,
    oldItems: SupplierQuotationItem[],
  ): Omit<SupplierQuotationItem, 'id' | 'createdAt'>[] {
    return oldItems.map((i) => ({
      organizationId: tenantId,
      supplierQuotationId: newQuotationId,
      catalogProductId: i.catalogProductId,
      partNumber: i.partNumber,
      description: i.description,
      quantity: i.quantity,
      unitCost: i.unitCost,
      discountPercent: i.discountPercent,
      netUnitCost: i.netUnitCost,
      leadTimeDays: i.leadTimeDays,
      notes: i.notes,
    }));
  }

  static async logActivity(
    repo: PostgresSupplierActivityRepository,
    client: PoolClient,
    params: {
      tenantId: string;
      entityType: 'SUPPLIER' | 'SUPPLIER_QUOTATION';
      entityId: string;
      activityType: string;
      actorId: string;
      description: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    await repo.append(client, {
      organizationId: params.tenantId,
      entityType: params.entityType,
      entityId: params.entityId,
      activityType: params.activityType,
      actorId: params.actorId,
      description: params.description,
      metadata: params.metadata ?? {},
    });
  }
}
