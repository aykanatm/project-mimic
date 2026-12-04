import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from './setup';

describe('Database schema', () => {
  it('creates bins table with all columns', () => {
    const db = createTestDb();
    const columns = db.prepare('PRAGMA table_info(bins)').all() as any[];

    const columnNames = columns.map((c: any) => c.name);
    expect(columnNames).toContain('id');
    expect(columnNames).toContain('created_at');
    expect(columnNames).toContain('description');
    expect(columnNames).toContain('mock_status');
    expect(columnNames).toContain('mock_body');
    expect(columnNames).toContain('mock_headers');
    expect(columnNames).toContain('is_file_download');
    expect(columnNames).toContain('is_streaming');
    expect(columnNames).toContain('file_size');
  });

  it('creates requests table with all columns', () => {
    const db = createTestDb();
    const columns = db.prepare('PRAGMA table_info(requests)').all() as any[];

    const columnNames = columns.map((c: any) => c.name);
    expect(columnNames).toContain('id');
    expect(columnNames).toContain('bin_id');
    expect(columnNames).toContain('method');
    expect(columnNames).toContain('url');
    expect(columnNames).toContain('headers');
    expect(columnNames).toContain('body');
    expect(columnNames).toContain('query_params');
    expect(columnNames).toContain('timestamp');
  });

  it('sets id as primary key on bins', () => {
    const db = createTestDb();
    const info = db.prepare('PRAGMA table_info(bins)').all() as any[];
    const pkCol = info.find((c: any) => c.pk === 1);
    expect(pkCol).toBeDefined();
    expect(pkCol!.name).toBe('id');
  });

  it('has auto-increment primary key on requests', () => {
    const db = createTestDb();
    const info = db.prepare('PRAGMA table_info(requests)').all() as any[];
    const pkCol = info.find((c: any) => c.pk === 1);
    expect(pkCol).toBeDefined();
    expect(pkCol!.name).toBe('id');
  });

  it('enforces foreign key cascade from requests to bins', () => {
    const db = createTestDb();
    const insertBin = db.prepare('INSERT INTO bins (id) VALUES (?)');
    insertBin.run('bin-1');

    // Insert a request referencing the bin
    const insertReq = db.prepare('INSERT INTO requests (bin_id, method, url) VALUES (?, ?, ?)');
    insertReq.run('bin-1', 'GET', '/test');

    // Delete the bin — cascade should delete the request
    db.prepare('DELETE FROM bins WHERE id = ?').run('bin-1');

    const remaining = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1');
    expect(remaining).toHaveLength(0);
  });

  it('inserts a bin and retrieves it', () => {
    const db = createTestDb();
    db.prepare('INSERT INTO bins (id, description, mock_status) VALUES (?, ?, ?)')
      .run('test-id', 'Test bin', 200);

    const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get('test-id') as any;
    expect(bin).not.toBeNull();
    expect(bin.id).toBe('test-id');
    expect(bin.description).toBe('Test bin');
    expect(bin.mock_status).toBe(200);
  });

  it('inserts a request and retrieves it', () => {
    const db = createTestDb();
    db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
    db.prepare('INSERT INTO requests (bin_id, method, url, headers, body, query_params) VALUES (?, ?, ?, ?, ?, ?)')
      .run('bin-1', 'POST', '/test', '{"x-key":"val"}', '{"hello":"world"}', '{"page":"1"}');

    const req = db.prepare('SELECT * FROM requests WHERE bin_id = ?').get('bin-1') as any;
    expect(req).not.toBeNull();
    expect(req.method).toBe('POST');
    expect(req.url).toBe('/test');
    expect(req.headers).toBe('{"x-key":"val"}');
    expect(req.body).toBe('{"hello":"world"}');
    expect(req.query_params).toBe('{"page":"1"}');
  });
});

describe('Database constraints', () => {
  it('rejects a request referencing a non-existent bin', () => {
    const db = createTestDb();
    expect(() => {
      db.prepare('INSERT INTO requests (bin_id, method, url) VALUES (?, ?, ?)')
        .run('no-such-bin', 'GET', '/');
    }).toThrow();
  });
});
