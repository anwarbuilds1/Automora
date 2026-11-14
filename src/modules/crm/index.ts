import { Pool } from 'pg';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';

// Repositories
import { PostgresCustomerRepository } from './infrastructure/repositories/postgres-customer-repository';
import { PostgresContactRepository } from './infrastructure/repositories/postgres-contact-repository';
import { PostgresLeadRepository } from './infrastructure/repositories/postgres-lead-repository';
import { PostgresFollowUpRepository } from './infrastructure/repositories/postgres-follow-up-repository';
import { PostgresActivityRepository } from './infrastructure/repositories/postgres-activity-repository';

// Services
import { CustomerService } from './application/services/customer-service';
import { ContactService } from './application/services/contact-service';
import { LeadService } from './application/services/lead-service';
import { FollowUpService } from './application/services/follow-up-service';
import { ActivityService } from './application/services/activity-service';

// Controllers
import { CustomerController } from './presentation/controllers/customer-controller';
import { LeadController } from './presentation/controllers/lead-controller';

// Re-export Domain
export * from './domain/entities/customer';
export * from './domain/entities/contact';
export * from './domain/entities/lead';
export * from './domain/entities/follow-up';
export * from './domain/entities/activity';

// Re-export Application DTOs & Services
export * from './application/dtos/customer-dtos';
export * from './application/dtos/lead-dtos';
export * from './application/services/customer-service';
export * from './application/services/contact-service';
export * from './application/services/lead-service';
export * from './application/services/follow-up-service';
export * from './application/services/activity-service';
export * from './application/services/member-validator';
export * from './application/services/lead-activity-helper';

// Re-export Infrastructure Repositories
export * from './infrastructure/repositories/postgres-customer-repository';
export * from './infrastructure/repositories/postgres-contact-repository';
export * from './infrastructure/repositories/postgres-lead-repository';
export * from './infrastructure/repositories/postgres-follow-up-repository';
export * from './infrastructure/repositories/postgres-activity-repository';

// Re-export Presentation
export * from './presentation/controllers/customer-controller';
export * from './presentation/controllers/lead-controller';

export interface CrmModule {
  customerService: CustomerService;
  contactService: ContactService;
  leadService: LeadService;
  followUpService: FollowUpService;
  activityService: ActivityService;
  customerController: CustomerController;
  leadController: LeadController;
}

export function createCrmModule(options?: { pool?: Pool }): CrmModule {
  const pool = options?.pool ?? getDatabasePool();

  const customerRepo = new PostgresCustomerRepository();
  const contactRepo = new PostgresContactRepository();
  const leadRepo = new PostgresLeadRepository();
  const followUpRepo = new PostgresFollowUpRepository();
  const activityRepo = new PostgresActivityRepository();

  const customerService = new CustomerService(customerRepo, contactRepo, activityRepo, pool);
  const contactService = new ContactService(contactRepo, customerRepo, activityRepo, pool);
  const leadService = new LeadService(leadRepo, activityRepo, pool);
  const followUpService = new FollowUpService(followUpRepo, leadRepo, activityRepo, pool);
  const activityService = new ActivityService(activityRepo, pool);

  const customerController = new CustomerController(customerService, contactService);
  const leadController = new LeadController(leadService, followUpService, activityService);

  return {
    customerService,
    contactService,
    leadService,
    followUpService,
    activityService,
    customerController,
    leadController,
  };
}
