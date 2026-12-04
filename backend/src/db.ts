import Database from 'better-sqlite3';
import path from 'path';

// FIX-06: allow an explicit DB path via MIMIC_DB_PATH; otherwise default to
// <cwd>/data/mimic.db (matches the Docker WORKDIR). This prevents silently creating
// a fresh empty database when the process is started from a different cwd.
const dbPath = process.env.MIMIC_DB_PATH
  ? path.resolve(process.env.MIMIC_DB_PATH)
  : path.join(process.cwd(), 'data', 'mimic.db');

// Ensure data directory exists (though in a real app we might handle this differently)
// For now, better-sqlite3 will create the file if it doesn't exist, 
// but the directory must exist.
import fs from 'fs';
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

export const initDb = () => {
  // Enable foreign keys
  db.pragma('foreign_keys = ON');

  // Create bins table
  db.prepare(`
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
  `).run();

  // Migration: Add description column if it doesn't exist (for existing databases)
  try {
    db.prepare('ALTER TABLE bins ADD COLUMN description TEXT').run();
  } catch (e) {
    // Column already exists, ignore error
  }

  try {
    db.prepare('ALTER TABLE bins ADD COLUMN is_file_download INTEGER DEFAULT 0').run();
  } catch (e) {
    // Column already exists, ignore error
  }

  try {
    db.prepare('ALTER TABLE bins ADD COLUMN file_size INTEGER DEFAULT 0').run();
  } catch (e) {
    // Column already exists, ignore error
  }

  try {
    db.prepare('ALTER TABLE bins ADD COLUMN is_streaming INTEGER DEFAULT 0').run();
  } catch (e) {
    // Column already exists, ignore error
  }

  // Create requests table
  db.prepare(`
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
  `).run();

  // FIX-13: avoid noisy startup logs in production (Docker sets NODE_ENV=production)
  if (process.env.NODE_ENV !== 'production') {
    console.log('Database schema initialized successfully.');
  }
};

export default db;