#!/usr/bin/env node

/**
 * Automora Lightweight PostgreSQL Migration Runner
 *
 * Runs transactional schema migrations and tracks applied versions
 * in the `schema_migrations` table.
 *
 * Usage:
 *   pnpm migration:up
 *   pnpm migration:down
 *   pnpm migration:status
 */

import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;

const MIGRATIONS_DIR = path.join(process.cwd(), 'migrations');

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  // Check if .env file exists and parse it manually if needed
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('DATABASE_URL=')) {
        return trimmed.replace('DATABASE_URL=', '').trim();
      }
    }
  }
  return 'postgresql://automora_app:automora_pass@localhost:5432/automora_dev';
}

async function initMigrationTable(client: pg.PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(100) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function getAppliedMigrations(client: pg.PoolClient): Promise<Set<string>> {
  await initMigrationTable(client);
  const result = await client.query<{ version: string }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC',
  );
  return new Set(result.rows.map((r) => r.version));
}

function getMigrationFiles(): {
  version: string;
  name: string;
  upPath: string;
  downPath: string;
}[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }
  const files = fs.readdirSync(MIGRATIONS_DIR).sort();
  const upFiles = files.filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'));

  return upFiles.map((upFile) => {
    const parts = upFile.split('_');
    const version = parts[0];
    const name = upFile.replace(`${version}_`, '').replace('.sql', '');
    const upPath = path.join(MIGRATIONS_DIR, upFile);
    const downPath = path.join(MIGRATIONS_DIR, `${version}_${name}.down.sql`);
    return { version, name, upPath, downPath };
  });
}

async function runUp(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    const applied = await getAppliedMigrations(client);
    const migrations = getMigrationFiles();
    const pending = migrations.filter((m) => !applied.has(m.version));

    if (pending.length === 0) {
      console.log('✅ Database is already up to date. No pending migrations.');
      return;
    }

    console.log(`Found ${pending.length} pending migration(s)...`);

    for (const mig of pending) {
      console.log(`Applying ${mig.version}_${mig.name}...`);
      const sql = fs.readFileSync(mig.upPath, 'utf8');

      await client.query('BEGIN');
      await client.query("SELECT set_config('app.is_system_admin', 'true', true)");
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [
          mig.version,
          mig.name,
        ]);
        await client.query('COMMIT');
        console.log(`✅ Applied ${mig.version}_${mig.name}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`❌ Failed to apply ${mig.version}_${mig.name}:`, err);
        throw err;
      }
    }
  } finally {
    client.release();
  }
}

async function runDown(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    const applied = await getAppliedMigrations(client);
    const migrations = getMigrationFiles();
    const appliedList = migrations.filter((m) => applied.has(m.version));

    if (appliedList.length === 0) {
      console.log('ℹ️ No applied migrations to revert.');
      return;
    }

    const last = appliedList[appliedList.length - 1];
    if (!fs.existsSync(last.downPath)) {
      throw new Error(`Down migration file missing for version ${last.version}: ${last.downPath}`);
    }

    console.log(`Reverting ${last.version}_${last.name}...`);
    const sql = fs.readFileSync(last.downPath, 'utf8');

    await client.query('BEGIN');
    await client.query("SELECT set_config('app.is_system_admin', 'true', true)");
    try {
      await client.query(sql);
      await client.query('DELETE FROM schema_migrations WHERE version = $1', [last.version]);
      await client.query('COMMIT');
      console.log(`✅ Reverted ${last.version}_${last.name}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`❌ Failed to revert ${last.version}_${last.name}:`, err);
      throw err;
    }
  } finally {
    client.release();
  }
}

async function runStatus(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    const applied = await getAppliedMigrations(client);
    const migrations = getMigrationFiles();

    console.log('Migration Status:');
    console.log('----------------------------------------------------');
    for (const m of migrations) {
      const isApplied = applied.has(m.version);
      const mark = isApplied ? '✅ APPLIED' : '⏳ PENDING';
      console.log(`  [${mark}] ${m.version} - ${m.name}`);
    }
    console.log('----------------------------------------------------');
  } finally {
    client.release();
  }
}

async function main(): Promise<void> {
  const command = process.argv[2] || 'up';
  const dbUrl = getDatabaseUrl();
  const pool = new Pool({ connectionString: dbUrl });

  try {
    if (command === 'up') {
      await runUp(pool);
    } else if (command === 'down') {
      await runDown(pool);
    } else if (command === 'status') {
      await runStatus(pool);
    } else {
      console.error(`Unknown command: ${command}. Use 'up', 'down', or 'status'.`);
      process.exit(1);
    }
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
