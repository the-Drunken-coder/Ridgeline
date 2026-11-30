import { expect, test } from 'playwright/test';
import type { Page } from 'playwright/test';
import type { MapFeature } from '../../src/index';

const key = 'ridgeline-starter-drawings-v1';
const starter = '/starter/index.html?offline';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const canvas = (page: Page) => page.locator('#map .maplibregl-canvas');

async function drawingMode(page: Page) {
  await expect(page.locator('#status')).toHaveText('Ready');
  await page.getByRole('combobox', { name: 'Example', exact: true }).selectOption('drawing');
}

const boundary = [[225, 180], [445, 180], [445, 360], [225, 360]] as const;
const hole = [[280, 230], [320, 230], [320, 270], [280, 270]] as const;
type Pixels = readonly (readonly [number, number])[];
async function place(page: Page, points: Pixels) {
  for (const [x, y] of points) await canvas(page).click({ position: { x, y } });
}

async function savedBytes(page: Page, action: 'Saved' | 'Restored') {
  await expect(page.locator('#storage-status')).toHaveText(`${action} 1 drawing(s).`);
  const bytes = await page.evaluate(key => localStorage.getItem(key), key);
  if (!bytes) throw new Error('Expected the starter to retain one feature');
  return bytes;
}

function feature(bytes: string): MapFeature {
  const [value] = JSON.parse(bytes) as MapFeature[];
  if (!value) throw new Error('Expected one saved drawing');
  return value;
}

async function editField(page: Page, field: string, value: string) {
  const input = page.getByLabel(field, { exact: true });
  await expect(input).toBeEditable();
  await input.fill(value);
  await page.keyboard.press('Tab');
}

