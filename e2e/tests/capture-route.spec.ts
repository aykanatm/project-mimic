import { test, expect } from '@playwright/test';
import { createBin, sendCaptureRequest, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.6 Capture Route — HTTP Method Variations
// ──────────────────────────────────────────────────
test.describe('Capture Route — HTTP Method Variations', () => {
  // ──────────────────────────────────────────────
  // PZ-27 — Send GET request and verify capture
  // ──────────────────────────────────────────────
  test('PZ-27: Send GET request and verify capture', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'GET Capture' });

    // Send a GET capture request
    await sendCaptureRequest(baseURL, binId, 'GET');

    // Navigate to BinInspector
    await page.goto('/');
    await waitForTable(page);
    await page.getByText('GET Capture').click();

    // The request should appear with method GET
    await expect(page.getByText('GET').first()).toBeVisible({ timeout: 10_000 });
  });

  // ──────────────────────────────────────────────
  // PZ-28 — Send POST with JSON body and verify capture
  // ──────────────────────────────────────────────
  test('PZ-28: Send POST with JSON body and verify capture', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'POST Capture' });

    // Send a POST capture request with JSON body
    await sendCaptureRequest(baseURL, binId, 'POST', {
      body: { name: 'test-user', age: 30 },
    });

    // Navigate to BinInspector
    await page.goto('/');
    await waitForTable(page);
    await page.getByText('POST Capture').click();
    await expect(page.getByText('POST').first()).toBeVisible({ timeout: 10_000 });

    // Click to view details — scope to the left request panel so the click lands on
    // the request row, not the bin heading "POST Capture" (which also contains "POST").
    const requestList = page.locator('div.border-r');
    await requestList.getByText('POST').first().click();

    // The detail view should show the parsed JSON body
    await expect(page.getByText('Body')).toBeVisible();
    const bodyPre = page.locator('pre');
    await expect(bodyPre).toContainText('"name"');
    await expect(bodyPre).toContainText('"test-user"');
    await expect(bodyPre).toContainText('"age"');
    await expect(bodyPre).toContainText('30');
  });

  // ──────────────────────────────────────────────
  // PZ-29 — Send request with query params and verify capture
  // ──────────────────────────────────────────────
  test('PZ-29: Send request with query params and verify capture', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Query Capture' });

    // Send a GET capture request with query params
    // Note: The capture URL is /bin/:id/request, so we add query params there
    await fetch(`${baseURL}/bin/${binId}/request?foo=bar&baz=qux`, {
      method: 'GET',
    });

    // Navigate to BinInspector
    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Query Capture').click();
    await expect(page.getByText('GET').first()).toBeVisible({ timeout: 10_000 });

    // Click to view details — scope to the left request panel so the click lands on
    // the request row, not the "curl -X GET" header text (which also contains "GET").
    const requestList = page.locator('div.border-r');
    await requestList.getByText('GET').first().click();

    // The detail view should show query params
    await expect(page.getByText('Query Parameters')).toBeVisible();
    await expect(page.getByText('"foo"')).toBeVisible();
    await expect(page.getByText('"bar"')).toBeVisible();
    await expect(page.getByText('"baz"')).toBeVisible();
    await expect(page.getByText('"qux"')).toBeVisible();
  });
});
