import type { Page } from 'playwright/test';

export async function stubMapResources(page: Page, { terrainReady, glyphs = true }: {
  terrainReady?: Promise<void>;
  glyphs?: boolean;
} = {}) {
  await page.route('https://tiles.openfreemap.org/styles/*', route => route.fulfill({ json: {
    version: 8, ...(glyphs && { glyphs: 'https://example.test/fonts/{fontstack}/{range}.pbf' }), sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e9efea' } }],
  } }));
  if (glyphs) await page.route('https://example.test/fonts/**', route => route.fulfill({ path: 'tests/fixtures/noto-sans/0-255.pbf' }));
  await page.route('https://tiles.mapterhorn.com/tilejson.json', route => route.fulfill({ json: {
    tilejson: '3.0.0', tiles: ['https://tiles.mapterhorn.com/flat/{z}/{x}/{y}.png'], minzoom: 0, maxzoom: 12, encoding: 'terrarium',
  } }));
  await page.route('https://tiles.mapterhorn.com/flat/**', async route => {
    await terrainReady;
    await route.fulfill({ path: 'tests/fixtures/flat-terrain.png', contentType: 'image/png' });
  });
}