async function openRendered(page: Page, [x, y]: readonly [number, number], title: string) {
  // Reset accepted selection so opening the editor requires a hit on published geometry.
  await canvas(page).click({ position: { x: 55, y: 135 } });
  await expect(page.locator('#selection')).toHaveText('No feature selected');
  await expect(async () => {
    await canvas(page).click({ position: { x, y } });
    await expect(page.locator('#selection')).toHaveText('Drawing', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await button(page, 'Edit drawing').click();
  await expect(page.getByRole('heading', { name: `${title} · Draft`, exact: true })).toBeVisible();
}

const drawn = [
  { kind: 'line', title: 'Line', points: [[225, 180], [445, 360]], pick: [225, 180], field: 'Distance (m)', value: '600' },
  { kind: 'polygon', title: 'Polygon', points: boundary, pick: [245, 200], field: 'Distance (m)', value: '1400' },
  { kind: 'polygon', title: 'Polygon', points: boundary, pick: [245, 200], field: 'Bearing (°)', value: '85', hole: true },
  { kind: 'circle', title: 'Circle', points: [[335, 270], [410, 270]], pick: [335, 270], field: 'Radius (m)', value: '450' },
  { kind: 'rectangle', title: 'Rectangle', points: [[335, 270], [425, 345]], pick: [335, 270], field: 'Width (m)', value: '900' },
  { kind: 'arrow', title: 'Arrow', points: [[225, 180], [445, 360]], pick: [225, 180], field: 'Reverse direction' },
] as const;

for (const sample of drawn) {
  test(`Starter round trip: ${sample.title}${'hole' in sample ? ' with a hole' : ''}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(starter);
    await drawingMode(page);
    await button(page, sample.title).click();
    await place(page, sample.points);
    if ('hole' in sample) {
      await button(page, 'Close boundary').click();
      await button(page, 'Add hole').click();
      await place(page, hole);
      await button(page, 'Finish hole').click();
    }
    await button(page, 'Finish').click();
    const original = await savedBytes(page, 'Saved');
    const before = feature(original);
    expect(before.drawing?.shape.kind).toBe(sample.kind);

    async function apply() {
      await openRendered(page, sample.pick, sample.title);
      if ('hole' in sample) await page.getByRole('combobox', { name: 'Ring', exact: true }).selectOption({ label: 'Hole 1' });
      if ('value' in sample) await editField(page, sample.field, sample.value);
      else await button(page, sample.field).click();
      await button(page, 'Finish').click();
      return feature(await savedBytes(page, 'Saved'));
    }

    const live = await apply();
    expect(live.geometry).not.toEqual(before.geometry);
    expect(live.drawing?.shape).not.toEqual(before.drawing?.shape);
    await page.evaluate(({ key, original }) => localStorage.setItem(key, original), { key, original });
    await page.reload();
    await drawingMode(page);
    expect(await savedBytes(page, 'Restored')).toBe(original);
    const restored = await apply();
    expect(restored).toEqual(live);
    if ('hole' in sample) expect(restored.drawing?.shape).toMatchObject({ holes: [expect.any(Array)] });
    expect(errors).toEqual([]);
  });
}

const imported = [
  { title: 'Point', geometry: { type: 'Point', coordinates: [6.88, 45.925] }, handle: 'Position' },
  { title: 'Point', geometry: { type: 'Point', coordinates: [6.88, 45.925] }, handle: 'Position', styled: true },
  { title: 'Line', geometry: { type: 'LineString', coordinates: [[6.88, 45.925], [6.91, 45.925]] }, handle: 'Vertex 1' },
  { title: 'Polygon', geometry: { type: 'Polygon', coordinates: [
    [[6.86, 45.91], [6.90, 45.91], [6.90, 45.94], [6.86, 45.94], [6.86, 45.91]],
  ] }, handle: 'Vertex 1' },
  { title: 'Polygon', geometry: { type: 'Polygon', coordinates: [
    [[6.86, 45.91], [6.90, 45.91], [6.90, 45.94], [6.86, 45.94], [6.86, 45.91]],
    [[6.885, 45.925], [6.89, 45.925], [6.89, 45.93], [6.885, 45.93], [6.885, 45.925]],
  ] }, handle: 'Hole 1 vertex 1', hole: true },
] satisfies { title: string; geometry: MapFeature['geometry']; handle: string; hole?: true; styled?: true }[];

for (const sample of imported) {
  test(`Starter round trip: ${sample.styled ? 'styled' : 'imported'} ${sample.title}${sample.hole ? ' with a hole' : ''}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const before: MapFeature = { type: 'Feature', id: 'imported', properties: { name: 'Drawing' }, geometry: sample.geometry };
    let original = JSON.stringify([before]);
    await page.goto(starter);
    await page.evaluate(({ key, original }) => localStorage.setItem(key, original), { key, original });
    await drawingMode(page);
    expect(await savedBytes(page, 'Restored')).toBe(original);
    const bounds = await canvas(page).boundingBox();
    if (bounds === null) throw new Error('Map canvas is missing');
    const pick = [bounds.width / 2, bounds.height / 2] as const;

    if (sample.styled) {
      await openRendered(page, pick, sample.title);
      await editField(page, 'Label', 'Styled point');
      await button(page, 'Finish').click();
      original = await savedBytes(page, 'Saved');
      expect(feature(original).drawing?.shape.kind).toBe('point');
    }

    async function apply() {
      await openRendered(page, pick, sample.title);
      await page.getByLabel('Snapping', { exact: true }).uncheck();
      await button(page, sample.handle).press('ArrowLeft');
      await button(page, 'Finish').click();
      return feature(await savedBytes(page, 'Saved'));
    }

    const live = await apply();
    expect(live.geometry).not.toEqual(before.geometry);
    if (sample.styled) expect(live.drawing?.shape.kind).toBe('point');
    else expect(live.drawing).toBeUndefined();
    await page.evaluate(({ key, original }) => localStorage.setItem(key, original), { key, original });
    await page.reload();
    await drawingMode(page);
    expect(await savedBytes(page, 'Restored')).toBe(original);
    expect(await apply()).toEqual(live);
    expect(errors).toEqual([]);
  });
}
