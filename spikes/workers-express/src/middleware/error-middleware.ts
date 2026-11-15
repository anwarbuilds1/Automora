/**
 * Automora Workers Express Spike - Error Handling Middleware
 * Standardized error serialization adhering to Automora error envelope
 */

import { Request, Response, NextFunction } from 'express';
import { DomainError } from '../../../../src/shared/errors/domain-error';
import { formatErrorResponse } from '../../../../src/shared/errors/error-formatter';

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  body?: string;
}

interface PostgresDatabaseError extends Error {
  code?: string;
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Handle Express body-parser malformed JSON syntax errors
  const syntaxErr = err as BodyParserSyntaxError;
  if (syntaxErr instanceof SyntaxError && syntaxErr.status === 400 && 'body' in syntaxErr) {
    res.status(400).json({
      statusCode: 400,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON payload provided in request body.',
      },
    });
    return;
  }

  // Handle DomainError hierarchy (ValidationError, UnauthorizedError, ForbiddenError, etc.)
  if (err instanceof DomainError) {
    const formatted = formatErrorResponse(err, process.env.NODE_ENV === 'production');
    res.status(formatted.statusCode).json(formatted);
    return;
  }

  // Handle PostgreSQL RLS violation (SQLSTATE 42501)
  const pgErr = err as PostgresDatabaseError;
  if (pgErr && pgErr.code === '42501') {
    res.status(403).json({
      statusCode: 403,
      error: {
        code: 'INSUFFICIENT_PRIVILEGE',
        message: 'Database permission denied: tenant isolation boundary enforced.',
      },
    });
    return;
  }

  // Fallback internal server error
  const formatted = formatErrorResponse(err, process.env.NODE_ENV === 'production');
  res.status(formatted.statusCode).json(formatted);
}
