import { expect, test, type Page } from '@playwright/test';

/** Crowded galleries share one labelled pin; open it and move in on a single gallery. */
async function openFromGroup(page: Page, area: string, gallery: string) {
  await page.locator(`#map .leaflet-marker-icon[title^="${area}"][title*="galleries"]`).click();
  await page.locator('#mapGroup').getByRole('button', { name: gallery }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-03T01:19:00+11:00') });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort();
  });
});

test('APW and Firestation surface first-party current or imminent exhibitions', async ({ page }) => {
  await page.goto('/');

  const apw = page.locator('#event-apw-impressions-45-years-in-print-2026');
  await expect(apw).toBeVisible();
  await expect(apw).toContainText('IMPRESSIONS: 45 Years in Print');
  await expect(apw).toContainText('6 Nov 2026 — Feb 2027');

  const firestation = page.locator('#event-firestation-lindesay-dresdon-2026');
  await expect(firestation).toBeVisible();
  await expect(firestation).toContainText('Lindesay Dresdon');
});

test('reverified MUMA and Australian Tapestry Workshop shows return to See Art', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-30T00:00:00Z'));
  await page.goto('/');

  const muma = page.locator('#event-muma-pitcha-makin-fellas-long-time-coming-2026');
  const tapestry = page.locator('#event-australian-tapestry-workshop-kate-derum-irene-davies-2026');
  await expect(muma).toContainText('Long time coming, not finished yet');
  await expect(tapestry).toContainText('2026 Kate Derum + Irene Davies Awards');
  await expect(tapestry).toContainText(/23 (Jan|January) 2027/);
});

test('Firestation appears in studio listings without claiming a vacancy', async ({ page }) => {
  await page.goto('/?mode=make');
  const firestation = page.locator('#resource-firestation-artist-studios');
  await expect(firestation).toBeVisible();
  await expect(firestation).toContainText('register interest; current vacancy unknown');
  await expect(firestation).not.toContainText('waiting list');
});

test('session-only workspace and casual rates stay out of studio rentals', async ({ page }) => {
  await page.goto('/?mode=make');
  await expect(page.locator('#resource-troppo-print-studio-open-access')).toHaveCount(0);
  const mixedUseStudio = page.locator('#resource-amegstudio-moorabbin');
  await expect(mixedUseStudio).toContainText('enquire about long-term rental');
  await expect(mixedUseStudio).not.toContainText('/hour');
  await page.getByRole('button', { name: 'advertised vacancies', exact: true }).click();
  await expect(mixedUseStudio).toHaveCount(0);
});

test('regional search separates the gallery from its changing programme', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-22T00:00:00Z'));
  await page.goto('/');
  await page.locator('#searchInput').fill('New South Wales');
  await expect(page.locator('#galleryList')).toContainText('Goulburn Regional Art Gallery');
  await expect(page.locator('#map [title="Goulburn Regional Art Gallery"]')).toBeVisible();
  await expect(page.locator('#resultsList')).toContainText('The Blue Highway');
  await expect(page.locator('#resultsList')).toContainText('What are YOU Looking At?');
  await page.clock.setSystemTime(new Date('2027-02-20T00:00:00Z'));
  await page.reload();
  await page.locator('#searchInput').fill('Goulburn');
  await expect(page.locator('#resultCount')).toHaveText('0');
  await expect(page.locator('#galleryList').getByRole('link', { name: 'Exhibition programme' }))
    .toHaveAttribute('href', 'https://goulburnregionalartgallery.com.au/exhibitions/');
});

