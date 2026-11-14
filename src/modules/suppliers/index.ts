import { Pool } from 'pg';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';

// Repositories
import { PostgresSupplierRepository } from './infrastructure/repositories/postgres-supplier-repository';
import { PostgresSupplierContactRepository } from './infrastructure/repositories/postgres-supplier-contact-repository';
import { PostgresSupplierMappingRepository } from './infrastructure/repositories/postgres-supplier-mapping-repository';
import { PostgresSupplierQuotationRepository } from './infrastructure/repositories/postgres-supplier-quotation-repository';
import { PostgresSupplierQuotationItemRepository } from './infrastructure/repositories/postgres-supplier-quotation-item-repository';
import { PostgresSupplierActivityRepository } from './infrastructure/repositories/postgres-supplier-activity-repository';

// Services
import { SupplierService } from './application/services/supplier-service';
import { SupplierContactService } from './application/services/supplier-contact-service';
import { SupplierQuotationService } from './application/services/supplier-quotation-service';
import { SupplierActivityService } from './application/services/supplier-activity-service';

// Controllers
import { SupplierController } from './presentation/controllers/supplier-controller';
import { SupplierQuotationController } from './presentation/controllers/supplier-quotation-controller';

// Re-export layers
export * from './domain';
export * from './application';
export * from './infrastructure';
export * from './presentation';

export interface SuppliersModule {
  supplierService: SupplierService;
  contactService: SupplierContactService;
  quotationService: SupplierQuotationService;
  activityService: SupplierActivityService;
  supplierController: SupplierController;
  quotationController: SupplierQuotationController;
}

export function createSuppliersModule(options?: { pool?: Pool }): SuppliersModule {
  const pool = options?.pool ?? getDatabasePool();

  const supplierRepo = new PostgresSupplierRepository();
  const contactRepo = new PostgresSupplierContactRepository();
  const mappingRepo = new PostgresSupplierMappingRepository();
  const quoteRepo = new PostgresSupplierQuotationRepository();
  const itemRepo = new PostgresSupplierQuotationItemRepository();
  const activityRepo = new PostgresSupplierActivityRepository();

  const supplierService = new SupplierService(supplierRepo, activityRepo, pool);
  const contactService = new SupplierContactService(supplierRepo, contactRepo, activityRepo, pool);
  const quotationService = new SupplierQuotationService(
    supplierRepo,
    quoteRepo,
    itemRepo,
    mappingRepo,
    activityRepo,
    pool,
  );
  const activityService = new SupplierActivityService(activityRepo, pool);

  const supplierController = new SupplierController(supplierService, contactService);
  const quotationController = new SupplierQuotationController(quotationService);

  return {
    supplierService,
    contactService,
    quotationService,
    activityService,
    supplierController,
    quotationController,
  };
}
