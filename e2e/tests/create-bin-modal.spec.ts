import { test, expect } from '@playwright/test';
import { acceptAlert, waitForTable, clearAllBins } from './helpers';

// Reset the shared DB so each test starts with an empty table (the stack persists it).
test.beforeEach(async () => { await clearAllBins('http://localhost:4000'); });

// ──────────────────────────────────────────────────
// 2.3 CreateBinModal — Form Validation
// ──────────────────────────────────────────────────
test.describe('CreateBinModal — Form Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForTable(page);
    await page.getByText('Create New Bin').click();
    await expect(page.getByText('Create New Bin').first()).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-17 — Cancel button closes the modal
  // ──────────────────────────────────────────────
  test('PZ-17: Cancel button closes the modal without creating', async ({ page }) => {
    // Fill something
    await page.locator('input[placeholder*="User Profile"]').fill('Should Not Appear');

    // Click Cancel
    await page.getByText('Cancel').click();
    await expect(page.getByText('Should Not Appear')).not.toBeVisible();

    // The dashboard should not have the bin
    await expect(page.getByText('No bins found')).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-18 — Invalid JSON in body shows alert
  // ──────────────────────────────────────────────
  test('PZ-18: Invalid JSON in body shows alert', async ({ page }) => {
    // Accept the alert dialog
    acceptAlert(page);

    // Type invalid JSON in body
    const textareas = page.locator('textarea');
    await textareas.first().fill('not valid json');

    // Submit
    await page.getByText('Create Bin', { exact: true }).click();

    // The alert should be dismissed and the modal should still be open
    await expect(page.getByText('Create New Bin').first()).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-19 — Invalid JSON in headers shows alert
  // ──────────────────────────────────────────────
  test('PZ-19: Invalid JSON in headers shows alert', async ({ page }) => {
    acceptAlert(page);

    // Set valid body but invalid headers
    const textareas = page.locator('textarea');
    await textareas.first().fill('{"valid": true}');
    await textareas.nth(1).fill('not valid headers json');

    await page.getByText('Create Bin', { exact: true }).click();

    await expect(page.getByText('Create New Bin').first()).toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-20 — File Download checkbox toggles file size + streaming
  // ──────────────────────────────────────────────
  test('PZ-20: File Download checkbox toggles file size + streaming fields', async ({ page }) => {
    // Initially file size and streaming should be hidden
    await expect(page.getByText('File Size in Bytes')).not.toBeVisible();
    await expect(page.getByText('Enable Streaming')).not.toBeVisible();

    // Check File Download
    await page.locator('#is_file_download').click();

    // Now they should be visible
    await expect(page.getByText('File Size in Bytes')).toBeVisible();
    await expect(page.getByText('Enable Streaming')).toBeVisible();

    // Uncheck
    await page.locator('#is_file_download').click();
    await expect(page.getByText('File Size in Bytes')).not.toBeVisible();
    await expect(page.getByText('Enable Streaming')).not.toBeVisible();
  });

  // ──────────────────────────────────────────────
  // PZ-21 — Streaming checkbox only visible when File Download is checked
  // ──────────────────────────────────────────────
  test('PZ-21: Streaming checkbox only visible when File Download is checked', async ({ page }) => {
    // Streaming checkbox absent initially
    await expect(page.getByText('Enable Streaming')).not.toBeVisible();

    // Check File Download — streaming appears
    await page.locator('#is_file_download').click();
    await expect(page.getByText('Enable Streaming')).toBeVisible();
  });
});
