import { Pool } from 'pg';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { PostgresProductRepository } from '../../infrastructure/repositories/postgres-product-repository';
import { PostgresProductPriceRepository } from '../../infrastructure/repositories/postgres-product-price-repository';
import { PostgresCategoryRepository } from '../../infrastructure/repositories/postgres-category-repository';
import { PostgresCatalogActivityRepository } from '../../infrastructure/repositories/postgres-catalog-activity-repository';
import { CatalogProduct, ProductPriceHistory } from '../../domain/entities/catalog-product';
import { ProductActivityHelper } from './product-activity-helper';
import { ProductValidator } from './product-validator';
import {
  CreateProductDto,
  createProductSchema,
  UpdateProductDto,
  updateProductSchema,
  UpdateProductPriceDto,
  updateProductPriceSchema,
} from '../dtos/product-dtos';

export class ProductService {
  constructor(
    private readonly productRepo: PostgresProductRepository,
    private readonly priceRepo: PostgresProductPriceRepository,
    private readonly categoryRepo: PostgresCategoryRepository,
    private readonly activityRepo: PostgresCatalogActivityRepository,
    private readonly pool: Pool,
  ) {}

  async createProduct(
    tenantId: string,
    actorId: string,
    dto: CreateProductDto,
  ): Promise<CatalogProduct> {
    const validated = createProductSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existingSku = await this.productRepo.findBySku(client, validated.sku);
        if (existingSku) {
          throw new ConflictError(`Product SKU '${validated.sku}' is already in use.`);
        }

        let category = validated.category;
        if (validated.categoryId) {
          const cat = await ProductValidator.validateCategory(
            client,
            this.categoryRepo,
            validated.categoryId,
          );
          if (category === 'GENERAL') {
            category = cat.name;
          }
        }

        const product = await this.productRepo.create(client, {
          organizationId: tenantId,
          categoryId: validated.categoryId ?? null,
          sku: validated.sku,
          name: validated.name,
          category,
          manufacturer: validated.manufacturer,
          modelSeries: validated.modelSeries ?? null,
          partNumber: validated.partNumber,
          technicalDescription: validated.technicalDescription ?? null,
          unitOfMeasure: validated.unitOfMeasure,
          standardListPrice: validated.standardListPrice,
          currency: validated.currency,
          specifications: validated.specifications,
          isActive: validated.isActive,
        });

        await this.priceRepo.recordPriceHistory(client, {
          organizationId: tenantId,
          productId: product.id,
          previousPrice: '0.0000',
          newPrice: product.standardListPrice,
          currency: product.currency,
          changeReason: 'Initial list price',
          changedBy: null,
          effectiveDate: new Date(),
        });

        await ProductActivityHelper.log(client, this.activityRepo, {
          tenantId,
          productId: product.id,
          activityType: 'PRODUCT_CREATED',
          actorId,
          description: `Product '${product.name}' (${product.sku}) created.`,
          metadata: { sku: product.sku },
        });

        return product;
      },
      { pool: this.pool },
    );
  }

  async updateProduct(
    tenantId: string,
    actorId: string,
    id: string,
    dto: UpdateProductDto,
  ): Promise<CatalogProduct> {
    const validated = updateProductSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        await ProductValidator.assertFound(client, this.productRepo, id);

        if (validated.categoryId) {
          await ProductValidator.validateCategory(client, this.categoryRepo, validated.categoryId);
        }

        const updated = await this.productRepo.update(client, id, validated);
        if (!updated) {
          throw new NotFoundError(`Product with ID '${id}' not found.`);
        }

        await ProductActivityHelper.log(client, this.activityRepo, {
          tenantId,
          productId: id,
          activityType: 'PRODUCT_UPDATED',
          actorId,
          description: `Product '${updated.name}' updated.`,
          metadata: { updates: validated },
        });

        return updated;
      },
      { pool: this.pool },
    );
  }

  async updateProductPrice(
    tenantId: string,
    actorId: string,
    membershipId: string | null,
    id: string,
    dto: UpdateProductPriceDto,
  ): Promise<CatalogProduct> {
    const validated = updateProductPriceSchema.parse(dto);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const existing = await ProductValidator.assertFound(client, this.productRepo, id);

        const updated = await this.productRepo.update(client, id, {
          standardListPrice: validated.newPrice,
        });

        await this.priceRepo.recordPriceHistory(client, {
          organizationId: tenantId,
          productId: id,
          previousPrice: existing.standardListPrice,
          newPrice: validated.newPrice,
          currency: existing.currency,
          changeReason: validated.changeReason,
          changedBy: membershipId,
          effectiveDate: validated.effectiveDate ? new Date(validated.effectiveDate) : new Date(),
        });

        await ProductActivityHelper.log(client, this.activityRepo, {
          tenantId,
          productId: id,
          activityType: 'PRODUCT_PRICE_UPDATED',
          actorId,
          description: `Price for '${existing.name}' updated to ${validated.newPrice}.`,
          metadata: { previousPrice: existing.standardListPrice, newPrice: validated.newPrice },
        });

        return updated!;
      },
      { pool: this.pool },
    );
  }

  async getProduct(tenantId: string, id: string): Promise<CatalogProduct> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return ProductValidator.assertFound(client, this.productRepo, id);
      },
      { pool: this.pool },
    );
  }

  async getProductPriceHistory(tenantId: string, id: string): Promise<ProductPriceHistory[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        await ProductValidator.assertFound(client, this.productRepo, id);
        return this.priceRepo.getPriceHistory(client, id);
      },
      { pool: this.pool },
    );
  }

  async archiveProduct(tenantId: string, actorId: string, id: string): Promise<void> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const product = await ProductValidator.assertFound(client, this.productRepo, id);
        await this.productRepo.softDelete(client, id);

        await ProductActivityHelper.log(client, this.activityRepo, {
          tenantId,
          productId: id,
          activityType: 'PRODUCT_ARCHIVED',
          actorId,
          description: `Product '${product.name}' (${product.sku}) archived.`,
          metadata: { sku: product.sku },
        });
      },
      { pool: this.pool },
    );
  }

  async listProducts(
    tenantId: string,
    options?: {
      search?: string;
      manufacturer?: string;
      category?: string;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: CatalogProduct[]; total: number }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.productRepo.list(client, options);
      },
      { pool: this.pool },
    );
  }
}
