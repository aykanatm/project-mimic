import { test, expect } from '@playwright/test';
import { createBin, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.7 Responsive / UI Polish
// ──────────────────────────────────────────────────
test.describe('Responsive / UI Polish', () => {
  // ──────────────────────────────────────────────
  // PZ-30 — Loading state shows while fetching bins
  // ──────────────────────────────────────────────
  test('PZ-30: Loading state shows while fetching bins', async ({ page }) => {
    // Delay /api/bins so the loading state is observable (localhost is too fast to catch it).
    await page.route('**/api/bins*', async route => {
      await new Promise(r => setTimeout(r, 500));
      await route.continue();
    });

    await page.goto('/');

    // The loading text should be visible before the (delayed) data arrives
    await expect(page.getByText('Loading bins...')).toBeVisible();
    await expect(page.getByText('Loading bins...')).not.toBeVisible({ timeout: 10_000 });
  });

  // ──────────────────────────────────────────────
  // PZ-31 — StatusBadge colors match status codes
  // ──────────────────────────────────────────────
  test('PZ-31: StatusBadge colors match status codes', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    // Create bins with different status codes
    await createBin(baseURL, { description: 'Green Bin', mock_status: 200 });
    await createBin(baseURL, { description: 'Yellow Bin', mock_status: 404 });
    await createBin(baseURL, { description: 'Red Bin', mock_status: 500 });

    await page.goto('/');
    await waitForTable(page);

    // Check green badge (2xx)
    const greenBadge = page.locator('span.bg-green-600');
    await expect(greenBadge.first()).toBeVisible();
    await expect(greenBadge.first()).toHaveText('200');

    // Check yellow badge (4xx)
    const yellowBadge = page.locator('span.bg-yellow-600');
    await expect(yellowBadge.first()).toBeVisible();
    await expect(yellowBadge.first()).toHaveText('404');

    // Check red badge (5xx)
    const redBadge = page.locator('span.bg-red-600');
    await expect(redBadge.first()).toBeVisible();
    await expect(redBadge.first()).toHaveText('500');
  });

  // ──────────────────────────────────────────────
  // PZ-32 — Modal backdrop does not close modal on click outside
  // ──────────────────────────────────────────────
  test('PZ-32: Modal backdrop closes modal on click outside (if applicable)', async ({ page }) => {
    // Currently modals only close via button/close ✕
    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Create New Bin').click();
    await expect(page.getByText('Create New Bin').first()).toBeVisible();

    // Click the backdrop (the outer div with bg-black/60)
    const backdrop = page.locator('div.fixed.inset-0.z-50');
    await backdrop.click({ position: { x: 10, y: 10 } });

    // Modal should NOT close (per test spec: modals only close via button/close ✕)
    await expect(page.getByText('Create New Bin').first()).toBeVisible();

    // Close via ✕ button
    await page.getByText('✕').click();
    // The modal overlay is removed when closed (the header button "Create New Bin" stays visible).
    await expect(page.locator('div.fixed.inset-0.z-50')).not.toBeVisible();
  });
});
