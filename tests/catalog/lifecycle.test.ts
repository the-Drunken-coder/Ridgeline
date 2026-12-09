import { globSync } from 'node:fs';
import { sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { expect, test, type Request } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';

test('every catalog demo mounts and releases the persistent map when leaving', async ({ page }) => {
  const paths = globSync(['*.demo.ts', 'combinations/*.demo.ts'], { cwd: 'docs/capabilities' })
    .map(file => '/' + file.split(sep).join('/').replace(/\.demo\.ts$/, '')).sort();
  expect(paths.length).toBeGreaterThan(0);

  const pending = new Set<Request>();
  let started: Request[] = [];
  // The persistent map has its own style, glyph and terrain requests. Its fixture routes take precedence.
  await page.route('**/*', route => {
    pending.add(route.request());
    started.push(route.request());
    return route.continue();
  });
  await stubMapResources(page);
  page.on('requestfinished', request => pending.delete(request));
  page.on('requestfailed', request => pending.delete(request));

  // Returning to an empty entry gives late requests no incoming demo to hide behind.
  const empty = '/missing-catalog-entry';
  let inFlightAtExit: Request[] = [];
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && new URL(frame.url()).pathname === empty) {
      inFlightAtExit = [...pending];
      started = [];
    }
  });
  await page.goto(empty);
  const map = page.getByRole('region', { name: 'Map', exact: true });
  const originalMap = await map.evaluateHandle(canvas => canvas);
  const links = page.getByRole('navigation', { name: 'Catalog entries' });
  const indexedPaths = await links.getByRole('link').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')).sort());
  expect(indexedPaths).toEqual(paths);
  const status = page.getByRole('region', { name: 'Live demonstration' }).getByRole('status', { name: 'Demo status' });

  for (const path of paths) {
    await test.step(path, async () => {
      const link = links.locator(`a[href="${path}"]`);
      const title = await link.innerText();
      if (path === '/basemaps-globe-projection') {
        await link.press('Enter');
        await expect(link).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(links.getByRole('link', { name: '3D terrain', exact: true })).toBeFocused();
      } else {
        await link.click();
      }
      await expect(status).toHaveText(`${title} demo ready`, { timeout: 30_000 });
      await page.getByRole('tab', { name: 'Events' }).click();
      await expect(page.getByRole('tabpanel', { name: 'Events' })).toContainText(/Listening for |This demo declares no viewport events/);
      if (path === '/drawing-editing') {
        await page.getByRole('button', { name: 'Line', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Line · Draft' })).toBeVisible();
      }
      if (path === '/basemaps-globe-projection') {
        await page.getByRole('combobox', { name: /Basemap/ }).selectOption('bright');
        await links.getByRole('link', { name: 'Direct MapLibre access', exact: true }).click();
        await expect(status).toHaveText('Direct MapLibre access demo ready');
        await page.goBack();
        await expect(status).toHaveText(`${title} demo ready`);
      }

      await page.goBack();
      await expect(status).toHaveText('Entry not found');
      // Span two ticks of the catalog's 250 ms playback timer. Keep completed requests in the evidence.
      await delay(500);
      expect(started.map(request => request.url()), 'Requests started after demo exit').toEqual([]);
      expect(inFlightAtExit.filter(request => !request.failure()?.errorText.includes('ABORTED')).map(request => request.url()),
        'Outgoing requests survived demo exit').toEqual([]);
      expect(await map.evaluate((canvas, original) => canvas === original, originalMap), 'Map was replaced').toBe(true);
      expect(await page.pageErrors()).toEqual([]);
    });
  }
});