test('state and territory browsing finds exhibitions and galleries with a programme link', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-29T00:00:00Z'));
  await page.goto('/');
  const area = page.getByLabel('state or territory');
  const search = page.getByRole('searchbox', { name: 'search exhibitions and galleries' });
  const galleries = page.locator('#galleryList');
  const shows = page.locator('#resultsList');

  await area.selectOption('NSW');
  await expect(shows).toContainText('Coat of Many Colours');
  await expect(page.locator('#map [title="Roslyn Oxley9 Gallery"]')).toBeVisible();

  await area.selectOption('WA');
  await expect(shows).toContainText('Emergence');
  await expect(shows).toContainText('Earth Matters: Rocks in Contemporary Art');
  await expect(shows).not.toContainText('Birthday blues');
  await expect(galleries).toContainText('Linton & Kay Galleries');
  await expect(galleries.getByRole('link', { name: /299 Railway Road/ })).toBeVisible();
  const subiacoPin = page.locator('#map [title="Linton & Kay Galleries — Subiaco"]');
  await expect(subiacoPin.locator('.venue-pin--address')).toBeVisible();
  await search.fill('Subiaco');
  await subiacoPin.click();
  await expect(page.locator('#map .leaflet-popup')).toContainText('Street address pin');
  await expect(page.locator('#mappedCount')).toContainText('1 address pin');
  await search.clear();
  await page.getByRole('button', { name: 'show all pins' }).click();
  const bunburyPin = page.locator('#map [title="Bunbury Regional Art Gallery"]');
  await expect(bunburyPin).toBeVisible();
  await expect(bunburyPin.locator('.venue-pin--address')).toHaveCount(0);

  await area.selectOption('ACT');
  const graingerPin = page.locator('#map [title="Grainger Gallery"]');
  await expect(graingerPin).toBeVisible();
  await expect(graingerPin.locator('.venue-pin--address')).toHaveCount(0);
  await expect(page.locator('#mappedCount')).toContainText('1 building pin');

  await area.selectOption('NT');
  await expect(shows).toContainText('Holding Country');
  await expect(galleries).toContainText('Iltja Ntjarra Many Hands Art Centre');
  await search.fill('Outstation');
  await expect(shows).toContainText('No matching exhibition listings');
  await expect(galleries.getByRole('link', { name: 'Exhibition programme' })).toHaveAttribute(
    'href', 'https://outstationgallery.com.au/exhibitions/',
  );
  await expect(galleries).toContainText('7 Anchorage Court');

  await search.clear();
  await area.selectOption('');
  await expect(shows).toContainText('Birthday blues');
});

test('commercial gallery search finds regional shows and venues between exhibitions', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-12-12T02:00:00Z'));
  await page.goto('/');
  const area = page.getByLabel('state or territory');
  const search = page.getByRole('searchbox', { name: 'search exhibitions and galleries' });
  const galleries = page.locator('#galleryList');
  const shows = page.locator('#resultsList');

  await area.selectOption('WA');
  await search.fill('Yallingup');
  await expect(shows).toContainText('Roslyn Hamdorf and Toni Salmon');
  await expect(galleries.getByRole('link', { name: /Gunyulgup Valley Drive/ })).toBeVisible();

  await area.selectOption('QLD');
  await search.fill('Mitchell Fine Art');
  await expect(shows).toContainText('Picnic at Black and White Mountain');
  await expect(galleries.getByRole('link', { name: /86 Arthur Street/ })).toBeVisible();

  await area.selectOption('SA');
  await search.fill('BMG Art');
  await expect(page.locator('#resultCount')).toHaveText('0');
  await expect(galleries.getByRole('link', { name: /55 Rundle Street/ })).toBeVisible();
  await expect(galleries.getByRole('link', { name: 'Exhibition programme' }))
    .toHaveAttribute('href', 'https://www.bmgart.com.au/');
});

test('national coverage maps verified gallery addresses and keeps unpinned galleries searchable', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-30T02:00:00Z'));
  await page.goto('/');
  const area = page.getByLabel('state or territory');
  const search = page.getByRole('searchbox', { name: 'search exhibitions and galleries' });
  const galleries = page.locator('#galleryList');

  await area.selectOption('SA');
  await search.fill('Seppeltsfield');
  await expect(page.locator('#event-jamfactory-barossa-nyuyuntja-2026')).toContainText('Nyuyuntja');
  await expect(galleries.getByRole('link', { name: /730 Seppeltsfield Road/ })).toBeVisible();
  await expect(page.locator('#map [title="JamFactory Barossa"] .venue-pin--address')).toBeVisible();

  await area.selectOption('WA');
  await search.fill('Yallingup');
  await expect(galleries.getByRole('link', { name: /3057 Caves Road/ })).toBeVisible();
  await expect(galleries.getByRole('link', { name: /Gunyulgup Valley Drive/ })).toBeVisible();
  const addressPin = page.locator('#map .leaflet-overlay-pane path.leaflet-interactive');
  await expect(page.locator('#map [title="Yallingup Galleries"]')).toHaveCount(0);
  await addressPin.click();
  const popup = page.locator('#map .leaflet-popup');
  await expect(popup).toContainText('Yallingup Aboriginal Art');
  await expect(popup).toContainText('Street address pin');
});

