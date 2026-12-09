import { globSync } from 'node:fs';
import { sep } from 'node:path';
import { expect, test, type Request } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';

test('every catalog demo mounts and releases the persistent map when leaving', async ({ page }) => {
  const paths = globSync(['*.demo.ts', 'combinations/*.demo.ts'], { cwd: 'docs/capabilities' })
    .map(file => '/' + file.split(sep).join('/').replace(/\.demo\.ts$/, '')).sort();
  const first = paths[0];
  if (!first) throw new Error('No catalog demos found');

  await stubMapResources(page);
  const pending = new Set<Request>();
  let outgoingRequests: Request[] = [];
  page.on('request', request => pending.add(request));
  page.on('requestfinished', request => pending.delete(request));
  page.on('requestfailed', request => pending.delete(request));
  // Only requests already in flight at navigation belong to the outgoing demo.
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) outgoingRequests = [...pending];
  });

  // With just one entry, Back to a missing catalog URL still exercises its unmount.
  const single = paths.length === 1;
  await page.goto(single ? '/missing-catalog-entry' : first);
  const map = page.getByRole('region', { name: 'Map', exact: true });
  const originalMap = await map.evaluateHandle(canvas => canvas);
  const links = page.getByRole('navigation', { name: 'Catalog entries' });
  const indexedPaths = await links.getByRole('link').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')).sort());
  expect(indexedPaths).toEqual(paths);
  const status = page.getByRole('region', { name: 'Live demonstration' }).getByRole('status', { name: 'Demo status' });

  async function expectCleanSwitch() {
    expect(await map.evaluate((canvas, original) => canvas === original, originalMap), 'Map was replaced').toBe(true);
    await expect.poll(() => outgoingRequests.filter(request => pending.has(request)).map(request => request.url()),
      { message: 'Requests still pending from the previous demo' }).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  }

  const visits = single ? paths : [...paths, first];
  for (const path of visits) {
    await test.step(path, async () => {
      const link = links.locator(`a[href="${path}"]`);
      const title = await link.innerText();
      if (new URL(page.url()).pathname !== path) await link.click();
      await expect(page).toHaveURL(url => url.pathname === path);
      // A cleanup warning follows the ready announcement, so match the entire status.
      await expect(status).toHaveText(`${title} demo ready`, { timeout: 30_000 });
      await page.getByRole('tab', { name: 'Events' }).click();
      await expect(page.getByRole('tabpanel', { name: 'Events' })).toContainText(/Listening for |This demo declares no viewport events/);
      await expectCleanSwitch();
    });
  }

  if (single) {
    await page.goBack();
    await expect(status).toHaveText('Entry not found');
    await expectCleanSwitch();
  }
});
