/**
 * Automora Workers Express Spike - Type Definitions
 * Phase 4 Step 4.1: Isolated Native HTTP Bridge Proof of Concept
 */

import { Request } from 'express';
import { TenantContext } from '../../../src/modules/organization';

export interface Env {
  NODE_ENV?: string;
  JWT_SECRET?: string;
  PORT?: string;
  DATABASE_URL?: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface SpikeRequest extends Request {
  user?: AuthenticatedUser;
  tenant?: TenantContext;
}
