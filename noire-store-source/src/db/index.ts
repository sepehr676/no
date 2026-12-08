import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'fs';
import path from 'path';
import * as schema from './schema.ts';

const dbPath = path.resolve(process.env.DATABASE_PATH || './data/noire.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');

export const db = drizzle(sqlite, { schema });

/**
 * Executes a synchronous SQLite write transaction using BEGIN IMMEDIATE
 * to prevent concurrent inventory reservation race conditions.
 */
export function runImmediateTransaction<T>(fn: () => T): T {
  const tx = sqlite.transaction(fn);
  return tx.immediate();
}
