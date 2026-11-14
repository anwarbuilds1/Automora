import { DomainError } from './domain-error';

export class ForbiddenError extends DomainError {
  constructor(message = 'Access forbidden', details?: unknown) {
    super(message, 'FORBIDDEN', 403, details);
  }
}
