import { test, expect } from '@playwright/test';
import { createBin, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.4 ConfigModal — Edit Existing Bin
// ──────────────────────────────────────────────────
test.describe('ConfigModal — Edit Existing Bin', () => {
  // ──────────────────────────────────────────────
  // PZ-22 — ConfigModal pre-fills with existing values
  // ──────────────────────────────────────────────
  test('PZ-22: ConfigModal pre-fills with existing values', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, {
      description: 'Edit Me',
      mock_status: 418,
      mock_body: { tea: 'pot' },
      mock_headers: { 'X-Custom': 'value' },
    });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('Edit Me')).toBeVisible();

    // Click gear icon
    await page.getByTitle('Configure Mock').click();
    await expect(page.getByText('Configure Mock Response')).toBeVisible();

    // Description should be pre-filled
    const descInput = page.locator('input[placeholder*="User Profile"]');
    await expect(descInput).toHaveValue('Edit Me');

    // Status should be pre-filled
    const statusInput = page.locator('input[type="number"]').first();
    await expect(statusInput).toHaveValue('418');

    // Body textarea should contain the JSON
    const textareas = page.locator('textarea');
    await expect(textareas.first()).toHaveValue(/{"tea":\s*"pot"}/);
  });

  // ──────────────────────────────────────────────
  // PZ-23 — Save configuration updates the bin
  // ──────────────────────────────────────────────
  test('PZ-23: Save configuration updates the bin', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, {
      description: 'Before Save',
      mock_status: 200,
    });

    await page.goto('/');
    await waitForTable(page);
    await expect(page.getByText('Before Save')).toBeVisible();

    // Open config
    await page.getByTitle('Configure Mock').click();
    await expect(page.getByText('Configure Mock Response')).toBeVisible();

    // Change description and status
    const descInput = page.locator('input[placeholder*="User Profile"]');
    await descInput.fill('After Save');
    const statusInput = page.locator('input[type="number"]').first();
    await statusInput.fill('500');

    // Save
    await page.getByText('Save Configuration', { exact: true }).click();
    await waitForTable(page);

    // Verify update
    await expect(page.getByText('After Save')).toBeVisible();
    // The 500 status badge should be visible (red)
    await expect(page.getByText('500').first()).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-24 — Cancel discards changes
  // ──────────────────────────────────────────────
  test('PZ-24: Cancel discards changes', async ({ page }) => {
    const baseURL = 'http://localhost:4000';
    await createBin(baseURL, {
      description: 'Unchanged Bin',
      mock_status: 200,
    });

    await page.goto('/');
    await waitForTable(page);

    // Open config
    await page.getByTitle('Configure Mock').click();
    await expect(page.getByText('Configure Mock Response')).toBeVisible();

    // Change description but cancel
    const descInput = page.locator('input[placeholder*="User Profile"]');
    await descInput.fill('Changed Description');

    // Close via the ✕ button
    await page.getByText('✕').click();
    await expect(page.getByText('Configure Mock Response')).not.toBeVisible();

    // Verify the dashboard still shows original description
    await expect(page.getByText('Unchanged Bin')).toBeVisible();
    await expect(page.getByText('Changed Description')).not.toBeVisible();
  });
});
