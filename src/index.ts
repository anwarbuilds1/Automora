/**
 * Automora: The Operating System for Industrial Businesses
 *
 * Core Application Entry Point
 * Architecture: Modular Monolith
 *
 * Note: Feature modules are located under `src/modules/`.
 * Shared utilities and domain primitives are located under `src/shared/`.
 */

export const APPLICATION_METADATA = {
  name: 'Automora',
  version: '0.1.0-alpha',
  description: 'Enterprise B2B SaaS for Industrial Automation Companies',
  status: 'Governance & Documentation Phase',
} as const;

export function getApplicationInfo(): typeof APPLICATION_METADATA {
  return APPLICATION_METADATA;
}
