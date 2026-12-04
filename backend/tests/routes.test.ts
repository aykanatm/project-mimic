import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { createTestDb } from './setup';

describe('API Routes — Bins CRUD', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }

  describe('POST /api/bins', () => {
    it('creates a bin with default values when body is empty', async () => {
      const { app } = setup();
      const res = await request(app).post('/api/bins').send({});

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(typeof res.body.id).toBe('string');
    });

    it('creates a bin with description and mock config', async () => {
      const { app } = setup();
      const res = await request(app)
        .post('/api/bins')
        .send({
          description: 'Test bin',
          mock_status: 404,
          mock_body: { error: 'Not found' },
          mock_headers: { 'Content-Type': 'application/json' },
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('creates a bin with file download enabled', async () => {
      const { app } = setup();
      const res = await request(app)
        .post('/api/bins')
        .send({
          description: 'File bin',
          is_file_download: true,
          file_size: 1024,
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('creates a bin with streaming enabled', async () => {
      const { app } = setup();
      const res = await request(app)
        .post('/api/bins')
        .send({
          description: 'Stream bin',
          is_file_download: true,
          is_streaming: true,
          file_size: 65536,
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('defaults mock_status to 200 when not provided (design doc §5.2)', async () => {
      const { db, app } = setup();
      await request(app).post('/api/bins').send({});
      const bin = db.prepare('SELECT * FROM bins').get() as any;
      expect(bin.mock_status).toBe(200);
    });
  });

  describe('GET /api/bins', () => {
    it('returns empty list when no bins exist', async () => {
      const { app } = setup();
      const res = await request(app).get('/api/bins');

      expect(res.status).toBe(200);
      expect(res.body.data).toBeInstanceOf(Array);
      expect(res.body.data).toHaveLength(0);
      expect(res.body.total).toBe(0);
      expect(res.body.page).toBe(1);
      expect(res.body.limit).toBe(10);
    });

    it('returns bins with pagination', async () => {
      const { db, app } = setup();
      // Insert 3 bins
      const insert = db.prepare('INSERT INTO bins (id, description) VALUES (?, ?)');
      insert.run('bin-1', 'First');
      insert.run('bin-2', 'Second');
      insert.run('bin-3', 'Third');

      const res = await request(app).get('/api/bins?page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(3);
      expect(res.body.total).toBe(3);
    });

    it('supports search by description', async () => {
      const { db, app } = setup();
      const insert = db.prepare('INSERT INTO bins (id, description) VALUES (?, ?)');
      insert.run('bin-1', 'User Profile API');
      insert.run('bin-2', 'Payment Gateway');
      insert.run('bin-3', 'User Settings');

      const res = await request(app).get('/api/bins?search=User');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.total).toBe(2);
    });

    it('returns empty result for non-matching search', async () => {
      const { db, app } = setup();
      const insert = db.prepare('INSERT INTO bins (id, description) VALUES (?, ?)');
      insert.run('bin-1', 'Something');

      const res = await request(app).get('/api/bins?search=NoMatch');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
      expect(res.body.total).toBe(0);
    });

    it('paginates correctly', async () => {
      const { db, app } = setup();
      const insert = db.prepare('INSERT INTO bins (id, description) VALUES (?, ?)');
      for (let i = 0; i < 15; i++) {
        insert.run(`bin-${i}`, `Bin ${i}`);
      }

      const page1 = await request(app).get('/api/bins?page=1&limit=10');
      expect(page1.status).toBe(200);
      expect(page1.body.data).toHaveLength(10);
      expect(page1.body.total).toBe(15);
      expect(page1.body.page).toBe(1);

      const page2 = await request(app).get('/api/bins?page=2&limit=10');
      expect(page2.status).toBe(200);
      expect(page2.body.data).toHaveLength(5);
      expect(page2.body.page).toBe(2);
    });

    it('clamps page to a minimum of 1 (FIX-02)', async () => {
      const { app } = setup();
      const res = await request(app).get('/api/bins?page=0');
      expect(res.status).toBe(200);
      expect(res.body.page).toBe(1);
    });

    it('clamps limit to a maximum of 100 (FIX-02)', async () => {
      const { db, app } = setup();
      const insert = db.prepare('INSERT INTO bins (id, description) VALUES (?, ?)');
      for (let i = 0; i < 150; i++) insert.run(`bin-${i}`, `Bin ${i}`);
      const res = await request(app).get('/api/bins?limit=1000');
      expect(res.status).toBe(200);
      expect(res.body.limit).toBe(100);
      expect(res.body.data).toHaveLength(100);
    });

    it('orders bins by created_at DESC (design doc §5.2)', async () => {
      const { db, app } = setup();
      const insert = db.prepare('INSERT INTO bins (id, description, created_at) VALUES (?, ?, ?)');
      insert.run('bin-old', 'Old', '2020-01-01 00:00:00');
      insert.run('bin-mid', 'Mid', '2021-01-01 00:00:00');
      insert.run('bin-new', 'New', '2022-01-01 00:00:00');
      const res = await request(app).get('/api/bins');
      expect(res.status).toBe(200);
      expect(res.body.data.map((b: any) => b.id)).toEqual(['bin-new', 'bin-mid', 'bin-old']);
    });
  });

  describe('GET /api/bins/:id', () => {
    it('returns a bin by id', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id, description, mock_status) VALUES (?, ?, ?)')
        .run('bin-1', 'Test', 200);

      const res = await request(app).get('/api/bins/bin-1');
      expect(res.status).toBe(200);
      expect(res.body.id).toBe('bin-1');
      expect(res.body.description).toBe('Test');
    });

    it('returns 404 for non-existent bin', async () => {
      const { app } = setup();
      const res = await request(app).get('/api/bins/nonexistent');
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Bin not found');
    });
  });

  describe('PUT /api/bins/:id/config', () => {
    it('updates bin configuration', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id, description, mock_status) VALUES (?, ?, ?)')
        .run('bin-1', 'Original', 200);

      const res = await request(app)
        .put('/api/bins/bin-1/config')
        .send({
          description: 'Updated',
          mock_status: 201,
          mock_body: { message: 'created' },
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Configuration updated');

      // Verify the update persisted
      const updated = db.prepare('SELECT * FROM bins WHERE id = ?').get('bin-1') as any;
      expect(updated.description).toBe('Updated');
      expect(updated.mock_status).toBe(201);
    });

    it('returns 404 when updating non-existent bin', async () => {
      const { app } = setup();
      const res = await request(app)
        .put('/api/bins/nonexistent/config')
        .send({ description: 'Nope' });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Bin not found');
    });

    it('handles file download config update', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');

      const res = await request(app)
        .put('/api/bins/bin-1/config')
        .send({
          is_file_download: true,
          file_size: 2048,
          is_streaming: true,
        });

      expect(res.status).toBe(200);
    });

    it('falls back to mock_status 200 when mock_status is null (FIX-01)', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id, mock_status) VALUES (?, ?)').run('bin-1', 418);

      const res = await request(app)
        .put('/api/bins/bin-1/config')
        .send({ mock_status: null, mock_body: { error: 'teapot' } });

      expect(res.status).toBe(200);
      const updated = db.prepare('SELECT * FROM bins WHERE id = ?').get('bin-1') as any;
      expect(updated.mock_status).toBe(200);
    });
  });

  describe('DELETE /api/bins/:id', () => {
    it('deletes a bin', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');

      const res = await request(app).delete('/api/bins/bin-1');
      expect(res.status).toBe(204);

      // Verify it's gone
      const gone = db.prepare('SELECT id FROM bins WHERE id = ?').get('bin-1');
      expect(gone).toBeUndefined();
    });

    it('returns 204 even for non-existent bin (idempotent)', async () => {
      const { app } = setup();
      const res = await request(app).delete('/api/bins/nonexistent');
      expect(res.status).toBe(204);
    });

    it('cascades to delete captured requests (design doc §5.2)', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
      await request(app)
        .post('/bin/bin-1/request')
        .set('Content-Type', 'application/json')
        .send({ a: 1 });
      const before = db.prepare('SELECT COUNT(*) as c FROM requests WHERE bin_id = ?').get('bin-1') as any;
      expect(before.c).toBe(1);

      await request(app).delete('/api/bins/bin-1');
      const after = db.prepare('SELECT COUNT(*) as c FROM requests WHERE bin_id = ?').get('bin-1') as any;
      expect(after.c).toBe(0);
    });
  });
});

describe('Request Capture Route — /bin/:id/request', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
    return { db, app };
  }

  it('captures a GET request', async () => {
    const { app } = setup();
    const res = await request(app).get('/bin/bin-1/request?foo=bar');

    expect(res.status).toBe(200);
  });

  it('captures a POST request with JSON body', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/bin/bin-1/request')
      .set('Content-Type', 'application/json')
      .send({ key: 'value' });

    expect(res.status).toBe(200);
  });

  it('captures a PUT request', async () => {
    const { app } = setup();
    const res = await request(app).put('/bin/bin-1/request');
    expect(res.status).toBe(200);
  });

  it('captures a DELETE request', async () => {
    const { app } = setup();
    const res = await request(app).delete('/bin/bin-1/request');
    expect(res.status).toBe(200);
  });

  it('captures a PATCH request', async () => {
    const { app } = setup();
    const res = await request(app).patch('/bin/bin-1/request');
    expect(res.status).toBe(200);
  });

  it('returns 404 for non-existent bin', async () => {
    const { app } = setup();
    const res = await request(app).get('/bin/nonexistent/request');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Bin not found');
  });

  it('returns mock response when bin has mock_status set', async () => {
    const { db, app } = setup();
    // Update bin with mock config
    db.prepare('UPDATE bins SET mock_status = 418, mock_body = ? WHERE id = ?')
      .run(JSON.stringify({ error: 'I am a teapot' }), 'bin-1');

    const res = await request(app)
      .get('/bin/bin-1/request')
      .set('Accept', 'application/json');

    expect(res.status).toBe(418);
    expect(res.body.error).toBe('I am a teapot');
  });

  it('returns mock headers when bin has mock_headers set', async () => {
    const { db, app } = setup();
    db.prepare('UPDATE bins SET mock_status = 200, mock_headers = ? WHERE id = ?')
      .run(JSON.stringify({ 'X-Custom': 'test-value' }), 'bin-1');

    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
    expect(res.headers['x-custom']).toBe('test-value');
  });

  it('returns default success message when no mock config', async () => {
    const { app } = setup();
    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Success');
  });

  it('stores the captured request in the database', async () => {
    const { db, app } = setup();
    await request(app)
      .post('/bin/bin-1/request?page=1')
      .set('Content-Type', 'application/json')
      .send({ data: 'test' });

    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    expect(captured).toHaveLength(1);
    expect(captured[0].method).toBe('POST');
    expect(captured[0].body).toBe(JSON.stringify({ data: 'test' }));
  });

  it('captures a text/plain body (FIX-03)', async () => {
    const { db, app } = setup();
    await request(app)
      .post('/bin/bin-1/request')
      .set('Content-Type', 'text/plain')
      .send('hello world');
    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    expect(captured).toHaveLength(1);
    expect(captured[0].body).toBe('hello world');
  });

  it('captures a form-urlencoded body (FIX-03)', async () => {
    const { db, app } = setup();
    await request(app)
      .post('/bin/bin-1/request')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('foo=bar&baz=qux');
    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    expect(captured).toHaveLength(1);
    expect(JSON.parse(captured[0].body)).toEqual({ foo: 'bar', baz: 'qux' });
  });

  it('stores query parameters as JSON (design doc §5.3)', async () => {
    const { db, app } = setup();
    await request(app).get('/bin/bin-1/request?page=1&q=hello');
    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    expect(captured).toHaveLength(1);
    expect(JSON.parse(captured[0].query_params)).toEqual({ page: '1', q: 'hello' });
  });

  it('stores request headers as JSON (design doc §5.3)', async () => {
    const { db, app } = setup();
    await request(app)
      .post('/bin/bin-1/request')
      .set('Content-Type', 'application/json')
      .send({ a: 1 });
    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    const headers = JSON.parse(captured[0].headers);
    expect(headers['content-type']).toContain('application/json');
  });

  it('stores an empty body as an empty JSON object (design doc §5.3)', async () => {
    const { db, app } = setup();
    await request(app).post('/bin/bin-1/request').set('Content-Type', 'application/json');
    const captured = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1') as any[];
    expect(captured).toHaveLength(1);
    expect(captured[0].body).toBe('{}');
  });
});

