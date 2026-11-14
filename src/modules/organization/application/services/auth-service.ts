import { Pool } from 'pg';
import { IPasswordHasher } from '../../domain/services/password-hasher';
import { ITokenService, TokenPayload } from '../../domain/services/token-service';
import { toUserProfile } from '../../domain/entities/user';
import { PostgresUserRepository } from '../../infrastructure/repositories/postgres-user-repository';
import {
  AuthResponse,
  LoginInput,
  RegisterUserInput,
  loginSchema,
  registerSchema,
} from '../dtos/auth-dtos';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import { UnauthorizedError } from '../../../../shared/errors/unauthorized-error';
import { ForbiddenError } from '../../../../shared/errors/forbidden-error';
import { getDatabasePool } from '../../../../shared/infrastructure/database/connection-pool';

export class AuthService {
  private readonly userRepo: PostgresUserRepository;
  private readonly passwordHasher: IPasswordHasher;
  private readonly tokenService: ITokenService;
  private readonly pool: Pool;

  constructor(
    userRepo: PostgresUserRepository,
    passwordHasher: IPasswordHasher,
    tokenService: ITokenService,
    pool?: Pool,
  ) {
    this.userRepo = userRepo;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
    this.pool = pool ?? getDatabasePool();
  }

  public async register(rawInput: RegisterUserInput): Promise<AuthResponse> {
    const input = registerSchema.parse(rawInput);
    const client = await this.pool.connect();

    try {
      const existing = await this.userRepo.findByEmail(client, input.email);
      if (existing) {
        throw new ConflictError(`User with email '${input.email}' already exists.`);
      }

      const passwordHash = await this.passwordHasher.hash(input.password);
      let user;
      try {
        user = await this.userRepo.create(client, {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
        });
      } catch (err: unknown) {
        if ((err as { code?: string })?.code === '23505') {
          throw new ConflictError(`User with email '${input.email}' already exists.`);
        }
        throw err;
      }

      const token = this.tokenService.generateToken({
        sub: user.id,
        email: user.email,
      });

      return {
        token,
        user: toUserProfile(user),
      };
    } finally {
      client.release();
    }
  }

  public async login(rawInput: LoginInput): Promise<AuthResponse> {
    const input = loginSchema.parse(rawInput);
    const client = await this.pool.connect();

    try {
      const user = await this.userRepo.findByEmail(client, input.email);
      if (!user) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      if (!user.isActive) {
        throw new ForbiddenError('User account is deactivated. Please contact support.');
      }

      const isMatch = await this.passwordHasher.compare(input.password, user.passwordHash);
      if (!isMatch) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      const token = this.tokenService.generateToken({
        sub: user.id,
        email: user.email,
      });

      return {
        token,
        user: toUserProfile(user),
      };
    } finally {
      client.release();
    }
  }

  public verifyToken(token: string): TokenPayload {
    return this.tokenService.verifyToken(token);
  }
}
