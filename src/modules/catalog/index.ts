import { Pool } from 'pg';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';

// Repositories
import { PostgresCategoryRepository } from './infrastructure/repositories/postgres-category-repository';
import { PostgresProductRepository } from './infrastructure/repositories/postgres-product-repository';
import { PostgresProductPriceRepository } from './infrastructure/repositories/postgres-product-price-repository';
import { PostgresServiceRepository } from './infrastructure/repositories/postgres-service-repository';
import { PostgresServiceRateRepository } from './infrastructure/repositories/postgres-service-rate-repository';
import { PostgresCatalogActivityRepository } from './infrastructure/repositories/postgres-catalog-activity-repository';

// Services
import { CategoryService } from './application/services/category-service';
import { ProductService } from './application/services/product-service';
import { ServiceCatalogService } from './application/services/service-catalog-service';
import { CatalogActivityService } from './application/services/catalog-activity-service';

// Controllers
import { CategoryController } from './presentation/controllers/category-controller';
import { ProductController } from './presentation/controllers/product-controller';
import { ServiceController } from './presentation/controllers/service-controller';

// Re-export layers
export * from './domain';
export * from './application';
export * from './infrastructure';
export * from './presentation';

export interface CatalogModule {
  categoryService: CategoryService;
  productService: ProductService;
  serviceService: ServiceCatalogService;
  activityService: CatalogActivityService;
  categoryController: CategoryController;
  productController: ProductController;
  serviceController: ServiceController;
}

export function createCatalogModule(options?: { pool?: Pool }): CatalogModule {
  const pool = options?.pool ?? getDatabasePool();

  const categoryRepo = new PostgresCategoryRepository();
  const productRepo = new PostgresProductRepository();
  const priceRepo = new PostgresProductPriceRepository();
  const serviceRepo = new PostgresServiceRepository();
  const rateRepo = new PostgresServiceRateRepository();
  const activityRepo = new PostgresCatalogActivityRepository();

  const categoryService = new CategoryService(categoryRepo, activityRepo, pool);
  const productService = new ProductService(
    productRepo,
    priceRepo,
    categoryRepo,
    activityRepo,
    pool,
  );
  const serviceService = new ServiceCatalogService(serviceRepo, rateRepo, activityRepo, pool);
  const activityService = new CatalogActivityService(activityRepo, pool);

  const categoryController = new CategoryController(categoryService);
  const productController = new ProductController(productService);
  const serviceController = new ServiceController(serviceService);

  return {
    categoryService,
    productService,
    serviceService,
    activityService,
    categoryController,
    productController,
    serviceController,
  };
}