describe('File Download Route', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }

  it('serves a file download with correct headers', async () => {
    const { app } = setup();
    // Create a bin with file download
    const createRes = await request(app)
      .post('/api/bins')
      .send({
        description: 'File bin',
        is_file_download: true,
        file_size: 100,
      });
    const binId = createRes.body.id;

    const res = await request(app).get(`/bin/${binId}/request`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="mock-file.bin"');
    expect(res.headers['content-type']).toBe('application/octet-stream');
    // Buffered delivery sets Content-Length (design doc §5.3)
    expect(res.headers['content-length']).toBe('100');
    expect(Buffer.byteLength(res.body)).toBe(100);
  });

  it('serves a streamed file download', async () => {
    const { app } = setup();
    const createRes = await request(app)
      .post('/api/bins')
      .send({
        description: 'Stream bin',
        is_file_download: true,
        is_streaming: true,
        file_size: 65536,
      });
    const binId = createRes.body.id;

    const res = await request(app).get(`/bin/${binId}/request`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="mock-file.bin"');
    expect(res.headers['transfer-encoding']).toBe('chunked');
    // Streaming omits Content-Length (design doc §5.3: no Content-Length, true chunked)
    expect(res.headers['content-length']).toBeUndefined();
    expect(Buffer.byteLength(res.body)).toBe(65536);
  });

  it('serves 0-byte file when file_size is 0', async () => {
    const { app } = setup();
    const createRes = await request(app)
      .post('/api/bins')
      .send({
        description: 'Empty file',
        is_file_download: true,
        file_size: 0,
      });
    const binId = createRes.body.id;

    const res = await request(app).get(`/bin/${binId}/request`);
    expect(res.status).toBe(200);
    expect(res.headers['content-length']).toBe('0');
    expect(Buffer.byteLength(res.body)).toBe(0);
  });
});

