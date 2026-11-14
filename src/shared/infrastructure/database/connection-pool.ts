import { Pool, PoolConfig } from 'pg';

const pools = new Map<string, Pool>();

export interface DatabasePoolOptions extends PoolConfig {
  connectionString?: string;
}

export function getDatabasePool(connectionStringOrConfig?: string | DatabasePoolOptions): Pool {
  let connectionString: string;
  let poolConfig: PoolConfig = {};

  if (typeof connectionStringOrConfig === 'string') {
    connectionString = connectionStringOrConfig;
    poolConfig = { connectionString };
  } else if (connectionStringOrConfig?.connectionString) {
    connectionString = connectionStringOrConfig.connectionString;
    poolConfig = connectionStringOrConfig;
  } else {
    const envUrl = process.env.DATABASE_URL;
    if (!envUrl) {
      throw new Error('DATABASE_URL environment variable is not defined.');
    }
    connectionString = envUrl;
    poolConfig = { connectionString };
  }

  const existingPool = pools.get(connectionString);
  if (existingPool) {
    return existingPool;
  }

  const pool = new Pool({
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ...poolConfig,
  });

  pool.on('error', (err) => {
    // Prevent uncaught exceptions on idle clients
    console.error('Unexpected error on idle PostgreSQL client:', err);
  });

  pools.set(connectionString, pool);
  return pool;
}

export async function closeDatabasePool(connectionString?: string): Promise<void> {
  if (connectionString) {
    const pool = pools.get(connectionString);
    if (pool) {
      await pool.end();
      pools.delete(connectionString);
    }
    return;
  }

  const closePromises = Array.from(pools.values()).map((p) => p.end());
  await Promise.all(closePromises);
  pools.clear();
}

export async function checkDatabaseHealth(pool?: Pool): Promise<boolean> {
  const activePool = pool ?? getDatabasePool();
  try {
    const result = await activePool.query('SELECT 1 as healthy');
    return result.rows.length === 1 && result.rows[0].healthy === 1;
  } catch {
    return false;
  }
}
