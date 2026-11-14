import { PoolClient } from 'pg';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { PostgresCategoryRepository } from '../../infrastructure/repositories/postgres-category-repository';
import { PostgresProductRepository } from '../../infrastructure/repositories/postgres-product-repository';
import { CatalogProduct } from '../../domain/entities/catalog-product';
import { CatalogCategory } from '../../domain/entities/catalog-category';

export class ProductValidator {
  static async validateCategory(
    client: PoolClient,
    repo: PostgresCategoryRepository,
    categoryId: string,
  ): Promise<CatalogCategory> {
    const category = await repo.findById(client, categoryId);
    if (!category) {
      throw new NotFoundError(`Category '${categoryId}' not found.`);
    }
    return category;
  }

  static async assertFound(
    client: PoolClient,
    repo: PostgresProductRepository,
    id: string,
  ): Promise<CatalogProduct> {
    const product = await repo.findById(client, id);
    if (!product) {
      throw new NotFoundError(`Product with ID '${id}' not found.`);
    }
    return product;
  }
}