describe('Mock Response Behavior (FIX-05)', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
    return { db, app };
  }

  it('applies only string-valued mock headers; non-string values are skipped', async () => {
    const { db, app } = setup();
    db.prepare('UPDATE bins SET mock_status = 200, mock_headers = ? WHERE id = ?')
      .run(JSON.stringify({ 'X-Str': 'val', 'X-Num': 123 }), 'bin-1');
    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
    expect(res.headers['x-str']).toBe('val');
    expect(res.headers['x-num']).toBeUndefined();
  });

  it('falls back to the raw string when mock_body is malformed', async () => {
    const { db, app } = setup();
    db.prepare('UPDATE bins SET mock_status = 200, mock_body = ? WHERE id = ?')
      .run('not-json', 'bin-1');
    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
    expect(res.text).toBe('not-json');
  });
});

describe('Request Management Routes', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
    // Insert some captured requests
    const insertReq = db.prepare('INSERT INTO requests (bin_id, method, url) VALUES (?, ?, ?)');
    insertReq.run('bin-1', 'GET', '/test');
    insertReq.run('bin-1', 'POST', '/test');
    insertReq.run('bin-1', 'PUT', '/test');
    return { db, app };
  }

  describe('GET /api/bins/:id/requests', () => {
    it('returns requests for a bin', async () => {
      const { app } = setup();
      const res = await request(app).get('/api/bins/bin-1/requests');
      expect(res.status).toBe(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body).toHaveLength(3);
    });

    it('returns empty array for bin with no requests', async () => {
      const { db, app } = setup();
      // Bin with no requests
      db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-empty');

      const res = await request(app).get('/api/bins/bin-empty/requests');
      expect(res.status).toBe(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body).toHaveLength(0);
    });

    it('orders requests by timestamp DESC (design doc §5.2)', async () => {
      const { db, app } = setup();
      db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-2');
      const insert = db.prepare('INSERT INTO requests (bin_id, method, url, timestamp) VALUES (?, ?, ?, ?)');
      insert.run('bin-2', 'GET', '/old', '2020-01-01 00:00:00');
      insert.run('bin-2', 'POST', '/mid', '2021-01-01 00:00:00');
      insert.run('bin-2', 'PUT', '/new', '2022-01-01 00:00:00');
      const res = await request(app).get('/api/bins/bin-2/requests');
      expect(res.status).toBe(200);
      expect(res.body.map((r: any) => r.url)).toEqual(['/new', '/mid', '/old']);
    });
  });

  describe('DELETE /api/bins/:id/requests', () => {
    it('deletes all requests for a bin', async () => {
      const { db, app } = setup();
      const res = await request(app).delete('/api/bins/bin-1/requests');
      expect(res.status).toBe(204);

      const remaining = db.prepare('SELECT * FROM requests WHERE bin_id = ?').all('bin-1');
      expect(remaining).toHaveLength(0);
    });
  });
});

