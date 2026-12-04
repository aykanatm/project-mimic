import { test, expect } from '@playwright/test';
import { createBin, sendCaptureRequest, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.5 File Download — End-to-End
// ──────────────────────────────────────────────────
test.describe('File Download — End-to-End', () => {
  // ──────────────────────────────────────────────
  // PZ-25 — Create file-download bin, verify via curl
  // ──────────────────────────────────────────────
  test('PZ-25: Create file-download bin, verify via curl', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, {
      description: 'File Download Bin',
      is_file_download: true,
      file_size: 100,
    });

    // Send capture request and verify response headers
    const res = await sendCaptureRequest(baseURL, binId, 'GET');
    expect(res.status).toBe(200);

    const contentType = res.headers.get('Content-Type');
    expect(contentType).toBe('application/octet-stream');

    const contentDisposition = res.headers.get('Content-Disposition');
    expect(contentDisposition).toContain('attachment');

    const contentLength = res.headers.get('Content-Length');
    expect(contentLength).toBe('100');

    // Verify the file content (100 bytes of '0')
    const body = await res.arrayBuffer();
    expect(body.byteLength).toBe(100);
  });

  // ──────────────────────────────────────────────
  // PZ-26 — Streamed file download returns correct size
  // ──────────────────────────────────────────────
  test('PZ-26: Streamed file download returns correct size', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, {
      description: 'Streamed Download Bin',
      is_file_download: true,
      is_streaming: true,
      file_size: 65536,
    });

    // Send capture request
    const res = await sendCaptureRequest(baseURL, binId, 'GET');
    expect(res.status).toBe(200);

    const contentType = res.headers.get('Content-Type');
    expect(contentType).toBe('application/octet-stream');

    const contentLength = res.headers.get('Content-Length');
    expect(contentLength).toBe('65536');

    // Verify the file content (65536 bytes)
    const body = await res.arrayBuffer();
    expect(body.byteLength).toBe(65536);
  });
});