test('Tasmania and the ACT surface new public programmes at the right galleries', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-29T00:00:00Z'));
  await page.goto('/');
  const area = page.getByLabel('state or territory');
  const directory = page.locator('#galleryList');

  await area.selectOption('TAS');
  const royalPark = page.locator('[data-venue="qvmag-art-gallery-royal-park"]');
  await expect(royalPark).toContainText('Out of the Vault');
  await expect(royalPark).toContainText('Art in Conflict');
  await expect(royalPark).toContainText('A Practice of Becoming');
  await expect(royalPark).toContainText('Between the Details');
  await expect(directory.getByRole('link', { name: /2 Wellington Street/ })).toBeVisible();
  const royalParkPin = page.locator('#map [title="QVMAG — Art Gallery at Royal Park"]');
  await expect(royalParkPin.locator('.venue-pin--address')).toBeVisible();
  await expect(page.locator('[data-venue="contemporary-art-tasmania"]')).toContainText('696 hours');
  await openFromGroup(page, 'Hobart', 'Contemporary Art Tasmania');
  const catPin = page.locator('#map [title="Contemporary Art Tasmania"]');
  await expect(catPin.locator('.venue-pin')).toBeVisible();
  await expect(catPin.locator('.venue-pin--address')).toHaveCount(0);

  await area.selectOption('ACT');
  const cmag = page.locator('[data-venue="canberra-museum-and-gallery"]');
  await expect(cmag).toContainText('Two Heads');
  await expect(cmag).toContainText('Round and Round');
  await expect(directory.getByRole('link', { name: /London Circuit and Civic Square/ })).toBeVisible();
  await expect(royalPark).toHaveCount(0);
});

test('reviewed programme candidates appear under their gallery and link to official details', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-30T02:00:00Z'));
  await page.goto('/');
  const area = page.getByLabel('state or territory');
  const search = page.getByRole('searchbox', { name: 'search exhibitions and galleries' });

  await area.selectOption('QLD');
  await search.fill('HOTA Gallery');
  await expect(page.locator('[data-venue="hota-gallery"]')).toContainText('Energies 26');

  await area.selectOption('TAS');
  await search.fill('Nocturne');
  const show = page.locator('[data-venue="bett-gallery"] #event-bett-tim-georgeson-nocturne-2027');
  await expect(show).toContainText('Tim Georgeson: Nocturne');
  await show.getByRole('button', { name: 'details for Tim Georgeson: Nocturne' }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: /event source/ }))
    .toHaveAttribute('href', 'https://www.bettgallery.com.au/exhibitions/398-tim-georgeson-nocturne/');
});

