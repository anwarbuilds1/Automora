import { Pool } from 'pg';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';
import { createCrmModule } from '../crm';
import { createEnquiriesModule } from '../enquiries';

// Repositories
import { PostgresQuotationRepository } from './infrastructure/repositories/postgres-quotation-repository';
import { PostgresQuotationVersionRepository } from './infrastructure/repositories/postgres-quotation-version-repository';
import { PostgresQuotationItemRepository } from './infrastructure/repositories/postgres-quotation-item-repository';
import { PostgresQuotationActivityRepository } from './infrastructure/repositories/postgres-quotation-activity-repository';

// Services
import { QuotationService } from './application/services/quotation-service';
import { QuotationItemService } from './application/services/quotation-item-service';
import { QuotationRevisionService } from './application/services/quotation-revision-service';
import { QuotationLifecycleService } from './application/services/quotation-lifecycle-service';
import { QuotationEnquiryService } from './application/services/quotation-enquiry-service';

// Controllers
import { QuotationController } from './presentation/controllers/quotation-controller';
import { QuotationVersionController } from './presentation/controllers/quotation-version-controller';
import { QuotationItemController } from './presentation/controllers/quotation-item-controller';

// Re-exports
export * from './domain';
export * from './application';
export * from './infrastructure';
export * from './presentation';

export interface QuotationsModule {
  quotationService: QuotationService;
  itemService: QuotationItemService;
  revisionService: QuotationRevisionService;
  lifecycleService: QuotationLifecycleService;
  quotationEnquiryService: QuotationEnquiryService;
  quotationController: QuotationController;
  versionController: QuotationVersionController;
  itemController: QuotationItemController;
}

export function createQuotationsModule(options?: { pool?: Pool }): QuotationsModule {
  const pool = options?.pool ?? getDatabasePool();

  const quotationRepo = new PostgresQuotationRepository();
  const versionRepo = new PostgresQuotationVersionRepository();
  const itemRepo = new PostgresQuotationItemRepository();
  const activityRepo = new PostgresQuotationActivityRepository();

  const crm = createCrmModule({ pool });
  const enquiries = createEnquiriesModule({ pool });

  const quotationService = new QuotationService(quotationRepo, versionRepo, activityRepo, pool);
  const itemService = new QuotationItemService(versionRepo, itemRepo, activityRepo, pool);
  const revisionService = new QuotationRevisionService(
    quotationRepo,
    versionRepo,
    itemRepo,
    activityRepo,
    pool,
  );
  const lifecycleService = new QuotationLifecycleService(
    quotationRepo,
    versionRepo,
    itemRepo,
    activityRepo,
    pool,
  );
  const quotationEnquiryService = new QuotationEnquiryService(
    quotationRepo,
    versionRepo,
    activityRepo,
    crm.customerService,
    enquiries.enquiryService,
    enquiries.reviewService,
    enquiries.requirementService,
    pool,
  );

  const quotationController = new QuotationController(quotationService, quotationEnquiryService);
  const versionController = new QuotationVersionController(
    revisionService,
    lifecycleService,
    versionRepo,
    itemRepo,
    pool,
  );
  const itemController = new QuotationItemController(itemService);

  return {
    quotationService,
    itemService,
    revisionService,
    lifecycleService,
    quotationEnquiryService,
    quotationController,
    versionController,
    itemController,
  };
}
