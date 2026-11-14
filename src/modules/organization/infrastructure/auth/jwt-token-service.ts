import jwt from 'jsonwebtoken';
import { ITokenService, TokenPayload } from '../../domain/services/token-service';
import { UnauthorizedError } from '../../../../shared/errors/unauthorized-error';

export interface JwtTokenServiceOptions {
  secret?: string;
  defaultExpiresIn?: string | number;
}

export class JwtTokenService implements ITokenService {
  private readonly secret: string;
  private readonly defaultExpiresIn: string | number;

  constructor(options?: JwtTokenServiceOptions) {
    const configuredSecret = options?.secret ?? process.env.JWT_SECRET;
    if (!configuredSecret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('FATAL: JWT_SECRET must be set in production environment.');
      }
      this.secret = 'automora_development_insecure_jwt_secret_change_in_production';
    } else {
      this.secret = configuredSecret;
    }
    this.defaultExpiresIn = options?.defaultExpiresIn ?? '24h';
  }

  public generateToken(payload: TokenPayload, expiresIn?: string | number): string {
    const options: jwt.SignOptions = {
      algorithm: 'HS256',
      issuer: 'automora',
      audience: 'automora-api',
      expiresIn: (expiresIn ?? this.defaultExpiresIn) as jwt.SignOptions['expiresIn'],
    };
    return jwt.sign(payload, this.secret, options);
  }

  public verifyToken(token: string): TokenPayload {
    if (!token) {
      throw new UnauthorizedError('Missing authentication token.');
    }

    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        issuer: 'automora',
        audience: 'automora-api',
      });
      if (typeof decoded === 'string') {
        throw new UnauthorizedError('Malformed authentication token.');
      }
      return decoded as unknown as TokenPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Authentication token has expired.', {
          expiredAt: error.expiredAt,
        });
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError('Invalid authentication token signature.');
      }
      throw new UnauthorizedError('Authentication failed.');
    }
  }
}
