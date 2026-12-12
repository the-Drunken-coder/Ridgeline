import { expect, test } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';

test.use({ viewport: { width: 390, height: 844 } });

test('a demo slider shows the value used by the code example', async ({ page }) => {
  await stubMapResources(page);
  await page.goto('/shape-geometry-measurement');
  const options = page.getByRole('group', { name: 'Demo options' });
  const radius = options.getByRole('slider', { name: 'Radius (m)', exact: true });
  await expect(radius).toBeVisible();
  await expect(options.getByText('600', { exact: true })).toBeVisible();
  await radius.press('ArrowRight');
  await expect(options.getByText('700', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Code' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('radius: 700');
});

test('deep links and quick switching keep the current entry and search visible', async ({ page }) => {
  await stubMapResources(page);
  await page.goto('/shape-geometry-measurement');
  const index = page.getByRole('navigation', { name: 'Catalog entries' });
  const search = page.getByRole('searchbox', { name: 'Find a capability' });
  await expect(index.getByRole('link', { name: 'Shape geometry & measurement' })).toBeInViewport({ ratio: 1 });
  await expect(search).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('/');
  await page.getByRole('searchbox', { name: 'Search the catalog' }).fill('Map controls');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Map controls', exact: true })).toBeVisible();
  await expect(index.getByRole('link', { name: 'Map controls', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(search).toBeInViewport({ ratio: 1 });
});
