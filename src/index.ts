/**
 * Automora: The Operating System for Industrial Businesses
 *
 * Core Application Entry Point
 * Architecture: Modular Monolith
 */

export const APPLICATION_METADATA = {
  name: 'Automora',
  version: '0.3.0-alpha',
  description: 'Enterprise B2B SaaS for Industrial Automation Companies',
  status: 'Phase 3 Step 2: Quotation Core & Financial Calculation Engine Complete',
} as const;

export function getApplicationInfo(): typeof APPLICATION_METADATA {
  return APPLICATION_METADATA;
}

export * from './shared/errors';
export * from './shared/infrastructure/database';
export * from './modules/organization';
export * from './modules/crm';
export * from './modules/enquiries';
export * from './modules/catalog';
export * from './modules/suppliers';
export * from './modules/quotations';
