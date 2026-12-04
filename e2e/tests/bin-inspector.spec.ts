import { test, expect } from '@playwright/test';
import { createBin, sendCaptureRequest, waitForTable, getOrigin, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.2 BinInspector — Request Details
// ──────────────────────────────────────────────────
test.describe('BinInspector — Request Details', () => {
  // ──────────────────────────────────────────────
  // PZ-10 — Navigate to BinInspector by clicking a bin row
  // ──────────────────────────────────────────────
  test('PZ-10: Navigate to BinInspector by clicking a bin row', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Inspector Test' });

    await page.goto('/');
    await waitForTable(page);

    // Click the bin row (the tr itself has an onClick that navigates)
    await page.getByText('Inspector Test').click();

    // Should be on /bin/:id
    await expect(page).toHaveURL(/\/bin\/[a-f0-9-]+/);
    await expect(page.getByText('Inspector Test')).toBeVisible();
    await expect(page.getByText(`(${binId})`)).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-11 — BinInspector shows "No requests captured"
  // ──────────────────────────────────────────────
  test('PZ-11: BinInspector shows "No requests captured" when empty', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'Empty Bin' });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Empty Bin').click();

    // Wait for loading to finish
    await expect(page.getByText('Loading requests...')).not.toBeVisible({ timeout: 10_000 });

    // Left panel should show empty state
    await expect(page.getByText('No requests captured yet')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-12 — Captured request appears in list (polling)
  // ──────────────────────────────────────────────
  test('PZ-12: Captured request appears in the list (polling)', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Polling Bin' });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Polling Bin').click();

    // Wait for inspector to load
    await expect(page.getByText('No requests captured yet')).toBeVisible();

    // Send a capture request via API
    await sendCaptureRequest(baseURL, binId, 'GET');

    // The polling interval is 3s, so wait for it to appear
    await expect(page.getByText('GET').first()).toBeVisible({ timeout: 10_000 });
  });

  // ──────────────────────────────────────────────
  // PZ-13 — View request details by clicking a request
  // ──────────────────────────────────────────────
  test('PZ-13: View request details by clicking a request', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Detail Bin' });

    // Send a capture request with body and headers
    await sendCaptureRequest(baseURL, binId, 'POST', {
      body: { foo: 'bar', num: 42 },
      headers: { 'X-Test': 'value' },
    });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Detail Bin').click();

    // Wait for request to appear via polling
    await expect(page.getByText('POST').first()).toBeVisible({ timeout: 10_000 });

    // Click the request
    await page.getByText('POST').first().click();

    // Detail view should show method, URL, headers, query params, body
    await expect(page.getByText('Request Details')).toBeVisible();
    await expect(page.getByText('POST').first()).toBeVisible();
    await expect(page.getByText('Headers')).toBeVisible();
    await expect(page.getByText('X-Test')).toBeVisible();
    await expect(page.getByText('value').first()).toBeVisible();
    await expect(page.getByText('Body')).toBeVisible();
    await expect(page.getByText('"foo"')).toBeVisible();
    await expect(page.getByText('"bar"')).toBeVisible();
    await expect(page.getByText('"num"')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-14 — Clear all requests with confirmation
  // ──────────────────────────────────────────────
  test('PZ-14: Clear all requests with confirmation', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Clear Bin' });

    // Send a capture request
    await sendCaptureRequest(baseURL, binId, 'GET');

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Clear Bin').click();
    await expect(page.getByText('GET').first()).toBeVisible({ timeout: 10_000 });

    // Click the trash icon to open confirmation modal
    await page.getByTitle('Clear All Requests').click();
    await expect(page.getByText('Clear All Requests')).toBeVisible();
    await expect(page.getByText('This action cannot be undone')).toBeVisible();

    // Click Cancel — should dismiss without clearing
    await page.getByText('Cancel').click();
    await expect(page.getByText('Clear All Requests')).not.toBeVisible();
    // Request should still be there
    await expect(page.getByText('GET').first()).toBeVisible();

    // Now click trash again and confirm
    await page.getByTitle('Clear All Requests').click();
    await page.getByText('Clear All', { exact: true }).click();
    await expect(page.getByText('No requests captured yet')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-15 — Copy curl command from BinInspector
  // ──────────────────────────────────────────────
  test('PZ-15: Copy curl command from BinInspector', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Curl Inspector' });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Curl Inspector').click();
    await expect(page.getByText('No requests captured yet')).toBeVisible();

    // The curl command is displayed in the header bar
    const curlDisplay = page.locator('span.truncate');
    await expect(curlDisplay).toBeVisible();
    await expect(curlDisplay).toContainText(`bin/${binId}/request`);

    // Click the copy button
    await page.getByTitle('Copy Curl Command').click();

    // Green checkmark should appear (copied state)
    await expect(page.locator('.text-green-400')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-15b — Copy curl uses -L for file-download bins
  // ──────────────────────────────────────────────
  test('PZ-15b: Copy curl uses -L for file-download bins', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'File Curl Inspector', is_file_download: true, file_size: 100 });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('File Curl Inspector').click();
    await expect(page.getByText('No requests captured yet')).toBeVisible();

    // The curl command shown in the header bar uses -L for file downloads
    const curlDisplay = page.locator('span.truncate');
    await expect(curlDisplay).toContainText('curl -L');
    await expect(curlDisplay).toContainText('-o mock-file.bin');
  });

  // ──────────────────────────────────────────────
  // PZ-16 — Back to Dashboard navigation
  // ──────────────────────────────────────────────
  test('PZ-16: Back to Dashboard navigation', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'Back Nav' });

    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Back Nav').click();
    await expect(page).toHaveURL(/\/bin\/[a-f0-9-]+/);

    // Click Back to Dashboard
    await page.getByText('Back to Dashboard').click();
    await expect(page).toHaveURL('/');
  });
});
