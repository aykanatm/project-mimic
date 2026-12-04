import { test, expect } from '@playwright/test';
import { createBin, acceptConfirm, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// PZ-01 — Dashboard loads and shows empty state
// ──────────────────────────────────────────────────
test.describe('Dashboard — Bins List', () => {
  test('PZ-01: Dashboard loads and shows empty state', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Mimic')).toBeVisible();
    await expect(page.getByText('No bins found')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-02 — Create a bin via "Create New Bin"
  // ──────────────────────────────────────────────
  test('PZ-02: Create a bin via the Create New Bin button', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Create New Bin').click();

    // Modal should be visible
    await expect(page.getByText('Create New Bin').first()).toBeVisible();

    // Fill the form
    await page.locator('input[placeholder*="User Profile"]').fill('User Profile API Mock');
    await page.locator('input[type="number"]').first().fill('200');
    await page.locator('textarea').first().fill('{"message": "Hello"}');
    await page.locator('textarea').nth(1).fill('{"X-Custom": "test"}');

    // Submit
    await page.getByText('Create Bin', { exact: true }).click();

    // Wait for modal to close and table to refresh
    await waitForTable(page);

    // The new bin should appear
    await expect(page.getByText('User Profile API Mock')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-03 — Create a bin with file download
  // ──────────────────────────────────────────────
  test('PZ-03: Create a bin with file download enabled', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Create New Bin').click();

    // Check File Download checkbox
    await page.locator('#is_file_download').click();
    await expect(page.getByText('File Size in Bytes')).toBeVisible();
    await expect(page.getByText('Enable Streaming')).toBeVisible();

    // Fill file size
    await page.locator('input[placeholder*="1024"]').fill('100');

    // Check streaming
    await page.locator('#create_is_streaming').click();

    // Fill description
    await page.locator('input[placeholder*="User Profile"]').fill('File Download Bin');

    // Submit
    await page.getByText('Create Bin', { exact: true }).click();
    await waitForTable(page);
    await expect(page.getByText('File Download Bin')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-04 — Delete a bin via trash icon
  // ──────────────────────────────────────────────
  test('PZ-04: Delete a bin via the trash icon', async ({ page }) => {
    // Create a bin via API
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'Delete Me' });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('Delete Me')).toBeVisible();

    // Accept the confirm dialog
    acceptConfirm(page);

    // Click the trash icon
    await page.getByTitle('Delete Bin').click();

    // Wait for deletion
    await waitForTable(page);
    await expect(page.getByText('Delete Me')).not.toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-05 — Configure a bin via gear icon
  // ──────────────────────────────────────────────
  test('PZ-05: Configure a bin via the gear icon', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'Config Test', mock_status: 200 });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('Config Test')).toBeVisible();

    // Click gear icon
    await page.getByTitle('Configure Mock').click();

    // Config modal should open — verify pre-populated
    await expect(page.getByText('Configure Mock Response').first()).toBeVisible();

    // Change description
    await page.locator('input[placeholder*="User Profile"]').fill('Updated Config');
    // Change status
    await page.locator('input[type="number"]').first().fill('418');

    // Save
    await page.getByText('Save Configuration', { exact: true }).click();
    await waitForTable(page);

    // Verify row updated
    await expect(page.getByText('Updated Config')).toBeVisible();
    // Status badge should show 418 (yellow)
    await expect(page.getByText('418').first()).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-06 — Copy curl command via terminal icon
  // ──────────────────────────────────────────────
  test('PZ-06: Copy curl command via the terminal icon', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    const binId = await createBin(baseURL, { description: 'Curl Test' });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('Curl Test')).toBeVisible();

    // Click terminal icon
    await page.getByTitle('Copy Sample Curl').click();

    // "Command Copied!" modal appears
    await expect(page.getByText('Command Copied!')).toBeVisible();
    const curlText = page.locator('div.font-mono.text-indigo-300.break-all');
    await expect(curlText).toBeVisible();
    await expect(curlText).toContainText(`bin/${binId}/request`);
  });

  // ──────────────────────────────────────────────
  // PZ-07 — Search bins by description
  // ──────────────────────────────────────────────
  test('PZ-07: Search bins by description', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'Alpha Bin' });
    await createBin(baseURL, { description: 'Beta Bin' });
    await createBin(baseURL, { description: 'Gamma Bin' });

    await page.goto('/');
    await waitForTable(page);

    // Type in search input
    await page.locator('input[placeholder*="Search bins"]').fill('Alpha');

    // Wait for debounce (300ms)
    await page.waitForTimeout(500);

    // Only Alpha should show
    await expect(page.getByText('Alpha Bin')).toBeVisible();
    await expect(page.getByText('Beta Bin')).not.toBeVisible();

    // Non-matching search
    await page.locator('input[placeholder*="Search bins"]').fill('ZZZ');
    await page.waitForTimeout(500);
    await expect(page.getByText('No bins found')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-08 — Pagination with many bins
  // ──────────────────────────────────────────────
  test('PZ-08: Pagination with many bins', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    // Create 15 bins
    for (let i = 0; i < 15; i++) {
      await createBin(baseURL, { description: `Paginated Bin ${i}` });
    }

    await page.goto('/');
    await waitForTable(page);

    // Page 1 should show 10 bins (default limit)
    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(10);
    await expect(page.getByText('Showing')).toBeVisible();
    await expect(page.getByText('Page 1')).toBeVisible();

    // Click Next
    await page.getByText('Next').click();
    await waitForTable(page);
    await expect(page.getByText('Page 2')).toBeVisible();
    // Page 2 should show remaining 5 bins
    await expect(rows).toHaveCount(5);

    // Click Previous
    await page.getByText('Previous').click();
    await waitForTable(page);
    await expect(page.getByText('Page 1')).toBeVisible();
    await expect(rows).toHaveCount(10);
  });

  // ──────────────────────────────────────────────
  // PZ-09 — Error banner on backend failure
  // ──────────────────────────────────────────────
  test('PZ-09: Error banner on backend failure', async ({ page }) => {
    // Simulate the backend being unreachable by aborting /api/bins calls.
    await page.route('**/api/bins*', route => route.abort());

    await page.goto('/');

    // The red error banner should appear (URL derived from window.location.origin).
    await expect(page.getByText('Failed to connect to the backend server')).toBeVisible({ timeout: 10_000 });
  });

  // ──────────────────────────────────────────────
  // PZ-09b — Delete clamps the current page to the last valid page
  // ──────────────────────────────────────────────
  test('PZ-09b: Delete clamps the current page to the last valid page', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    // 11 bins -> page 1 has 10, page 2 has 1
    for (let i = 0; i < 11; i++) {
      await createBin(baseURL, { description: `Clamp Bin ${i}` });
    }

    await page.goto('/');
    await waitForTable(page);
    // Navigate to page 2 (page 1 holds 10 of the 11 bins)
    await page.getByText('Next').click();
    await waitForTable(page);
    await expect(page.getByText('Page 2')).toBeVisible();

    // Accept the confirm dialog and delete the last bin on page 2
    acceptConfirm(page);
    await page.getByTitle('Delete Bin').first().click();
    await waitForTable(page);

    // After the delete, total = 10 -> last page = 1, so the page clamps to 1
    await expect(page.getByText('Page 1')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-09c — Searching resets the current page to 1
  // ──────────────────────────────────────────────
  test('PZ-09c: Searching resets the current page to 1', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    for (let i = 0; i < 11; i++) {
      await createBin(baseURL, { description: `Search Bin ${i}` });
    }

    await page.goto('/');
    await waitForTable(page);
    // Navigate to page 2 (page 1 holds 10 of the 11 bins)
    await page.getByText('Next').click();
    await waitForTable(page);
    await expect(page.getByText('Page 2')).toBeVisible();

    // Type a search that matches -> page resets to 1
    await page.locator('input[placeholder*="Search bins"]').fill('Search Bin 1');
    await page.waitForTimeout(500);

    await expect(page.getByText('Page 1')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-09d — Copy curl uses -L for file-download bins
  // ──────────────────────────────────────────────
  test('PZ-09d: Copy curl uses -L for file-download bins', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, { description: 'File Curl', is_file_download: true, file_size: 100 });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('File Curl')).toBeVisible();

    await page.getByTitle('Copy Sample Curl').click();
    await expect(page.getByText('Command Copied!')).toBeVisible();

    const curlText = page.locator('div.font-mono.text-indigo-300.break-all');
    await expect(curlText).toContainText('curl -L');
    await expect(curlText).toContainText('-o mock-file.bin');
  });
});
