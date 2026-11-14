import { ITokenService } from '../../domain/services/token-service';
import { UnauthorizedError } from '../../../../shared/errors/unauthorized-error';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface GenericRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
  [key: string]: unknown;
}

export class AuthGuard {
  private readonly tokenService: ITokenService;

  constructor(tokenService: ITokenService) {
    this.tokenService = tokenService;
  }

  public extractToken(authHeader?: string | string[]): string {
    if (!authHeader) {
      throw new UnauthorizedError('Missing Authorization header.');
    }

    const headerValue = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    const parts = headerValue.trim().split(' ');

    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
      throw new UnauthorizedError("Malformed Authorization header. Format: 'Bearer <token>'.");
    }

    return parts[1];
  }

  public authenticate(req: GenericRequest): AuthenticatedUser {
    const rawHeader = req.headers['authorization'] ?? req.headers['Authorization'];
    const token = this.extractToken(rawHeader);
    const payload = this.tokenService.verifyToken(token);

    const user: AuthenticatedUser = {
      id: payload.sub,
      email: payload.email,
    };

    req.user = user;
    return user;
  }
}
