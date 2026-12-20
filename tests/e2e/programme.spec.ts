import { expect, test } from '@playwright/test';

const transparentPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL4WQAAAABJRU5ErkJggg==',
  'base64',
);

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-27T13:22:00Z') }); // 28 Oct, 00:22 AEDT
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort();
  });
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({
    status: 200,
    contentType: 'image/png',
    body: transparentPng,
  }));
});

test('programme panel defaults to the next seven days with verified records', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#programmePanel')).toBeVisible();
  await expect(page.locator('#programmeCount')).toHaveText('2');
  await expect(page.locator('#programmeList .programme-card')).toHaveCount(2);
  await expect(page.locator('#programmeList')).toContainText('a/part: Friendship as Practice');
  await expect(page.locator('#programmeList')).toContainText('Chinese Language Tour');
});

test('tonight uses an honest incomplete-coverage empty state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'tonight', exact: true }).click();
  await expect(page.locator('#programmeCount')).toHaveText('0');
  await expect(page.locator('#programmeList')).toContainText('Nothing verified for tonight yet.');
  await expect(page.locator('#programmeList')).toContainText('coverage is incomplete');
  await expect(page.getByRole('link', { name: /Charles Lai/ })).toHaveAttribute('href', 'https://artopeningsmelbourne.blogspot.com/');
  await expect(page.getByRole('link', { name: /Art Guide Australia/ })).toHaveAttribute('href', 'https://artguide.com.au/');
  await page.getByLabel('state or territory').selectOption('NT');
  await expect(page.getByRole('link', { name: /Charles Lai/ })).toHaveCount(0);
});

test('timed events follow the selected state and link to directions', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-12-03T01:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  const state = page.getByLabel('state or territory');
  const opening = page.locator('#programme-fortyfivedownstairs-small-opening-2026-12-03');
  const tour = page.locator('#programme-magnt-cyclone-tracy-exhibition-in-focus-2026-12-10');

  await state.selectOption('VIC');
  await expect(opening).toContainText('5:00pm–7:00pm');
  await expect(tour).toHaveCount(0);

  await state.selectOption('NT');
  await expect(opening).toHaveCount(0);
  await expect(tour).toContainText('11:00am');
  const directions = tour.getByRole('link', { name: 'venue directions ↗' });
  await expect(directions).toHaveAttribute('href',
    'https://www.google.com/maps/dir/?api=1&destination=19%20Conacher%20Street%2C%20The%20Gardens%20NT%200820');

  await state.selectOption('VIC');
  await page.getByRole('button', { name: 'details for SMALL! 2026', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'get directions ↗' })).toHaveAttribute('href',
    'https://www.google.com/maps/dir/?api=1&destination=45%20Flinders%20Lane%2C%20Melbourne%20VIC%203000');
});

test('programme search spans event details and venue names while preserving practical workshop facts', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  await page.locator('#searchInput').fill('workshop');

  // Global programme search intentionally includes venue names, so the Australian
  // Print Workshop opening matches alongside the events whose type/title is workshop.
  // The catalogue grows with each data review, so assert what the search must do
  // (every result matches, non-matches are excluded) rather than a fixed total.
  const cards = page.locator('#programmeList .programme-card');
  await expect(page.locator('#programme-apw-impressions-45-years-opening-2026-11-06')).toBeVisible();
  const shown = await cards.count();
  expect(shown).toBeGreaterThanOrEqual(4);
  await expect(page.locator('#programmeCount')).toHaveText(String(shown));
  for (const text of await cards.allInnerTexts()) expect(text).toMatch(/workshop/i);
  await expect(page.locator('#programme-acca-audio-described-tactile-tour-new26-2026-11-14')).toHaveCount(0);

  const miniMe = page.locator('#programme-glen-eira-mini-me-makers-2026-11-08');
  await expect(miniMe).toContainText('Yasmin Gaté née del Mar · facilitator');
  await expect(miniMe).toContainText('$7');
  await expect(miniMe).toContainText('bookings required');
  await expect(miniMe).toContainText('All materials supplied.');
});

test('first-party time wins over a conflicting discovery-calendar observation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  const tour = page.locator('#programme-acca-audio-described-tactile-tour-new26-2026-11-14');
  await expect(tour).toContainText('11:15am–1:15pm');
});

test('unknown programme end time stays unknown rather than receiving an invented duration', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  const apw = page.locator('#programme-apw-impressions-45-years-opening-2026-11-06');
  await expect(apw).toContainText('Fri, 6 Nov · 6:00pm');
  await expect(apw).not.toContainText('8:00pm');
});

test('timed programme leaves the live surface after its verification deadline', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  const search = page.locator('#searchInput');
  await search.fill('Audio Described and Tactile Tour');
  await expect(page.locator('#programmeCount')).toHaveText('1');

  // The tour is still in the future on 12 November, but its source check is too old.
  await page.clock.setFixedTime(new Date('2026-11-11T13:22:00Z')); // 12 Nov, 00:22 AEDT
  await page.reload();
  await page.getByRole('button', { name: 'all upcoming', exact: true }).click();
  await search.fill('Audio Described');
  await expect(page.locator('#programmeCount')).toHaveText('0');
  await expect(page.locator('#programmeList .programme-card')).toHaveCount(0);
});

test('a search with no matching timed events links to the exhibition results', async ({ page }) => {
  await page.goto('/');
  await page.locator('#searchInput').fill('zzzz');
  const list = page.locator('#programmeList');
  await expect(list).toContainText('No timed events match these filters.');
  await list.getByRole('link', { name: 'View exhibition results' }).click();
  await expect(page.locator('#resultsList')).toBeInViewport();
});
