import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Decides which database the e2e backend uses, once per run.
 *
 *   external  an API is already answering at apiURL (for example `docker compose up`); change nothing
 *   postgres  DATABASE_URL points at a PostgreSQL that accepts the login
 *   sqlite    nothing else is available: use a throwaway SQLite file (local runs only)
 *
 * Force a mode with E2E_DB=sqlite|postgres. CI never falls back, so a broken
 * PostgreSQL service fails the build instead of passing on SQLite.
 *
 * The config file is loaded again in every worker, so the result is cached in
 * process.env.E2E_DB_MODE and the work happens only in the first process.
 */
export type DbMode = 'external' | 'postgres' | 'sqlite';

const python = process.env.PYTHON ?? 'python';

function apiIsUp(apiURL: string): boolean {
  const script =
    "require('http').get(process.argv[1], r => process.exit(r.statusCode === 200 ? 0 : 1))" +
    ".on('error', () => process.exit(1)).setTimeout(2000, function () { process.exit(1); });";
  const result = spawnSync(process.execPath, ['-e', script, `${apiURL}/api/health`], { timeout: 5000, stdio: 'ignore' });
  return result.status === 0;
}

function postgresAccepts(databaseUrl: string | undefined): boolean {
  if (!databaseUrl || !databaseUrl.startsWith('postgres')) return false;
  const script = "import os, psycopg2; psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=3)";
  const result = spawnSync(python, ['-c', script], { timeout: 10_000, stdio: 'ignore', env: process.env });
  return result.status === 0;
}

export function prepareDatabase(apiURL: string): DbMode {
  const cached = process.env.E2E_DB_MODE as DbMode | undefined;
  if (cached) return cached;

  const forced = process.env.E2E_DB;
  let mode: DbMode;
  if (forced === 'sqlite') mode = 'sqlite';
  else if (forced === 'postgres' || process.env.CI) mode = 'postgres';
  else if (apiIsUp(apiURL)) mode = 'external';
  else mode = postgresAccepts(process.env.DATABASE_URL) ? 'postgres' : 'sqlite';

  if (mode === 'sqlite') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minikanban-e2e-'));
    process.env.DATABASE_URL = `sqlite:///${path.join(dir, 'e2e.db').replace(/\\/g, '/')}`;
    console.log('[e2e] PostgreSQL is not reachable: using a temporary SQLite database');
  }
  process.env.E2E_DB_MODE = mode;
  return mode;
}
