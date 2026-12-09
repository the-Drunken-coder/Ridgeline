import { expect, test } from 'playwright/test';
import { stubMapResources } from '../browser-map-stubs';

test('applied drawing selection updates the production sidebar and actions', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await stubMapResources(page, { glyphs: false });
  await page.goto('/?scenario=drawing');
  await expect(page.locator('#map-status')).toHaveText('Ready');
  const selected = page.locator('#selected-name');
  const locate = page.locator('#locate');
  const clear = page.locator('#clear-selection');
  await expect(selected).toHaveText('Survey area');
  await expect(locate).toBeEnabled();
  await expect(clear).toBeEnabled();
  await expect(page.locator('#drawing-inspector')).toContainText('Survey area');

  await page.locator('#map-settings summary').click();
  await page.getByLabel('Terrain', { exact: true }).uncheck();
  await page.getByLabel('Hillshade', { exact: true }).uncheck();
  await page.locator('#map-settings summary').click();

  await page.getByRole('button', { name: 'Line', exact: true }).click();
  const canvas = page.locator('#map canvas').first();
  await canvas.click({ position: { x: 200, y: 250 } });
  await canvas.click({ position: { x: 400, y: 350 } });
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(selected).toHaveText('Drawing');
  await expect(page.locator('#selected-id')).not.toHaveText('drawing-0');
  await expect(locate).toBeEnabled();
  await expect(clear).toBeEnabled();
  await canvas.click({ position: { x: 30, y: 30 } });
  await expect(selected).toHaveText('No feature selected');
  await expect(locate).toBeDisabled();
  await expect(clear).toBeDisabled();

  for (let repeat = 0; repeat < 2; repeat++) {
    await page.getByLabel('Test scenario').selectOption('empty');
    await expect(selected).toHaveText('No feature selected');
    await expect(locate).toBeDisabled();
    await expect(clear).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Finish', exact: true })).toHaveCount(0);
    await page.getByLabel('Test scenario').selectOption('drawing');
    await expect(selected).toHaveText('Survey area');
    await expect(locate).toBeEnabled();
    await expect(clear).toBeEnabled();
  }
  await page.goto('about:blank');
  expect(errors).toEqual([]);
});
