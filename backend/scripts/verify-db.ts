import { initDb } from '../src/db';
import db from '../src/db';

async function verify() {
  try {
    console.log('Initializing database...');
    initDb();

    // Test insertion into bins table
    const binId = 'test-bin-123';
    const insertBin = db.prepare('INSERT OR IGNORE INTO bins (id, mock_status) VALUES (?, ?)');
    insertBin.run(binId, 201);

    // Test insertion into requests table
    const insertRequest = db.prepare('INSERT INTO requests (bin_id, method, url) VALUES (?, ?, ?)');
    insertRequest.run(binId, 'POST', 'http://localhost:3000/bin/test-bin-123');

    // Verify data
    const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get(binId);
    const request = db.prepare('SELECT * FROM requests WHERE bin_id = ?').get(binId);

    console.log('Bin record:', bin);
    console.log('Request record:', request);

    if (bin && request) {
      console.log('✅ Database connection and schema verified successfully!');
    } else {
      throw new Error('Failed to retrieve inserted records.');
    }
  } catch (error) {
    console.error('❌ Database verification failed:', error);
    process.exit(1);
  }
}

verify();