test('Cairns exhibitions link to the building that hosts each show', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-29T00:00:00Z'));
  await page.goto('/');
  await page.getByLabel('state or territory').selectOption('QLD');
  await openFromGroup(page, 'Brisbane', 'Jan Murphy Gallery');
  await page.locator('#map .leaflet-popup-close-button').click();
  await expect(page.locator('#map .leaflet-popup')).toHaveCount(0);
  const janMurphyPin = page.locator('#map [title="Jan Murphy Gallery"]');
  await expect(janMurphyPin).toBeVisible();
  await expect(janMurphyPin.locator('.venue-pin--address')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'search exhibitions and galleries' }).fill('Cairns');

  const court = page.locator('[data-venue="cairns-art-gallery-court-house"]');
  const mulgrave = page.locator('[data-venue="cairns-art-gallery-mulgrave"]');
  const curators = page.locator('[data-venue="cairns-art-gallery-public-curators"]');
  await expect(court).toContainText('Double Vision');
  await expect(mulgrave).toContainText('Coral Futures');
  await expect(curators).toContainText('Marine Dreams');
  await expect(curators).toContainText('Compound eyes of tropical');
  const directory = page.locator('#galleryList');
  await expect(directory.getByRole('link', { name: /38 Abbott Street/ })).toBeVisible();
  await expect(directory.getByRole('link', { name: /51 Esplanade/ })).toBeVisible();
  await expect(directory.getByRole('link', { name: /Abbott and Shields Streets/ })).toBeVisible();
  const curatorsPin = page.locator('#map [title="Cairns Art Gallery — Public Curators Building"]');
  const courtPin = page.locator('#map [title="Cairns Art Gallery — Court House Building"]');
  const mulgravePin = page.locator('#map [title="Cairns Art Gallery — Mulgrave Building"]');
  const popup = page.locator('#map .leaflet-popup');
  await curatorsPin.click();
  await expect(popup).toContainText('Marine Dreams');
  await page.locator('#map .leaflet-popup-close-button').click();
  await expect(popup).toHaveCount(0);
  await courtPin.click();
  await expect(popup).toContainText('Double Vision');
  await page.locator('#map .leaflet-popup-close-button').click();
  await expect(popup).toHaveCount(0);
  await mulgravePin.click();
  await expect(popup).toContainText('Coral Futures');
});

test('an unpinned gallery search moves to its state and keeps the address usable', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-29T00:00:00Z'));
  const webSearches: string[] = [];
  await page.exposeFunction('recordWebSearch', (url: string) => webSearches.push(url));
  await page.addInitScript(() => {
    window.open = url => {
      void (window as unknown as { recordWebSearch(url: string): Promise<void> }).recordWebSearch(String(url));
      return null;
    };
  });
  await page.goto('/');

  await expect(page.locator('#map .known-place-marker').first()).toBeAttached();
  await page.getByLabel('state or territory').selectOption('WA');
  await expect(page.locator('#map .known-place-marker')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'search exhibitions and galleries' }).fill('Australian Print Workshop');
  await page.getByLabel('state or territory').selectOption('VIC');
  await expect.poll(() => page.evaluate(() => {
    const { west, east } = window.hangaboutSeeMap!.bounds();
    return east - west;
  })).toBeGreaterThan(9);
  await expect(page.locator('#map .venue-pin')).toHaveCount(0);
  await expect(page.locator('#status')).toContainText('listed by street address');
  await expect(page.locator('#galleryList').getByRole('link', { name: /210 Gertrude Street/ })).toBeVisible();
  await expect(page.locator('#resultsList')).toContainText('45 Years in Print');

  await page.getByRole('button', { name: 'search this area' }).click();
  await expect(page.locator('#webSuburb')).toHaveText('Victoria');
  await page.getByRole('button', { name: 'show all areas' }).click();
  await expect(page.locator('#resultsList')).toContainText('45 Years in Print');
  await expect(page.locator('#webSuburb')).toHaveText('Victoria');

  await page.locator('[data-web="galleries"]').click();
  await expect.poll(() => webSearches.map(url => new URL(url).searchParams.get('q')))
    .toEqual([expect.stringContaining('"Victoria"')]);
});

test('a manually reviewed programme link works without a current exhibition', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2027-02-20T00:00:00Z'));
  await page.goto('/');
  await page.locator('#searchInput').fill('Flinders Lane Gallery');

  await expect(page.locator('#resultCount')).toHaveText('0');
  const link = page.locator('#galleryList').getByRole('link', { name: 'Exhibition programme' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://flg.com.au/pages/exhibitions');
});

test('a regional Victorian gallery shows its street address pin', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-12-22T00:00:00Z'));
  await page.goto('/');
  await page.getByLabel('state or territory').selectOption('VIC');
  await page.locator('#searchInput').fill('Gippsland Art Gallery');

  const pin = page.locator('#map [title="Gippsland Art Gallery"]');
  await expect(pin.locator('.venue-pin--address')).toBeVisible();
  await pin.click();
  await expect(page.locator('#map .leaflet-popup')).toContainText('Street address pin');
});
