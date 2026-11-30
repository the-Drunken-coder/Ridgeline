import { expect, test } from 'playwright/test';
import type { Page } from 'playwright/test';
import type { MapFeature } from '../../src';
import { starterReplayFamilies, starterReplayTitles } from '../browser/catalog';

declare global {
  interface Window {
    openStarterReplay?: (feature: MapFeature) => void;
  }
}

const key = 'ridgeline-starter-drawings-v1';
const starter = '/starter/index.html?offline';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const canvas = (page: Page) => page.locator('#map .maplibregl-canvas');

async function drawingMode(page: Page) {
  await expect(page.locator('#status')).toHaveText('Ready');
  await page.getByRole('combobox', { name: 'Example', exact: true }).selectOption('drawing');
}

async function savedBytes(page: Page, action: 'Saved' | 'Restored') {
  await expect(page.locator('#storage-status')).toHaveText(`${action} 1 drawing(s).`);
  const bytes = await page.evaluate(key => localStorage.getItem(key), key);
  if (bytes === null) throw new Error('Expected the starter to retain one feature');
  return bytes;
}

function coordinateMatchers(coordinates: number | number[] | number[][] | number[][][]): unknown {
  // Independent Node and browser geometry generation may round trigonometry
  // differently. Seven decimal digits stay within the public 1e-7° upsert limit.
  return typeof coordinates === 'number' ? expect.closeTo(coordinates, 7) : coordinates.map(coordinateMatchers);
}

const headings = { point: 'Point', line: 'Line', polygon: 'Polygon', circle: 'Circle', rectangle: 'Rectangle', arrow: 'Arrow' };

for (const [index, family] of starterReplayFamilies.entries()) {
  const title = starterReplayTitles[index]!;
  test(title, async ({ page, context, browser }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const { starterReplay } = await import('../../tools/drawing-roundtrip/check');
    const replay = await starterReplay(family.name);
    testInfo.annotations.push({ type: 'seeded audit case', description: String(replay.index) });
    const { original, kind, label, geometry, shape } = replay;

    async function openRendered(page: Page) {
      const bounds = await canvas(page).boundingBox();
      if (bounds === null) throw new Error('Map canvas is missing');
      // The seeded replay shapes all meet the starter's geographic camera center.
      await expect(async () => {
        await canvas(page).click({ position: { x: bounds.width / 2, y: bounds.height / 2 } });
        await expect(page.locator('#selection')).toHaveText('Drawing', { timeout: 500 });
      }).toPass({ timeout: 10_000 });
      await button(page, 'Edit drawing').click();
      await expect(page.getByRole('heading', { name: `${headings[kind]} · Draft`, exact: true })).toBeVisible();
    }

    async function editRendered(page: Page) {
      await openRendered(page);
      await page.getByLabel('Label', { exact: true }).fill(label);
      await page.keyboard.press('Tab');
      await button(page, 'Finish').click();
      const features: unknown = JSON.parse(await savedBytes(page, 'Saved'));
      expect(features).toMatchObject([{
        type: 'Feature', id: 'drawing-0', properties: { name: 'Drawing' },
        geometry: { type: geometry.type, coordinates: coordinateMatchers(geometry.coordinates) },
        drawing: { version: 1, shape, style: { label } },
      }]);
      return features;
    }

    await page.goto('/starter/replay.html?offline');
    await expect(page.locator('#status')).toHaveText('Ready');
    await page.evaluate(({ key, original }) => {
      if (localStorage.getItem(key) !== null) throw new Error('Live drawing requires empty storage');
      if (!window.openStarterReplay) throw new Error('Starter replay fixture is unavailable');
      window.openStarterReplay(original);
    }, { key, original });
    expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull();
    await openRendered(page);
    await button(page, 'Finish').click();
    const baseline = await savedBytes(page, 'Saved');

    // Copy the starter's baseline save into an independent storage partition.
    const restoredContext = await browser.newContext({
      storageState: await context.storageState(),
      viewport: page.viewportSize(),
    });
    try {
      const restored = await restoredContext.newPage();
      restored.on('pageerror', error => errors.push(error.message));
      await restored.goto(new URL(starter, page.url()).href);
      await restored.reload();
      await drawingMode(restored);
      expect(await savedBytes(restored, 'Restored')).toBe(baseline);

      const liveResult = await editRendered(page);
      expect(await savedBytes(restored, 'Restored')).toBe(baseline);
      expect(await editRendered(restored)).toEqual(liveResult);
      expect(errors).toEqual([]);
    } finally {
      await restoredContext.close();
    }
  });
}
