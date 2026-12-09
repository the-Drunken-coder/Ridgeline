import { setTimeout as delay } from 'node:timers/promises';
import { expect, test, type Page, type Route } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';
import { waitForVisible } from '../browser/browser-observation';

function modelCanvas(page: Page) {
  return page.getByRole('region', { name: 'Map', exact: true });
}

async function boatPixel(page: Page, timeout: number) {
  const png = await modelCanvas(page).screenshot({ scale: 'css', timeout });
  return page.evaluate(async base64 => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const reader = canvas.getContext('2d')!;
    reader.drawImage(image, 0, 0);
    const { data } = reader.getImageData(0, 0, canvas.width, canvas.height);
    // Only the boat has a purple material. Require three adjacent interior pixels.
    const purple = (offset: number) => data[offset]! > data[offset + 1]! + 45
      && data[offset + 2]! > data[offset + 1]! + 45;
    for (let y = 1; y < image.height - 1; y++) {
      for (let x = 1; x < image.width - 1; x++) {
        const offset = (y * image.width + x) * 4;
        if (purple(offset) && purple(offset + 4) && purple(offset + image.width * 4)) return { x, y };
      }
    }
    return null;
  }, png.toString('base64'));
}

async function holdNextBoat(page: Page) {
  let capture!: (route: Route) => void;
  const held = new Promise<Route>(resolve => { capture = resolve; });
  await page.route('**/entity-models/boat.glb', capture, { times: 1 });
  await page.getByRole('navigation').getByRole('link', { name: '3D models', exact: true }).click();
  return held;
}

// Deliver a response even when the browser transport loses the cancellation race.
async function deliverLateBoat(page: Page, destination: string, response: Parameters<Route['fulfill']>[0]) {
  await page.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href);
      if (url.pathname !== '/entity-models/boat.glb') return fetch(input, init);
      window.fetch = fetch;
      return fetch(input, { ...init, signal: null });
    };
  });
  const held = await holdNextBoat(page);
  await page.getByRole('navigation').getByRole('link', { name: destination, exact: true }).click();
  await expect(page.getByRole('status', { name: 'Demo status' })).toHaveText(`${destination} demo ready`);
  await page.getByRole('tab', { name: 'Events' }).click();
  const finished = page.waitForEvent('requestfinished', request => request === held.request());
  await held.fulfill(response);
  await finished;
}

test('a rendered boat can be inspected and selected, and leaving cancels a pending model load', async ({ page }) => {
  await stubMapResources(page);
  await page.goto('/3d-models');
  const status = page.getByRole('region', { name: 'Live demonstration' }).getByRole('status');
  await expect(status).toHaveText('3D models demo ready');
  const body = await waitForVisible(remaining => boatPixel(page, remaining), point => point !== null,
    { timeout: 90_000, description: 'visible boat hull' });
  if (!body) throw new Error('Missing boat hull');
  const canvas = modelCanvas(page);
  await canvas.hover({ position: body });
  await expect(page.getByRole('tooltip')).toContainText('Harbor launch');
  await canvas.click({ position: body });
  await page.getByRole('tab', { name: 'Events' }).click();
  const selection = page.getByRole('tabpanel', { name: 'Events' }).getByText(/^selectionchange/).first();
  await selection.click();
  await expect(selection.locator('..').locator('pre')).toContainText('"harbor-launch"');

  const index = page.getByRole('navigation', { name: 'Catalog entries' });
  const leave = index.getByRole('link', { name: 'Map viewport', exact: true });
  await leave.click();
  const route = await holdNextBoat(page);
  const cancelled = page.waitForEvent('requestfailed', failed => failed === route.request());
  try {
    await leave.click();
    await expect(status).toHaveText('Map viewport demo ready');
  } finally {
    await route.fulfill({ path: 'assets/entity-models/boat.glb' });
  }
  expect((await cancelled).failure()?.errorText).toContain('ABORTED');

  // The balloon shares the harbor camera, so a late boat would still draw in frame.
  await deliverLateBoat(page, 'Entities with altitude', { path: 'assets/entity-models/boat.glb' });
  const until = Date.now() + 1000;
  do {
    expect(await boatPixel(page, 30_000)).toBeNull();
  } while (Date.now() < until);

  // Registering even an invisible model with these bytes emits a parser diagnostic.
  await deliverLateBoat(page, 'Sensor cameras & terrain visibility', { body: 'invalid GLB' });
  const events = page.getByRole('tabpanel', { name: 'Events' });
  await expect(events).toContainText('diagnostic');
  const diagnostics = events.getByRole('listitem').filter({ hasText: /^diagnostic/ });
  const deadline = Date.now() + 1000;
  do {
    await delay(100);
    expect(await diagnostics.count()).toBe(0);
  } while (Date.now() < deadline);
  expect(await page.pageErrors()).toEqual([]);
  await index.getByRole('link', { name: '3D models', exact: true }).click();
  await waitForVisible(remaining => boatPixel(page, remaining), point => point !== null,
    { timeout: 90_000, description: 'a fresh model registration draws after cancellation' });
  expect(await page.pageErrors()).toEqual([]);
});
