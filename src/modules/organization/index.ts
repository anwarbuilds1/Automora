import { Pool } from 'pg';
import { BcryptPasswordHasher } from './infrastructure/auth/bcrypt-password-hasher';
import { JwtTokenService } from './infrastructure/auth/jwt-token-service';
import { PostgresOrganizationRepository } from './infrastructure/repositories/postgres-organization-repository';
import { PostgresUserRepository } from './infrastructure/repositories/postgres-user-repository';
import { PostgresMembershipRepository } from './infrastructure/repositories/postgres-membership-repository';
import { AuthService } from './application/services/auth-service';
import { OrganizationService } from './application/services/organization-service';
import { AuthGuard } from './presentation/middleware/auth-guard';
import { TenantContextMiddleware } from './presentation/middleware/tenant-context-middleware';
import { getDatabasePool } from '../../shared/infrastructure/database/connection-pool';

// Re-export Domain
export * from './domain/entities/organization';
export * from './domain/entities/user';
export * from './domain/entities/membership';
export * from './domain/entities/role';
export * from './domain/services/password-hasher';
export * from './domain/services/token-service';

// Re-export Application DTOs & Services
export * from './application/dtos/auth-dtos';
export * from './application/dtos/organization-dtos';
export * from './application/services/auth-service';
export * from './application/services/organization-service';

// Re-export Presentation Middleware
export * from './presentation/middleware/auth-guard';
export * from './presentation/middleware/tenant-context-middleware';
export * from './presentation/middleware/rbac-guard';

export interface OrganizationModule {
  authService: AuthService;
  organizationService: OrganizationService;
  authGuard: AuthGuard;
  tenantContextMiddleware: TenantContextMiddleware;
}

export function createOrganizationModule(options?: {
  pool?: Pool;
  jwtSecret?: string;
  bcryptRounds?: number;
}): OrganizationModule {
  const pool = options?.pool ?? getDatabasePool();
  const passwordHasher = new BcryptPasswordHasher(options?.bcryptRounds ?? 10);
  const tokenService = new JwtTokenService({ secret: options?.jwtSecret });

  const userRepo = new PostgresUserRepository();
  const orgRepo = new PostgresOrganizationRepository();
  const memberRepo = new PostgresMembershipRepository();

  const authService = new AuthService(userRepo, passwordHasher, tokenService, pool);
  const organizationService = new OrganizationService(orgRepo, memberRepo, userRepo, pool);
  const authGuard = new AuthGuard(tokenService);
  const tenantContextMiddleware = new TenantContextMiddleware(memberRepo, pool);

  return {
    authService,
    organizationService,
    authGuard,
    tenantContextMiddleware,
  };
}
