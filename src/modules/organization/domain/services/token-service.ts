export interface TokenPayload {
  sub: string;
  email: string;
  organizationId?: string;
  roles?: string[];
  permissions?: string[];
  [key: string]: unknown;
}

export interface ITokenService {
  generateToken(payload: TokenPayload, expiresIn?: string | number): string;
  verifyToken(token: string): TokenPayload;
}
