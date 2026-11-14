import { DomainError } from './domain-error';

export class UnauthorizedError extends DomainError {
  constructor(message = 'Authentication required', details?: unknown) {
    super(message, 'UNAUTHORIZED', 401, details);
  }
}