describe('Edge Cases', () => {
  it('rejects malformed JSON body with 400 (express.json middleware)', async () => {
    const { app } = setup();
    const createRes = await request(app)
      .post('/api/bins')
      .send({});

    const binId = createRes.body.id;

    // Send invalid JSON — express.json() middleware rejects before route
    const res = await request(app)
      .post(`/bin/${binId}/request`)
      .set('Content-Type', 'application/json')
      .send('not-json');

    expect(res.status).toBe(400);
  });

  it('handles missing body in POST request', async () => {
    const { app } = setup();
    const createRes = await request(app)
      .post('/api/bins')
      .send({});
    const binId = createRes.body.id;

    const res = await request(app)
      .post(`/bin/${binId}/request`)
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(200);
  });

  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }
});

describe('File Size Validation (FIX-04)', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }

  it('rejects file_size over the maximum on create', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/api/bins')
      .send({ is_file_download: true, file_size: 50 * 1024 * 1024 + 1 });

    expect(res.status).toBe(400);
  });

  it('rejects negative file_size on create', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/api/bins')
      .send({ is_file_download: true, file_size: -1 });

    expect(res.status).toBe(400);
  });

  it('rejects invalid file_size on update', async () => {
    const { db, app } = setup();
    db.prepare('INSERT INTO bins (id) VALUES (?)').run('bin-1');
    const res = await request(app)
      .put('/api/bins/bin-1/config')
      .send({ is_file_download: true, file_size: 50 * 1024 * 1024 + 1 });

    expect(res.status).toBe(400);
  });

  it('accepts file_size at the maximum on create', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/api/bins')
      .send({ is_file_download: true, file_size: 50 * 1024 * 1024 });

    expect(res.status).toBe(201);
  });
});

describe('Malformed Mock Config (FIX-05)', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }

  it('does not 500 when mock_body is corrupted in the DB', async () => {
    const { db, app } = setup();
    db.prepare('INSERT INTO bins (id, mock_status, mock_body) VALUES (?, ?, ?)')
      .run('bin-1', 200, 'not-json');
    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
  });

  it('does not 500 when mock_headers is corrupted in the DB', async () => {
    const { db, app } = setup();
    db.prepare('INSERT INTO bins (id, mock_status, mock_headers) VALUES (?, ?, ?)')
      .run('bin-1', 200, 'not-json');
    const res = await request(app).get('/bin/bin-1/request');
    expect(res.status).toBe(200);
  });
});

describe('CORS', () => {
  function setup() {
    const db = createTestDb();
    const app = createApp(db);
    return { db, app };
  }

  it('allows localhost origins and reflects the origin (design doc §5.1)', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/bins').set('Origin', 'http://localhost:4000');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:4000');
  });

  it('does not send Access-Control-Allow-Origin for non-localhost origins', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/bins').set('Origin', 'http://evil.example.com');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
