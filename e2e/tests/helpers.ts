import { Page, expect, Dialog } from '@playwright/test';

/**
 * Delete every existing bin (and its requests) via the API, so each test starts
 * with an empty database. The Docker Compose stack persists `mimic.db` across
 * tests and runs, so bins accumulate unless cleared.
 */
export async function clearAllBins(baseURL: string): Promise<void> {
  while (true) {
    const res = await fetch(`${baseURL}/api/bins?limit=100`);
    if (res.status !== 200) return; // backend unreachable — let the test surface it
    const data = await res.json() as { data: { id: string }[]; total: number };
    if (data.data.length === 0) break;
    for (const bin of data.data) {
      await fetch(`${baseURL}/api/bins/${bin.id}`, { method: 'DELETE' });
    }
    if (data.total <= data.data.length) break; // no more pages
  }
}

/**
 * Create a bin via the backend API directly.
 * Returns the bin ID.
 */
export async function createBin(
  baseURL: string,
  overrides: Partial<{
    description: string;
    mock_status: number;
    mock_body: unknown;
    mock_headers: unknown;
    is_file_download: boolean;
    is_streaming: boolean;
    file_size: number;
  }> = {},
): Promise<string> {
  const body = {
    description: overrides.description ?? `Test Bin ${Date.now()}`,
    mock_status: overrides.mock_status ?? 200,
    mock_body: overrides.mock_body ?? { message: 'Success' },
    mock_headers: overrides.mock_headers ?? { 'Content-Type': 'application/json' },
    is_file_download: overrides.is_file_download ?? false,
    is_streaming: overrides.is_streaming ?? false,
    file_size: overrides.file_size ?? 0,
  };

  const res = await fetch(`${baseURL}/api/bins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  expect(res.status).toBe(201);
  const data = await res.json() as { id: string };
  return data.id;
}

/**
 * Send a capture request to `/bin/:id/request` via the API.
 * Returns the response for further assertions.
 */
export async function sendCaptureRequest(
  baseURL: string,
  binId: string,
  method: string = 'GET',
  options: {
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<Response> {
  const url = `${baseURL}/bin/${binId}/request`;
  const res = await fetch(url, {
    method,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return res;
}

/**
 * Poll for requests to appear in a bin. Used by polling-based tests.
 * Returns the requests array or throws.
 */
export async function pollForRequests(
  baseURL: string,
  binId: string,
  minCount: number = 1,
  timeout: number = 10_000,
): Promise<unknown[]> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const res = await fetch(`${baseURL}/api/bins/${binId}/requests`);
    const data = await res.json() as unknown[];
    if (data.length >= minCount) return data;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`Timeout waiting for ${minCount} request(s) on bin ${binId}`);
}

/**
 * Get the origin from the page after navigation.
 */
export function getOrigin(page: Page): string {
  const url = page.url();
  const parsed = new URL(url);
  return `${parsed.protocol}//${parsed.host}`;
}

/**
 * Wait for the loading spinner to disappear and the table to render.
 */
export async function waitForTable(page: Page): Promise<void> {
  // Wait for loading to finish
  await expect(page.getByText('Loading bins...')).not.toBeVisible({ timeout: 10_000 });
}

/**
 * Accept the browser's confirm() dialog.
 */
export function acceptConfirm(page: Page): void {
  page.on('dialog', (dialog) => {
    if (dialog.type() === 'confirm') dialog.accept();
    else dialog.dismiss();
  });
}

/**
 * Dismiss the browser's confirm() dialog (cancel).
 */
export function dismissConfirm(page: Page): void {
  page.on('dialog', (dialog) => {
    if (dialog.type() === 'confirm') dialog.dismiss();
    else dialog.accept();
  });
}

/**
 * Accept the browser's alert() dialog.
 */
export function acceptAlert(page: Page): void {
  page.on('dialog', (dialog) => {
    if (dialog.type() === 'alert') dialog.accept();
    else dialog.dismiss();
  });
}
