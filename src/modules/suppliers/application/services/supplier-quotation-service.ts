import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresSupplierRepository } from '../../infrastructure/repositories/postgres-supplier-repository';
import { PostgresSupplierQuotationRepository } from '../../infrastructure/repositories/postgres-supplier-quotation-repository';
import { PostgresSupplierQuotationItemRepository } from '../../infrastructure/repositories/postgres-supplier-quotation-item-repository';
import { PostgresSupplierMappingRepository } from '../../infrastructure/repositories/postgres-supplier-mapping-repository';
import { PostgresSupplierActivityRepository } from '../../infrastructure/repositories/postgres-supplier-activity-repository';
import {
  SupplierQuotation,
  SupplierQuotationItem,
  SupplierQuotationStatus,
} from '../../domain/entities/supplier-quotation';
import { SupplierProductMapping } from '../../domain/entities/supplier-product-mapping';
import { SupplierQuotationHelper } from './supplier-quotation-helper';
import {
  CreateSupplierQuotationDto,
  createSupplierQuotationSchema,
  ReviseSupplierQuotationDto,
  reviseSupplierQuotationSchema,
  MapSupplierProductDto,
  mapSupplierProductSchema,
} from '../dtos/supplier-quotation-dtos';

export class SupplierQuotationService {
  constructor(
    private readonly supplierRepo: PostgresSupplierRepository,
    private readonly quoteRepo: PostgresSupplierQuotationRepository,
    private readonly itemRepo: PostgresSupplierQuotationItemRepository,
    private readonly mappingRepo: PostgresSupplierMappingRepository,
    private readonly activityRepo: PostgresSupplierActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createQuotation(
    tenantId: string,
    actorId: string,
    dto: CreateSupplierQuotationDto,
  ): Promise<{ quotation: SupplierQuotation; items: SupplierQuotationItem[] }> {
    const validated = createSupplierQuotationSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        await SupplierQuotationHelper.validateSupplier(
          this.supplierRepo,
          client,
          validated.supplierId,
        );
        await SupplierQuotationHelper.validateCatalogProducts(
          client,
          validated.items.map((i) => i.catalogProductId),
        );

        const quotation = await this.quoteRepo.create(
          client,
          SupplierQuotationHelper.buildInitialData(tenantId, validated),
        );

        const itemsToCreate = SupplierQuotationHelper.mapItemsToCreate(
          tenantId,
          quotation.id,
          validated.items,
        );
        const items = await this.itemRepo.createMany(client, itemsToCreate);

        await SupplierQuotationHelper.logActivity(this.activityRepo, client, {
          tenantId,
          entityType: 'SUPPLIER_QUOTATION',
          entityId: quotation.id,
          activityType: 'QUOTATION_CREATED',
          actorId,
          description: `Supplier quotation '${quotation.quotationReferenceNumber}' created.`,
          metadata: { reference: quotation.quotationReferenceNumber, itemCount: items.length },
        });

        return { quotation, items };
      },
      { pool: this.pool },
    );
  }

  async reviseQuotation(
    tenantId: string,
    actorId: string,
    quotationId: string,
    dto: ReviseSupplierQuotationDto,
  ): Promise<{ quotation: SupplierQuotation; items: SupplierQuotationItem[] }> {
    const validated = reviseSupplierQuotationSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const current = await this.quoteRepo.findByIdForUpdate(client, quotationId);
        if (!current) {
          throw new NotFoundError(`Supplier quotation with ID '${quotationId}' not found.`);
        }

        await SupplierQuotationHelper.validateSupplier(
          this.supplierRepo,
          client,
          current.supplierId,
          'revise quotation for',
        );

        if (validated.items && validated.items.length > 0) {
          await SupplierQuotationHelper.validateCatalogProducts(
            client,
            validated.items.map((i) => i.catalogProductId),
          );
        }

        const newRevisionNumber = current.revisionNumber + 1;
        const newQuotation = await this.quoteRepo.create(
          client,
          SupplierQuotationHelper.buildRevisionData(
            tenantId,
            current,
            validated,
            newRevisionNumber,
          ),
        );

        const itemsToCreate =
          validated.items && validated.items.length > 0
            ? SupplierQuotationHelper.mapItemsToCreate(tenantId, newQuotation.id, validated.items)
            : SupplierQuotationHelper.cloneItemsForRevision(
                tenantId,
                newQuotation.id,
                await this.itemRepo.listByQuotation(client, current.id),
              );

        const items = await this.itemRepo.createMany(client, itemsToCreate);
        await this.quoteRepo.updateStatus(client, current.id, 'SUPERSEDED');

        await SupplierQuotationHelper.logActivity(this.activityRepo, client, {
          tenantId,
          entityType: 'SUPPLIER_QUOTATION',
          entityId: newQuotation.id,
          activityType: 'QUOTATION_REVISED',
          actorId,
          description: `Supplier quote '${newQuotation.quotationReferenceNumber}' revised to Rev ${newRevisionNumber}.`,
          metadata: { rev: newRevisionNumber },
        });

        return { quotation: newQuotation, items };
      },
      { pool: this.pool },
    );
  }

  async getQuotation(
    tenantId: string,
    id: string,
  ): Promise<{ quotation: SupplierQuotation; items: SupplierQuotationItem[] }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const quotation = await this.quoteRepo.findById(client, id);
        if (!quotation) {
          throw new NotFoundError(`Supplier quotation with ID '${id}' not found.`);
        }
        const items = await this.itemRepo.listByQuotation(client, id);
        return { quotation, items };
      },
      { pool: this.pool },
    );
  }

  async listQuotations(
    tenantId: string,
    options?: {
      supplierId?: string;
      status?: SupplierQuotationStatus;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: SupplierQuotation[]; total: number }> {
    return runInTenantTransaction(tenantId, (client) => this.quoteRepo.list(client, options), {
      pool: this.pool,
    });
  }

  async mapProduct(
    tenantId: string,
    actorId: string,
    supplierId: string,
    dto: MapSupplierProductDto,
  ): Promise<SupplierProductMapping> {
    const validated = mapSupplierProductSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        await SupplierQuotationHelper.validateSupplier(
          this.supplierRepo,
          client,
          supplierId,
          'map products to',
        );
        await SupplierQuotationHelper.validateCatalogProducts(client, [validated.catalogProductId]);

        const mapping = await this.mappingRepo.upsert(client, {
          organizationId: tenantId,
          supplierId,
          catalogProductId: validated.catalogProductId,
          supplierPartNumber: validated.supplierPartNumber ?? null,
          standardDiscountPercent: validated.standardDiscountPercent,
          standardLeadTimeDays: validated.standardLeadTimeDays ?? null,
          notes: validated.notes ?? null,
        });

        await SupplierQuotationHelper.logActivity(this.activityRepo, client, {
          tenantId,
          entityType: 'SUPPLIER',
          entityId: supplierId,
          activityType: 'PRODUCT_MAPPED',
          actorId,
          description: `Product mapped to supplier with ${validated.standardDiscountPercent}% discount.`,
          metadata: { catalogProductId: validated.catalogProductId },
        });

        return mapping;
      },
      { pool: this.pool },
    );
  }

  async listProductMappings(
    tenantId: string,
    supplierId: string,
  ): Promise<SupplierProductMapping[]> {
    return runInTenantTransaction(
      tenantId,
      (client) => this.mappingRepo.listBySupplier(client, supplierId),
      {
        pool: this.pool,
      },
    );
  }
}
