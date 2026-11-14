import { Pool, PoolClient } from 'pg';
import { getDatabasePool } from './connection-pool';
import { ValidationError } from '../../errors/validation-error';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TenantTransactionOptions {
  pool?: Pool;
  isolationLevel?: 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';
}

export async function runInTenantTransaction<T>(
  tenantId: string,
  callback: (client: PoolClient) => Promise<T>,
  options?: TenantTransactionOptions,
): Promise<T> {
  if (!tenantId || !UUID_REGEX.test(tenantId)) {
    throw new ValidationError(
      `Invalid tenant identifier format: '${tenantId}'. A valid UUID is required.`,
    );
  }

  const pool = options?.pool ?? getDatabasePool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (options?.isolationLevel) {
      await client.query(`SET TRANSACTION ISOLATION LEVEL ${options.isolationLevel}`);
    }

    // Set transaction-local tenant context (is_local = true)
    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);

    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Error during transaction rollback:', rollbackError);
    }
    throw error;
  } finally {
    try {
      // Discard any residual session settings before returning to pool
      await client.query('RESET ALL');
    } catch (resetError) {
      console.warn('Failed to reset connection state in finally block:', resetError);
    }
    client.release();
  }
}

export async function runWithoutTenantContext<T>(
  callback: (client: PoolClient) => Promise<T>,
  options?: TenantTransactionOptions,
): Promise<T> {
  const pool = options?.pool ?? getDatabasePool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    // Explicitly clear tenant context for system queries
    await client.query("SELECT set_config('app.current_tenant_id', '', true)");

    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Error during transaction rollback:', rollbackError);
    }
    throw error;
  } finally {
    try {
      await client.query('RESET ALL');
    } catch (resetError) {
      console.warn('Failed to reset connection state:', resetError);
    }
    client.release();
  }
}
