import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-28T05:26:00+11:00') });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort();
  });
});

test('default see-art view contains exhibitions already on, not only upcoming shows', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('button', { name: 'everything', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => Number(await page.locator('#resultCount').textContent())).toBeGreaterThan(8);

  // Current exhibitions across different venue types must be present before opening hours.
  await expect(page.locator('#event-gallery-unbound-alena-landers-wildflowers-2026')).toBeVisible();
  await expect(page.locator('#event-bsg-lana-eileen-understory-2026')).toBeVisible();
  await expect(page.locator('#event-kings-parker-lev-dupain-bird-in-space-2026')).toBeVisible();
  await expect(page.locator('#event-craft-flawed-julienne-lewis-2026')).toBeVisible();
  await expect(page.locator('#event-muma-pitcha-makin-fellas-long-time-coming-2026')).toBeVisible();
  await expect(page.locator('#event-charles-nodrum-jan-murray-rapt-2026')).toBeVisible();
  await expect(page.locator('#event-heide-brassai-secret-paris-2026')).toBeVisible();
  await expect(page.locator('#event-acca-new26')).toBeVisible();

  // Upcoming records can coexist with current records; the default catalogue is not
  // a "new only" feed.
  await expect(page.locator('#event-buxton-a-part-hoda-afshar')).toBeVisible();
});


test('multiple exhibitions at one gallery share one venue card', async ({ page }) => {
  await page.goto('/');

  const unboundCard = page.locator('.event-card', {
    has: page.locator('#event-gallery-unbound-alena-landers-wildflowers-2026'),
  });
  await expect(unboundCard).toHaveCount(1);
  await expect(unboundCard).toContainText('Gallery Unbound');
  const shows = unboundCard.getByRole('list', { name: 'Exhibitions at Gallery Unbound' });
  await expect(page.locator('.event-card[data-venue="gallery-unbound"]')).toHaveCount(1);
  await expect(shows.locator('#event-gallery-unbound-alena-landers-wildflowers-2026')).toContainText('On now');
  await expect(shows.getByRole('listitem').filter({ hasText: 'Shattered and Stained' })).toContainText('Upcoming');
  await expect(shows.getByRole('listitem').filter({ hasText: 'Nightscapes' })).toContainText('Upcoming');
  await expect(shows.getByRole('listitem').filter({ hasText: 'Resonance' })).toContainText('Upcoming');
  await expect(shows.getByRole('listitem').filter({ hasText: 'Melbourne Institutions' })).toContainText('Upcoming');
});

test('an ended exhibition keeps a dated destination outside live results', async ({ page }) => {
  await page.goto('/?mode=make#event-margaret-ackland-reflections');
  const archive = page.locator('#linkedExhibition');
  await expect(archive).toBeFocused();
  await expect(archive).toContainText('Past exhibition');
  await expect(archive).toContainText('Reflections');
  await expect(archive).toContainText(/18 Aug 2026 — 12 Sept? 2026/);
  await expect(archive.getByRole('link', { name: /Flinders Lane Gallery/ })).toHaveAttribute('href', /^https:/);
  await expect(page.locator('#resultsList #event-margaret-ackland-reflections')).toHaveCount(0);
  await page.getByRole('button', { name: 'make art', exact: true }).click();
  await expect(archive).toBeHidden();
  await page.goBack();
  await expect(archive).toBeFocused();
});

test('an unrecognised exhibition link gives a way back to listings', async ({ page }) => {
  await page.goto('/#event-missing%');
  const panel = page.locator('#linkedExhibition');
  await expect(panel).toContainText('Exhibition link unavailable');
  await panel.getByRole('link', { name: 'Browse exhibition listings' }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#resultsList')).toBeInViewport();
});

test('open today explains a public holiday instead of claiming weekly hours', async ({ page }) => {
  // Christmas Day 2026 is a Friday; weekly hours say nothing about holiday trading.
  await page.clock.setSystemTime(new Date('2026-12-25T11:00:00+11:00'));
  await page.goto('/');

  await page.getByRole('button', { name: 'open today', exact: true }).click();
  await expect(page.locator('#status')).toContainText('public holiday');
  await expect(page.locator('#event-australian-tapestry-workshop-kate-derum-irene-davies-2026')).toHaveCount(0);

  await page.getByRole('button', { name: 'everything', exact: true }).click();
  await expect(page.locator('#event-australian-tapestry-workshop-kate-derum-irene-davies-2026')).toBeVisible();
});
