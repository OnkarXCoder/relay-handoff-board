import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { seedExamples } from '../../server/demo-data.js';
import { startTestApp } from '../../server/test/test-app.js';

async function openBrowser(t, viewport) {
  const browser = await chromium.launch({ executablePath: process.env.RELAY_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(8000);
  return page;
}

test('a shift can create, find, resolve and delete a handoff item', async (t) => {
  const { url } = await startTestApp(t);
  const page = await openBrowser(t, { width: 1440, height: 950 });
  await page.route('**/api/items', (route) => route.abort());
  await page.goto(url);
  await page.getByRole('heading', { name: 'Couldn’t load the board' }).waitFor();
  await page.unroute('**/api/items');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('heading', { name: 'The handoff queue is empty' }).waitFor();

  await page.getByRole('button', { name: 'New handoff item' }).click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByLabel('Title', { exact: true });
  await title.fill('   ');
  await dialog.getByLabel('Service').fill('Gateway');
  await dialog.getByLabel(/Owner/).fill('Jamie Chen');
  await dialog.getByLabel('Next step').fill('Compare error rates after the deployment.');
  await dialog.getByLabel('Priority').selectOption('high');
  await dialog.getByRole('button', { name: 'Save item' }).click();
  await dialog.getByText('Title is required.').waitFor();
  assert.equal(await title.getAttribute('aria-invalid'), 'true');

  await title.fill('Review gateway timeouts');
  await dialog.getByRole('button', { name: 'Save item' }).click();
  const item = page.getByRole('button', { name: 'Review gateway timeouts', exact: true });
  await item.waitFor();
  await page.getByRole('button', { name: 'Total items: 1' }).waitFor();

  await page.getByRole('searchbox').fill('JAMIE');
  await item.waitFor();
  await page.getByLabel('Filter by priority').selectOption('urgent');
  await page.getByRole('heading', { name: 'No matching items' }).waitFor();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await item.click();
  await dialog.getByLabel('Status').selectOption('resolved');
  await dialog.getByRole('button', { name: 'Save item' }).click();
  await page.getByRole('button', { name: 'Resolved: 1' }).waitFor();

  await page.reload();
  const statusFilters = page.getByRole('group', { name: 'Filter by status' });
  await statusFilters.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('heading', { name: 'No matching items' }).waitFor();
  await statusFilters.getByRole('button', { name: 'Resolved', exact: true }).click();
  await item.click();
  assert.equal(await dialog.getByLabel('Next step').inputValue(), 'Compare error rates after the deployment.');

  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await dialog.getByRole('heading', { name: 'Delete handoff item?' }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.getByRole('heading', { name: 'Edit handoff item' }).waitFor();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await dialog.getByRole('button', { name: 'Delete item' }).click();
  await page.getByText('Handoff item deleted', { exact: true }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'The handoff queue is empty' }).waitFor();
});

test('the sample board fits narrow mobile viewports and keeps the queue scrollable', async (t) => {
  const { url, database } = await startTestApp(t);
  await seedExamples(database);
  const page = await openBrowser(t, { width: 390, height: 844 });
  await page.goto(url);
  const queue = page.getByRole('region', { name: 'Handoff items' });
  await queue.waitFor();

  for (const width of [390, 300]) {
    await page.setViewportSize({ width, height: 844 });
    const pageFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.ok(pageFits, `The board fits a ${width}px viewport`);
    assert.ok(await queue.evaluate((element) => element.scrollWidth > element.clientWidth));
  }

  await page.getByRole('button', { name: 'New handoff item' }).click();
  await page.getByRole('dialog', { name: 'New handoff item' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });

  if (process.env.RELAY_SCREENSHOTS === '1') {
    const docs = fileURLToPath(new URL('../../docs/', import.meta.url));
    await mkdir(docs, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 1060 });
    await page.screenshot({ path: `${docs}/relay-board.png`, fullPage: true });
    await page.getByRole('button', { name: 'Investigate elevated checkout latency', exact: true }).click();
    await page.getByRole('dialog', { name: 'Edit handoff item' }).waitFor();
    await page.screenshot({ path: `${docs}/relay-editor.png`, fullPage: true });
  }
});
