import { PoolClient, QueryResult } from 'pg';
import { User } from '../../domain/entities/user';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
}

export class PostgresUserRepository {
  private mapRow(row: UserRow): User {
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      firstName: row.first_name,
      lastName: row.last_name,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public async create(client: PoolClient, input: CreateUserInput): Promise<User> {
    const query = `
      INSERT INTO users (email, password_hash, first_name, last_name)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;
    const values = [
      input.email.toLowerCase().trim(),
      input.passwordHash,
      input.firstName.trim(),
      input.lastName.trim(),
    ];
    const result: QueryResult<UserRow> = await client.query(query, values);
    return this.mapRow(result.rows[0]);
  }

  public async findByEmail(client: PoolClient, email: string): Promise<User | null> {
    const query = `
      SELECT * FROM users
      WHERE email = $1;
    `;
    const result: QueryResult<UserRow> = await client.query(query, [email.toLowerCase().trim()]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRow(result.rows[0]);
  }

  public async findById(client: PoolClient, id: string): Promise<User | null> {
    const query = `
      SELECT * FROM users
      WHERE id = $1;
    `;
    const result: QueryResult<UserRow> = await client.query(query, [id]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRow(result.rows[0]);
  }
}
