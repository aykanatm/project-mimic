import Database from 'better-sqlite3';
import { initDb } from '../src/db';

/**
 * Create a fresh in-memory SQLite database for each test suite.
 * The database is initialized with the full schema via initDb,
 * but uses `:memory:` instead of a file-based database.
 */
export function createTestDb(): Database.Database {
  const db = new Database(':memory:');
  // Patch initDb to use our in-memory db — we call initDb to set up schema,
  // but it normally operates on the module-level singleton. Instead, we
  // manually run the schema creation here.
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS bins (
      id TEXT PRIMARY KEY,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      description TEXT,
      mock_status INTEGER DEFAULT 200,
      mock_body TEXT,
      mock_headers TEXT,
      is_file_download INTEGER DEFAULT 0,
      is_streaming INTEGER DEFAULT 0,
      file_size INTEGER DEFAULT 0
    )
  `);

  // Migration columns (safe to run on fresh db — column already exists errors are caught)
  const migrations = [
    'ALTER TABLE bins ADD COLUMN description TEXT',
    'ALTER TABLE bins ADD COLUMN is_file_download INTEGER DEFAULT 0',
    'ALTER TABLE bins ADD COLUMN file_size INTEGER DEFAULT 0',
    'ALTER TABLE bins ADD COLUMN is_streaming INTEGER DEFAULT 0',
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // column already exists — expected on fresh db
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bin_id TEXT NOT NULL,
      method TEXT NOT NULL,
      url TEXT NOT NULL,
      headers TEXT,
      body TEXT,
      query_params TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (bin_id) REFERENCES bins(id) ON DELETE CASCADE
    )
  `);

  return db;
}
