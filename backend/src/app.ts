import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import Database from 'better-sqlite3';

// Cap simulated file downloads to avoid memory exhaustion on the capture route
// (buffered mode allocates the whole payload in memory).
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

// Normalize a client-supplied file_size: undefined/null -> 0; anything else must be
// a finite number in [0, MAX_FILE_SIZE] or it is rejected (returns null).
function toFileSize(v: unknown): number | null {
  if (v === undefined || v === null) return 0;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > MAX_FILE_SIZE) return null;
  return n;
}

// Safely serialize a client-supplied JSON value (mock_body / mock_headers).
// ok=false for values JSON.stringify can't handle (e.g., BigInt, circular refs),
// which we reject with 400 instead of storing something the capture route can't parse.
function toJsonString(v: unknown): { ok: boolean; value: string | null } {
  if (v === undefined || v === null) return { ok: true, value: null };
  try {
    return { ok: true, value: JSON.stringify(v) };
  } catch {
    return { ok: false, value: null };
  }
}

export function createApp(db: Database.Database) {
  const app = express();

  app.use(cors({ origin: ['http://localhost:4000', 'http://localhost:5173', 'http://localhost:3000'] }));
  app.use(express.json());
  app.use(express.text());       // FIX-03: capture text/plain bodies
  app.use(express.urlencoded({ extended: false })); // FIX-03: capture form-urlencoded bodies

  /**
   * STEP 1: The Capture Route (The "mimicbin" Core)
   */
  app.all('/bin/:id/request', (req, res) => {
    const { id } = req.params;

    const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as any;
    if (!bin) {
      return res.status(404).json({ error: 'Bin not found' });
    }

    const requestData: Record<string, any> = {
      bin_id: id,
      method: req.method,
      url: req.originalUrl,
      headers: JSON.stringify(req.headers),
      body: req.body || null,
      query_params: JSON.stringify(req.query),
      timestamp: new Date().toISOString(),
    };

    if (typeof requestData.body === 'object' && requestData.body !== null) {
      requestData.body = JSON.stringify(requestData.body);
    }

    db.prepare(`
      INSERT INTO requests (bin_id, method, url, headers, body, query_params) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      requestData.bin_id,
      requestData.method,
      requestData.url,
      requestData.headers,
      requestData.body,
      requestData.query_params
    );

    const { mock_status, mock_body, mock_headers, is_file_download, is_streaming, file_size } = bin;

    if (is_file_download) {
      res.setHeader('Content-Disposition', 'attachment; filename="mock-file.bin"');
      res.setHeader('Content-Type', 'application/octet-stream');

      if (is_streaming) {
        // True chunked transfer: no Content-Length set, so Node uses
        // Transfer-Encoding: chunked as we stream the payload.
        res.status(mock_status || 200);
        res.flushHeaders();
        const chunkSize = 64 * 1024; // 64KB chunks
        const buffer = Buffer.alloc(chunkSize, '0');
        let bytesSent = 0;

        while (bytesSent < (file_size || 0)) {
          const remaining = (file_size || 0) - bytesSent;
          const toSend = Math.min(chunkSize, remaining);
          res.write(buffer.slice(0, toSend));
          bytesSent += toSend;
        }
        return res.end();
      } else {
        res.setHeader('Content-Length', file_size || 0);
        const buffer = Buffer.alloc(file_size || 0, '0');
        return res.status(mock_status || 200).send(buffer);
      }
    }

    if (mock_status !== undefined && mock_status !== null) {
      if (mock_headers) {
        try {
          const headers = JSON.parse(mock_headers);
          Object.entries(headers).forEach(([key, value]) => {
            if (typeof value === 'string') res.setHeader(key, value);
          });
        } catch {
          // FIX-05: malformed stored headers — skip rather than 500
        }
      }

      let bodyPayload: any = { message: 'Success' };
      if (mock_body) {
        try {
          bodyPayload = JSON.parse(mock_body);
        } catch {
          // FIX-05: malformed stored body — fall back to the raw string
          bodyPayload = mock_body;
        }
      }
      return res.status(mock_status).send(bodyPayload);
    }

    return res.status(200).json({ message: 'Success' });
  });

  /**
   * STEP 2: The Management APIs (The Controller)
   */
  app.get('/api/bins', (req, res) => {
    // FIX-02: clamp page >= 1 and limit to 1..100 so huge/negative values
    // can't dump the whole table or produce odd SQL.
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
    const search = req.query.search as string;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM bins';
    let countQuery = 'SELECT COUNT(*) as count FROM bins';
    const params: any[] = [];

    if (search) {
      query += ' WHERE description LIKE ?';
      countQuery += ' WHERE description LIKE ?';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    const bins = db.prepare(query).all(...params, limit, offset) as any[];
    const totalCount = db.prepare(countQuery).get(...params) as { count: number };

    res.json({
      data: bins,
      total: totalCount.count,
      page,
      limit,
    });
  });

  app.post('/api/bins', (req, res) => {
    const { description, mock_status, mock_body, mock_headers, is_file_download, is_streaming, file_size } = req.body;
    const id = uuidv4();

    const normalizedFileSize = toFileSize(file_size);
    if (normalizedFileSize === null) {
      return res.status(400).json({ error: `file_size must be between 0 and ${MAX_FILE_SIZE} bytes` });
    }

    const bodyStr = toJsonString(mock_body);
    if (!bodyStr.ok) return res.status(400).json({ error: 'mock_body is not valid JSON' });
    const headersStr = toJsonString(mock_headers);
    if (!headersStr.ok) return res.status(400).json({ error: 'mock_headers is not valid JSON' });

    db.prepare(`
      INSERT INTO bins (id, description, mock_status, mock_body, mock_headers, is_file_download, is_streaming, file_size) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      description || null,
      mock_status || 200,
      bodyStr.value,
      headersStr.value,
      is_file_download ? 1 : 0,
      is_streaming ? 1 : 0,
      normalizedFileSize,
    );

    res.status(201).json({ id });
  });

  app.delete('/api/bins/:id', (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM bins WHERE id = ?').run(id);
    res.status(204).send();
  });

  app.put('/api/bins/:id/config', (req, res) => {
    const { id } = req.params;
    const { description, mock_status, mock_body, mock_headers, is_file_download, is_streaming, file_size } = req.body;

    if (!db.prepare('SELECT id FROM bins WHERE id = ?').get(id)) {
      return res.status(404).json({ error: 'Bin not found' });
    }

    const normalizedFileSize = toFileSize(file_size);
    if (normalizedFileSize === null) {
      return res.status(400).json({ error: `file_size must be between 0 and ${MAX_FILE_SIZE} bytes` });
    }

    const bodyStr = toJsonString(mock_body);
    if (!bodyStr.ok) return res.status(400).json({ error: 'mock_body is not valid JSON' });
    const headersStr = toJsonString(mock_headers);
    if (!headersStr.ok) return res.status(400).json({ error: 'mock_headers is not valid JSON' });

    db.prepare(`
      UPDATE bins 
      SET description = ?, mock_status = ?, mock_body = ?, mock_headers = ?, is_file_download = ?, is_streaming = ?, file_size = ?
      WHERE id = ?
    `).run(
      description,
      mock_status || 200, // FIX-01: guard against null/NaN so a cleared status never resets the mock
      bodyStr.value,
      headersStr.value,
      is_file_download ? 1 : 0,
      is_streaming ? 1 : 0,
      normalizedFileSize,
      id,
    );

    res.json({ message: 'Configuration updated' });
  });

  app.get('/api/bins/:id', (req, res) => {
    const { id } = req.params;
    const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get(id);
    if (!bin) {
      return res.status(404).json({ error: 'Bin not found' });
    }
    res.json(bin);
  });

  app.get('/api/bins/:id/requests', (req, res) => {
    const { id } = req.params;
    const requests = db.prepare('SELECT * FROM requests WHERE bin_id = ? ORDER BY timestamp DESC').all(id) as any[];
    res.json(requests);
  });

  app.delete('/api/bins/:id/requests', (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM requests WHERE bin_id = ?').run(id);
    res.status(204).send();
  });

  return app;
}
