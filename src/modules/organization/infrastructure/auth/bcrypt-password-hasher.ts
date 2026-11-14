import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { IPasswordHasher } from '../../domain/services/password-hasher';
import { ValidationError } from '../../../../shared/errors/validation-error';

export class BcryptPasswordHasher implements IPasswordHasher {
  private readonly saltRounds: number;

  constructor(saltRounds = 10) {
    this.saltRounds = saltRounds;
  }

  private preparePassword(password: string): string {
    return crypto.createHash('sha256').update(password, 'utf8').digest('base64');
  }

  public async hash(password: string): Promise<string> {
    if (!password || password.trim().length === 0) {
      throw new ValidationError('Password cannot be empty.');
    }
    if (password.length < 8) {
      throw new ValidationError('Password must be at least 8 characters long.');
    }
    const prepared = this.preparePassword(password);
    const salt = await bcrypt.genSalt(this.saltRounds);
    return bcrypt.hash(prepared, salt);
  }

  public async compare(password: string, hash: string): Promise<boolean> {
    if (!password || !hash) {
      return false;
    }
    const prepared = this.preparePassword(password);
    return bcrypt.compare(prepared, hash);
  }
}
