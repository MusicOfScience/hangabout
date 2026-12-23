import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T02:00:00Z') });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort();
  });
  await page.goto('/');
});

test('no two pins or area labels cover each other', async ({ page }) => {
  const pins = page.locator('#map .venue-pin, #map .venue-group');
  await expect(pins.first()).toBeVisible();
  const overlaps = await pins.evaluateAll(elements => {
    const boxes = elements.map(element => element.getBoundingClientRect());
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => {
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      // Round pins may share a bounding-box corner without touching.
      return x > 12 && y > 12;
    })).length;
  });
  expect(overlaps).toBe(0);
});

test('an area label lists its galleries and opens the one chosen', async ({ page }) => {
  const group = page.locator('#map .leaflet-marker-icon[title^="Melbourne"][title*="galleries"]').first();
  const [, galleries, shows] = (await group.getAttribute('title'))!.match(/(\d+) galleries, (\d+) shows/)!;
  await group.click();

  const panel = page.locator('#mapGroup');
  await expect(panel).toContainText(`${galleries} galleries · ${shows} shows`);
  const rows = panel.getByRole('button');
  await expect(rows).toHaveCount(Number(galleries));
  const counts = await rows.evaluateAll(items => items.map(item => Number(item.lastElementChild!.textContent!.split(' ')[0])));
  expect(counts.reduce((sum, count) => sum + count, 0)).toBe(Number(shows));

  const name = await rows.first().locator('span').first().innerText();
  await rows.first().click();
  await expect(page.locator('#map .leaflet-popup')).toContainText(name);
  await expect(panel).toBeHidden();
});

test('the key explains every kind of marker', async ({ page }) => {
  await expect(page.getByRole('list', { name: 'map key' }).getByRole('listitem'))
    .toHaveText(['number = shows', 'no shows listed', '?unchecked']);
});

test('the map starts on the first screen of a phone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-safari', 'phone layout only');
  const map = (await page.locator('#map').boundingBox())!;
  expect(map.y).toBeLessThan(page.viewportSize()!.height * .7);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
});
