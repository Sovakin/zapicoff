'use strict';

const fs = require('fs');
const path = require('path');

const { getDb } = require('./connection');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

const ensureMigrationsTable = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
};

const listAppliedVersions = (db) => {
  const rows = db.prepare('SELECT version FROM schema_migrations').all();
  return new Set(rows.map((row) => row.version));
};

const listPendingMigrations = (applied) => {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }
  const entries = fs.readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  return entries
    .map((name) => ({ version: name.replace(/\.sql$/, ''), file: path.join(MIGRATIONS_DIR, name) }))
    .filter(({ version }) => !applied.has(version));
};

const runMigrations = ({ logger = console } = {}) => {
  const db = getDb();
  ensureMigrationsTable(db);
  const applied = listAppliedVersions(db);
  const pending = listPendingMigrations(applied);

  if (pending.length === 0) {
    logger.log && logger.log('[zapicoff-site] migrations: nothing to apply');
    return;
  }

  for (const migration of pending) {
    const sql = fs.readFileSync(migration.file, 'utf8');
    logger.log && logger.log(`[zapicoff-site] applying migration ${migration.version}`);
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)')
        .run(migration.version, new Date().toISOString());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  logger.log && logger.log(`[zapicoff-site] migrations: applied ${pending.length}`);
};

if (require.main === module) {
  try {
    runMigrations();
  } catch (error) {
    console.error('[zapicoff-site] migration failed', error);
    process.exit(1);
  }
}

module.exports = { runMigrations };
