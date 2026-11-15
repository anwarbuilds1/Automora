/**
 * Automora Workers Express Spike - Authentication Middleware Adapter
 * Bridges Express request context to authentic domain AuthGuard
 */

import { Request, Response, NextFunction } from 'express';
import { AuthGuard, GenericRequest } from '../../../../src/modules/organization';

export function createAuthMiddleware(authGuard: AuthGuard) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      authGuard.authenticate(req as unknown as GenericRequest);
      next();
    } catch (error) {
      next(error);
    }
  };
}
