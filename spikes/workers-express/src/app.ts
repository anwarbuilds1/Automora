/**
 * Automora Workers Express Spike - Express Application Setup
 * Mounts authentic middleware pipeline, routes, controllers, and error handlers
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { createOrganizationModule, TenantRequest } from '../../../src/modules/organization';
import { createQuotationsModule } from '../../../src/modules/quotations';
import {
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  ConflictError,
} from '../../../src/shared/errors';
import { getDatabasePool } from '../../../src/shared/infrastructure/database/connection-pool';
import { createAuthMiddleware } from './middleware/auth-middleware';
import { createTenantMiddleware } from './middleware/tenant-middleware';
import { errorMiddleware } from './middleware/error-middleware';

export interface SpikeAppOptions {
  pool?: Pool;
  jwtSecret?: string;
}

export function createSpikeApp(options?: SpikeAppOptions): Express {
  const app = express();

  // 1. Core JSON body parser with limit
  app.use(express.json({ limit: '1mb' }));

  // 2. Resolve database pool safely
  const pool =
    options?.pool ??
    getDatabasePool(
      process.env.DATABASE_URL ||
        process.env.DATABASE_TEST_URL ||
        'postgres://automora_app:automora_pass@localhost:5432/automora_test',
    );

  // 3. Instantiate domain modules with resolved connection pool
  const orgModule = createOrganizationModule({
    pool,
    jwtSecret: options?.jwtSecret ?? process.env.JWT_SECRET,
  });
  const quotationsModule = createQuotationsModule({ pool });

  // 4. Adapter middlewares
  const auth = createAuthMiddleware(orgModule.authGuard);
  const tenant = createTenantMiddleware(orgModule.tenantContextMiddleware);

  // 5. Infrastructure & diagnostic endpoints
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      runtime: 'cloudflare-workers',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/v1/echo', (req: Request, res: Response) => {
    res.status(200).json({ received: req.body });
  });

  app.get('/api/v1/stream', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.write('chunk-1\n');
    res.write('chunk-2\n');
    res.end('chunk-end\n');
  });

  // Diagnostic route for testing error serialization contracts
  app.get('/api/v1/test/errors', (req: Request, _res: Response, next: NextFunction) => {
    const errorType = req.query.type as string;
    try {
      switch (errorType) {
        case 'unauthorized':
          throw new UnauthorizedError('Test unauthorized error.');
        case 'forbidden':
          throw new ForbiddenError('Test forbidden error.');
        case 'validation':
          throw new ValidationError('Test validation error.');
        case 'not_found':
          throw new NotFoundError('Test not found error.');
        case 'conflict':
          throw new ConflictError('Test conflict error.');
        case 'database_rls': {
          const rlsErr = new Error('new row violates row-level security policy') as Error & {
            code: string;
          };
          rlsErr.code = '42501';
          throw rlsErr;
        }
        default:
          throw new Error('Test generic unhandled error.');
      }
    } catch (err) {
      next(err);
    }
  });

  // 6. Authentic Quotations Pipeline: AuthGuard -> TenantContext -> RBAC -> Controller
  app.get(
    '/api/v1/quotations',
    auth,
    tenant,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await quotationsModule.quotationController.listQuotations(
          req as unknown as TenantRequest,
          req.query,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  app.get(
    '/api/v1/quotations/:id',
    auth,
    tenant,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await quotationsModule.quotationController.getQuotation(
          req as unknown as TenantRequest,
          req.params.id,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // 7. Route Not Found handler
  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError(`Route '${req.method} ${req.path}' not found.`));
  });

  // 8. Centralized Error Handling Middleware
  app.use(errorMiddleware);

  return app;
}
