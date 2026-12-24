import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// BEGIN IMMEDIATE takes the write lock up front, so writers are serialised.
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function openDb(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
  const dir = path.join(process.cwd(), 'migrations');
  for (const name of fs.readdirSync(dir).sort()) {
    transaction(db, () => {
      if (db.prepare('SELECT 1 FROM migrations WHERE name = ?').get(name)) return;
      db.exec(fs.readFileSync(path.join(dir, name), 'utf8'));
      db.prepare('INSERT INTO migrations VALUES (?)').run(name);
    });
  }
  return db;
}

// One connection per server process, kept across dev reloads.
const cache = globalThis as unknown as { db?: DatabaseSync };
export const getDb = () => (cache.db ??= openDb(process.env.DB_FILE || 'shop.db'));
