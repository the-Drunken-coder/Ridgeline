import { expect, test } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';

test('finishing a line selects it and clicking empty map clears the selection', async ({ page }) => {
  await stubMapResources(page);
  await page.goto('/drawing-editing');
  const demo = page.getByRole('region', { name: 'Live demonstration' });
  await expect(demo.getByRole('status', { name: 'Demo status' })).toHaveText('Drawing & editing demo ready', { timeout: 30_000 });
  await page.getByRole('tab', { name: 'Events' }).click();
  const events = page.getByRole('tabpanel', { name: 'Events' });
  const selections = events.getByRole('listitem').filter({ hasText: /^selectionchange/ });
  const map = demo.getByRole('region', { name: 'Map', exact: true });

  await demo.getByRole('button', { name: 'Line', exact: true }).click();
  await map.click({ position: { x: 130, y: 240 } });
  await map.click({ position: { x: 240, y: 340 } });
  await demo.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(selections).toHaveCount(1);
  await selections.first().getByText(/^selectionchange/).click();
  await expect(selections.first().getByText(/^\{\s*"ids":\s*\[\s*"[^"]+"\s*\]\s*\}$/)).toBeVisible();

  await map.click({ position: { x: 160, y: 390 } });
  await expect(selections).toHaveCount(2);
  await selections.first().getByText(/^selectionchange/).click();
  await expect(selections.first().getByText(/^\{\s*"ids":\s*\[\]\s*\}$/)).toBeVisible();
});
