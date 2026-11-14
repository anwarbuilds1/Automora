import { DomainError } from './domain-error';

export class NotFoundError extends DomainError {
  constructor(entityName: string, identifier?: string | number) {
    const msg = identifier
      ? `${entityName} with identifier '${identifier}' was not found.`
      : `${entityName} was not found.`;
    super(msg, 'NOT_FOUND', 404, { entityName, identifier });
  }
}
