import { DomainError } from './domain-error';

export interface FormattedErrorResponse {
  statusCode: number;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function formatErrorResponse(
  error: unknown,
  isProduction = process.env.NODE_ENV === 'production',
): FormattedErrorResponse {
  if (error instanceof DomainError) {
    return {
      statusCode: error.statusCode,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    };
  }

  return {
    statusCode: 500,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred.',
      details: isProduction ? undefined : error instanceof Error ? error.message : String(error),
    },
  };
}
