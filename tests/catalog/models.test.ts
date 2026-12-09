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
  const pattern = '**/entity-models/boat.glb';
  let hold!: (route: Route) => void;
  const held = new Promise<Route>(resolve => { hold = resolve; });
  await page.route(pattern, hold, { times: 1 });
  await index.getByRole('link', { name: '3D models', exact: true }).click();
  const route = await held;
  const cancelled = page.waitForEvent('requestfailed', failed => failed === route.request());
  try {
    await leave.click();
    await expect(status).toHaveText('Map viewport demo ready');
  } finally {
    await route.fulfill({ path: 'assets/entity-models/boat.glb' });
  }
  expect((await cancelled).failure()?.errorText).toContain('ABORTED');
  expect(await boatPixel(page, 30_000)).toBeNull();
  await index.getByRole('link', { name: '3D models', exact: true }).click();
  await waitForVisible(remaining => boatPixel(page, remaining), point => point !== null,
    { timeout: 90_000, description: 'a fresh model registration draws after cancellation' });
  expect(await page.pageErrors()).toEqual([]);
});
