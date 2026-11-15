/**
 * Automora Workers Express Spike - Tenant Context Middleware Adapter
 * Bridges Express request context to authentic domain TenantContextMiddleware
 * Executes Transaction 1 (membership & permission resolution)
 */

import { Request, Response, NextFunction } from 'express';
import { TenantContextMiddleware, TenantRequest } from '../../../../src/modules/organization';

export function createTenantMiddleware(tenantContextMiddleware: TenantContextMiddleware) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      await tenantContextMiddleware.resolveTenantContext(req as unknown as TenantRequest);
      next();
    } catch (error) {
      next(error);
    }
  };
}
