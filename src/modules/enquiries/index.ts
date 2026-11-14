import { Pool } from 'pg';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';
import { createCrmModule, CrmModule } from '../crm';

// Repositories & Storage
import { PostgresEnquiryRepository } from './infrastructure/repositories/postgres-enquiry-repository';
import { PostgresRequirementRepository } from './infrastructure/repositories/postgres-requirement-repository';
import { PostgresReviewRepository } from './infrastructure/repositories/postgres-review-repository';
import { PostgresClarificationRepository } from './infrastructure/repositories/postgres-clarification-repository';
import { PostgresDocumentRepository } from './infrastructure/repositories/postgres-document-repository';
import { PostgresEnquiryActivityRepository } from './infrastructure/repositories/postgres-enquiry-activity-repository';
import { SimulatedObjectStorageService } from './infrastructure/storage/simulated-object-storage-service';
import { IObjectStorageService } from './domain/services/object-storage-service';

// Services
import { EnquiryService } from './application/services/enquiry-service';
import { RequirementService } from './application/services/requirement-service';
import { ReviewService } from './application/services/review-service';
import { ClarificationService } from './application/services/clarification-service';
import { DocumentService } from './application/services/document-service';
import { EnquiryActivityService } from './application/services/enquiry-activity-service';

// Controllers
import { EnquiryController } from './presentation/controllers/enquiry-controller';
import { EnquiryTechnicalController } from './presentation/controllers/enquiry-technical-controller';

// Re-export Domain
export * from './domain/entities/enquiry';
export * from './domain/entities/requirement';
export * from './domain/entities/review';
export * from './domain/entities/clarification';
export * from './domain/entities/document';
export * from './domain/entities/activity';
export * from './domain/services/enquiry-state-machine';
export * from './domain/services/object-storage-service';

// Re-export Application
export * from './application/dtos/enquiry-dtos';
export * from './application/dtos/requirement-dtos';
export * from './application/dtos/review-dtos';
export * from './application/dtos/clarification-dtos';
export * from './application/dtos/document-dtos';
export * from './application/services/enquiry-service';
export * from './application/services/requirement-service';
export * from './application/services/review-service';
export * from './application/services/clarification-service';
export * from './application/services/document-service';
export * from './application/services/enquiry-activity-service';

// Re-export Presentation
export * from './presentation/controllers/enquiry-controller';
export * from './presentation/controllers/enquiry-technical-controller';

export interface EnquiriesModule {
  enquiryService: EnquiryService;
  requirementService: RequirementService;
  reviewService: ReviewService;
  clarificationService: ClarificationService;
  documentService: DocumentService;
  activityService: EnquiryActivityService;
  storageService: IObjectStorageService;
  enquiryController: EnquiryController;
  enquiryTechnicalController: EnquiryTechnicalController;
}

export function createEnquiriesModule(options?: {
  pool?: Pool;
  storage?: IObjectStorageService;
  crmModule?: CrmModule;
}): EnquiriesModule {
  const pool = options?.pool ?? getDatabasePool();
  const storageService = options?.storage ?? new SimulatedObjectStorageService();
  const crm = options?.crmModule ?? createCrmModule({ pool });

  const enquiryRepo = new PostgresEnquiryRepository();
  const requirementRepo = new PostgresRequirementRepository();
  const reviewRepo = new PostgresReviewRepository();
  const clarificationRepo = new PostgresClarificationRepository();
  const documentRepo = new PostgresDocumentRepository();
  const activityRepo = new PostgresEnquiryActivityRepository();

  const enquiryService = new EnquiryService(enquiryRepo, reviewRepo, activityRepo, crm, pool);
  const requirementService = new RequirementService(
    requirementRepo,
    enquiryRepo,
    activityRepo,
    pool,
  );
  const reviewService = new ReviewService(reviewRepo, enquiryRepo, activityRepo, pool);
  const clarificationService = new ClarificationService(
    clarificationRepo,
    enquiryRepo,
    activityRepo,
    pool,
  );
  const documentService = new DocumentService(
    documentRepo,
    enquiryRepo,
    activityRepo,
    storageService,
    pool,
  );
  const activityService = new EnquiryActivityService(activityRepo, pool);

  const enquiryController = new EnquiryController(enquiryService);
  const enquiryTechnicalController = new EnquiryTechnicalController(
    requirementService,
    reviewService,
    clarificationService,
    documentService,
    activityService,
  );

  return {
    enquiryService,
    requirementService,
    reviewService,
    clarificationService,
    documentService,
    activityService,
    storageService,
    enquiryController,
    enquiryTechnicalController,
  };
}
