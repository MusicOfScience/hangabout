# Hangabout development handover

Verified 2026-09-23. Treat this as dated evidence and recheck Git, PRs and workflows when resuming.

## Hand check of unconfirmed shows and talks, 29 December 2026

- The 29 December daily run could not confirm 69 listings: 57 shows and 12 talks. Each was read by eye on the venue's own page, through a fetch or a browser, because the checker's requests are refused or the page needs scripts.
- 58 are unchanged and now carry `lastVerified` 2026-12-29. Shows stay listed to 26 January 2027 and talks to 12 January 2027. Most of these sites still refuse the checker, so they need another hand check before then.
- 4 changed dates. Goulburn's *The Blue Highway* and *Open Road* now close 13 February 2027, and QVMAG's *Out of the Vault* closes 7 February 2027. Gallerysmith's *River Ballads* moved to 25 March to 17 April 2027.
- 2 removed. Beinart's Wrenn solo show is no longer on the gallery's programme, and its 7 to 28 February slot now lists four other shows. `pgav-castlemaine-art-museum-judith-van-heeren-moon-obscure-2026` duplicated `castlemaine-art-museum-moon-obscure-2026`.
- Bass Coast's Contempora 1 and 2 now have `sourceTitle`, so the checker can find them on the page.
- 5 not confirmed and left as they were. APW's *IMPRESSIONS* page gives only "From Friday 6 November 2026", so the February close can't be checked. Central Goldfields still prints the Jayne Newgreen talk as "Saturday 17 January 2027", which is a Sunday. Ararat (robots denial) and two Bunbury shows (city terms) were not opened, as `source-policy.json` rules out automated access.

## Shows recheck, 23 December 2026

- Shows leave the site 28 days after `lastVerified`. The recheck only accepted the saved `sourceDateText` word for word, so notes such as "(under '2027 Exhibitions')" or a gallery adding a weekday made it fail. It now also accepts the same start and end dates in any common format beside the title. For a show already open, "until" or "closes" with the right last day is enough. Changed dates and cancellations still preserve the record.
- On the 22 gallery sites tested, confirmed shows rose from 45 to 91 of 94. No show's `lastVerified` was changed by hand; the daily refresh advances them.
- The daily run now shows one warning naming every listing it could not confirm.

## Talks and events recheck, 23 December 2026

- Timed events leave the site 14 days after `lastVerified`, and nothing rechecked them, so 96 of 98 upcoming ones would have gone on 4 January 2027. The daily **scheduled source refresh** now rechecks `programme-events.json` too. To run it alone: `python3.13 scripts/reverify_programme.py --only timed` (add `--apply` to save).
- A talk is confirmed only when its first-party page shows its title, date and start time together. A contradictory weekday, year or finish time, or a cancellation notice, leaves the record untouched and names it in the log. `sourceTitle` holds the wording the page prints when our title is more descriptive.
- Result: 91 of 96 confirmed, 88 by the script and 3 read by eye because the page prints the date too loosely to match (Buxton's Chauka screening, Gertrude's 1pm artist talk, Firestation's Young Printmakers opening). Those 3 need reading again by 6 January.
- Not confirmed: Central Goldfields' Jayne Newgreen talk (page says Saturday 17 January 2027, which is a Sunday), MUMA's Karla Dickens opening (site refuses automated checks), two Castlemaine cyanotype workshops (automation not allowed by `source-policy.json`) and The Substation's Public Relations opening (not reachable from the checking machine).
- Corrected the finish time of NGV's Queer Reflections talk to 1pm and removed two duplicate MPRG workshop records.
- robots.txt is now requested with Hangabout's own user agent. Python's default agent was refused by some sites, which the checker read as "disallow everything". This applies to exhibitions as well.

## Victorian gallery address pins, 22 December 2026

- 43 of the 56 galleries added on 20 December now have street-address pins from Geoscience Australia National Address Points, each linked to its persistent address ID. Their addresses were rechecked on first-party pages on 22 December. Most are frontage setbacks, so large sites such as Montsalvat, McClelland and Old Quad are pinned at their registered address, which can be away from the gallery door. Stockroom now carries its published number, 98 Piper Street.
- Published number has no confident match: East Gippsland (no 2 Nicholson Street record), Off the Kerb (66 and 66A Johnston Street are registered, 66B is not) and STATION (only a street-level point).
- Published address does not fix one point: ACMI and Koorie Heritage Trust (Federation Square has several differing points), RMIT Design Hub Gallery and Post Office Gallery (corner address, no named record), Mornington Peninsula Regional Gallery (no street number) and MADA Gallery (the campus address covers the whole precinct).
- Address page not readable on 22 December: City Gallery (site under maintenance), PCA Gallery (blocked automated access), The Potter Museum of Art (no street address in the page text) and La Trobe Art Institute (the browser needs the owner's go-ahead for the site). National Address Points has records for 110 Swanston Street, 152 Sturt Street, the Ian Potter Museum building at 815 Swanston Street and 113-121 View Street, so these four need only an address check.
- Corrected the Flinders Lane Gallery and Stephen McLaughlan Gallery pins, which sat about 200 m too far east. Both galleries publish 37 Swanston Street, so they now share the CAVES address record for the Nicholas Building.

## Artist opportunities refresh, 21 December 2026

- Opportunities looked empty because records had aged past their freshness limit, and the daily refresh could not propose updates while draft PR #55 stayed open. The workflow now replaces an older automated proposal; the empty default view explains how many listings await a check.
- Rechecked all 17 records and added 22 first-party-verified records via 19 new seed sources. Seed records go overdue around 18 January 2027 unless rechecked by hand.
- Coverage pass the same day added 25 records (WA, Tasmania, Victorian councils, international). See [coverage check](ARTIST_OPPORTUNITIES.md#coverage-check-21-december-2026). See [Artist Opportunities](ARTIST_OPPORTUNITIES.md#refresh-21-december-2026).

## Victorian gallery sweep, 20 December 2026

- Built a Victorian venue universe from the Art Almanac gallery index, the PGAV member list and a Melbourne ARI list (manual gap finding only, as `sources/source-policy.json` allows), then checked each candidate on its own website. Every added fact has a first-party `sourceUrl`; exhibitions and timed events carry `sourceDateText`.
- Added 56 Victorian venues to `venues-current.json`: 19 commercial, 10 council, 9 independent, 6 university, 4 First Nations-led, 3 specialist (PCA Gallery, MAGNET Galleries, The Dax Centre), 2 artist-run (Seventh, CAVES), ACMI, State Library Victoria and Platform Arts. 49 have hours checked on the venue's own site; 15 carry dated summer closures. None has a pin yet.
- Added 138 current or upcoming exhibitions to `events-current-coverage.json` and 99 timed events (talks, workshops, tours, openings, screenings) to `programme-events.json`, across new and existing venues including NGV, ACCA, Heide, Geelong, Castlemaine, Firestation and Australian Print Workshop. Added `talk` and `up-late` to `ProgrammeEventType`, since the data already used `up-late`.
- Rechecked the last 10 Victorian venues past their 90-day review. Glen Eira, Bus Projects and Heide now have first-party verified hours. Glen Eira and Charles Nodrum no longer cite Art Almanac for hours; Charles Nodrum's own site publishes none, so its hours are marked unverified. Craft Victoria's hours are December holiday hours and stay unverified. BLINDSIDE says it is closed with no reopening date. Sullivan+Strumpf and Bayside were left unchanged because only undated cached copies of their pages could be read.
- Some pages print a day and month without a year. Where the weekday or the page's own year heading fixes the year, the record keeps the printed text in `sourceDateText` (Glen Eira, Frankston, Platform Arts, NGV January–March events, West Space, Heide's 28 February workshop). Records were dropped where the weekday contradicts the date (an APW monoprint class) or two pages disagree (the VAS Christmas Salon).
- Not added: Trocadero, Port Jackson Press and arcYinnar (sites did not load); Rearview, Negative Press, MACE, Qdos and Queenscliff Gallery & Workshop (no official site found); Tinning Street (domain now unrelated) and Testing Grounds (site stale since 2021); c3, Hatch, Tacit and Chapter House Lane (closed); CCP (no space since 2024; its current show is listed at Bunjil Place); Anna Schwartz Projects, Langford120, James Makin and Murray White Room (no public gallery hours); Colour Factory (conflicting evidence on whether it still exhibits). Arts Centre Melbourne and MAPh pages could not be read by the checker and need a browser check.
- Leads for a next pass: Art Gallery 275 (Ivanhoe), Artrise and Gee Lee-Wik Doleen Gallery (Hume), and the 13 new venues still without a pin (see the 22 December entry).

## Victorian hours recheck and regional ingestion, 19 December 2026

- Rechecked opening hours for 42 Melbourne and regional venues against first-party pages; each record now carries `hoursSourceUrl` and `lastVerified: 2026-12-19`. Whitehorse Art Gallery and The Substation are set to `hoursVerified: false` with a `hoursNote`, because their published hours could not be confirmed.
- New optional `closures` field on venues: a list of `{start, end, sourceUrl, quote}` for published summer or other breaks. `validate_data_v2.py` checks its shape and that start is not after end. `isVenueClosedForBreak()` gates open now and open today, the status note counts shows hidden by a break, and venue cards show "closed for a break · reopens D Mon" during a break or within 14 days of one. A contract test covers both edges of a closure.
- Promoted 17 PGAV regional and outer-metro galleries from known places into `venues-current.json` (Ballarat via its Backspace Gallery at 43 Mair Street with hours unverified, Swan Hill, Benalla pop-up, Bendigo with no hours while it is closed, Geelong, Hamilton, Horsham, Hyphen Wodonga, Mildura, Shepparton, Wangaratta, Warrnambool, WAMA, Walker Street, Bunjil Place, Burrinja, Berninneit). None has exact coordinates yet, so they stay on the map as locality-level known-place markers.
- Appended 121 official-source exhibitions to `events-current-coverage.json`, each with `sourceDateText`. Corrected the Flinders Lane Gallery "Sunflowers Under Starlight" start date to 2027-01-19.
- Left out on purpose: Sullivan+Strumpf and Charles Nodrum (pages did not load); Bayside (only a stale cache was readable); Bus Projects (second address ambiguous); Blindside and Kings (closed with no reopening date, hours left stale); Australian Galleries shows whose space was not stated; shows whose titles, artists, location or dates could not be confirmed on the first-party page (several Ballarat, Benalla, Geelong, SAM, Gallery Unbound, Mildura and West Space items).
- Freshness audit after this change: 48 records overdue, down from 87. The remainder is mostly studio and opportunity records and venues whose pages could not be read.
## Location, map fit and studio vacancies, 19 December 2026

**Location.** The app only asks for location from a button press, but browsers (Safari above all) often forget a site's permission between visits, so people were asked again on every open. A shared position is now kept on the device only, rounded to about 100 m, for 12 hours, and a return visit sorts by distance from it without a prompt. "Not now" is remembered too. After 12 hours the position is dropped, and it is refreshed silently only when the browser reports that permission is already granted.

**Map fit.** With no state chosen, the pins button fits the venues and known places within 60 km of the person, or of Melbourne when no location is shared (at least the nearest six). Its label says which: **pins near me** or **Melbourne pins**. Choosing **all Australia** in the state menu still fits the whole catalogue, and **show all pins** inside a state behaves as before.

**Studio vacancies.** "Advertised vacancies" matched only listings whose text began "available now", so River Studios ("available") and the Abbotsford Convent studio ("advertised as available immediately") were left out while their cards read as available. The filter now follows the vacancy record's structured status, excludes waiting lists, enquiry-only and occupied wording, and honours a future `availableFrom`. The data validator rejects an `advertised` status whose text describes a waiting list; Boyd School Studios' record had that contradiction and is now `waitlist`. Price searches now compare weekly and monthly rents on one monthly basis ("under $150 a week" previously dropped every monthly-priced studio). The scheduled refresh clears an old `availableFrom` once the source's wording no longer carries a date.

Open design question: a successful studio refresh that sees the availability but not the price still advances the vacancy's `lastVerified` and keeps the previous price (asserted by `test_successful_refresh_updates_only_explicit_observations`). Per-field verification dates would make the price's age visible.

## Opening-hours claims, dates and counts, 19 December 2026

**Open now** and **open today** no longer answer from weekly hours on Australian public holidays. Weekly hours never describe holiday trading, so Christmas Day, Boxing Day, New Year's Day, Australia Day, the Easter weekend, Anzac Day and weekend substitute days now count as unknown. The set is deliberately broad: an extra day degrades a claim to unknown, while a missing day would invent one. State-only holidays such as the King's Birthday are not yet modelled.

When either filter leaves current shows out, the status line now says why: a public holiday, venue hours past their 90-day recheck, or no published hours. On 19 December 2026 only 13 of the 43 venues with verified hours were inside the 90-day window, so these filters left most current shows out without explanation.

Date ranges that are not wholly in the reader's current year now name the year, so a February show read in December no longer appears as "5 Feb — 27 Feb". The footer's listing count now excludes ended shows that are still within the verification window (it read 83 when 60 were current or upcoming). The development dependencies are pinned to the locked major versions instead of `latest`, so a fresh `npm install` cannot move TypeScript or Vite to a new major release.

The venue-hours recheck queue itself is unchanged: 49 venue records were past the 90-day review on 19 December. Reverifying them against first-party pages is the data task that restores these filters.

## Visit planning and openings, 30 November 2026

The state filter now applies to timed events as well as exhibition listings. Exhibition details open directions to the published visitor address. Timed events show venue directions when they have no separate location note. The empty programme links to Art Guide Australia and offers Charles Lai's calendar in Victoria or the national view.

The reviewed batch adds MAGNT Darwin and its sourced street-address pin, five dated exhibitions, the confirmed SMALL! opening and MAGNT's Cyclone Tracy session. MAGNT's NATSIAA announcement gives a closing weekday that conflicts with the written date. Keep the show for review until a closing date can be confirmed.

Flinders Lane Gallery's three date ranges passed the automated source check. The fortyfivedownstairs page did not pass the robots check, and the MAGNT date text was absent from the HTML read by the checker. Those listings retain their manual verification dates.

## Reviewed exhibition candidates, 30 November 2026

The hosted discovery report from PR #68 led to eight verified additions, four at HOTA Gallery and four at Bett Gallery. Ten Boom Gallery links led to past exhibitions and its two upcoming shows were already listed. The existing STRAITJACKET Summer Salon now links directly to its exhibition page. Two Bett Gallery entries for April appeared on the live index without dedicated details and await further review.

## First-party programme monitoring batch, 30 November 2026

Boom Gallery, STRAITJACKET, HOTA Gallery and Bett Gallery now contribute candidate links to scheduled programme discovery. Bett uses its upcoming index. Boom puts newer shows first, so the review keeps its first 12 distinct exhibition links and reports how many additional links were omitted. HOTA's ticket and quiet-hour links and Bett's navigation pages are excluded. Candidate links still require an editorial check of dates and location before publication.

Belco Arts returned HTTP 403. Jan Murphy Gallery, Roslyn Oxley9, Outstation Gallery and The Riddoch did not pass the robots check. Art Collective WA's terms restrict reuse of site content. These programmes remain available via their existing manual links.

[PR #68](https://github.com/MusicOfScience/hangabout/pull/68) merged at `2fe73a5`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46293691943) passed, and the public bundle contains the new Bett Gallery forthcoming index.

## National gallery address-pin batch, 30 November 2026

Eleven of the 14 galleries added in PRs #65 and #66 now have street-address pins supported by Geoscience Australia National Address Points. These coordinates represent property centroids or setbacks. The coordinate records preserve the registered address ranges and locality variants for Despard Gallery and Mbantua Gallery, and the published shop number for Mason Gallery.

Yallingup Galleries has a published corner address. HOTA Gallery's address point represents the larger precinct. Art Collective WA has two different property points for its street address and no matching unit point. All three stay searchable with visitor address links. The catalogue now has 68 mapped venues, including 22 street-address pins.

[PR #67](https://github.com/MusicOfScience/hangabout/pull/67) merged at `e4998bc`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46292912461) passed, and the public bundle includes the 11 address pins.

## National gallery coverage batch, 30 November 2026

One review adds 11 first-party-verified venues across all eight jurisdictions and 10 dated exhibitions. The additions include six commercial galleries, an artist-run gallery and four public or independent arts organisations. Mason Gallery, Mbantua Gallery and Yallingup Aboriginal Art have visitor listings while their next dated programmes await evidence. Yallingup Aboriginal Art and Yallingup Galleries have distinct visitor addresses. Beaver Galleries was excluded after its own site confirmed permanent closure.

The strict census reports 89 galleries and 39 venues with recently verified current or upcoming exhibitions. The new venues have sourced visitor address links. Gallery pins await coordinate verification.

[PR #66](https://github.com/MusicOfScience/hangabout/pull/66) merged at `6647660`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46292149102) passed, and the public bundle contains all 11 gallery additions and 10 exhibitions.

## Commercial galleries in WA, SA and Queensland, 30 November 2026

See Art adds Yallingup Galleries in regional WA, BMG Art's exhibition venue at Mezzanine 55 in Kent Town and Mitchell Fine Art in Fortitude Valley. Yallingup's Hamdorf and Salmon exhibition and Mitchell's Matthew Cheyne exhibition have published dates. BMG Art's latest published show had ended, so it appears in the gallery directory with its programme link. All three have sourced address links.

The two dated shows were reviewed against first-party pages. Both automated exhibition-page requests returned HTTP 429 on the initial check. The programme links remain manually reviewed, and the scheduled recheck preserves the manual verification dates on fetch failures.

[PR #65](https://github.com/MusicOfScience/hangabout/pull/65) merged at `0dd509d`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46291159428) passed, and the public bundle includes all three galleries and both exhibitions.

## Exhibition date verification, 30 November 2026

The canonical exhibition recheck now requires published date text as well as the title. Of eight current or upcoming listings without saved date evidence, seven were verified against their official pages. Two Linden New Art listings now link directly to the exhibitions. The [Australian Print Workshop project page](https://www.australianprintworkshop.com/projects/special-projects/impressions-45-years-print) confirms the start of *IMPRESSIONS: 45 Years in Print*. Its existing February 2027 closing month remains pending confirmation and the previous verification date is preserved.

[PR #64](https://github.com/MusicOfScience/hangabout/pull/64) merged at `8b17485`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46288166423) passed, and both dedicated Linden exhibition links are present in the public bundle.

## Cairns and Royal Park discovery review, 30 November 2026

Reviewed the [hosted candidate links](https://github.com/MusicOfScience/hangabout/actions/runs/46286026796) from PR #62. Six exhibitions have published dates and a confirmed venue. Three Cairns shows are at the newly indexed Public Curators Building, whose coordinates come from the council visitor map. Three exhibitions belong to QVMAG's existing Royal Park gallery in Launceston.

*re/JOY* and *Awakening Histories* were deferred because the current exhibition pages did not identify one of the three Cairns buildings for the show. Undated permanent displays at Royal Park remain available through its programme link.

[PR #63](https://github.com/MusicOfScience/hangabout/pull/63) merged at `f544bf0`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46286931757) passed. The public bundle includes *Marine Dreams: Collection in Focus*, *A Practice of Becoming* and the Public Curators Building.

## National programme source review, 30 November 2026

The Cairns Art Gallery and QVMAG Royal Park indexes now supply candidate exhibition links to the discovery queue. Cairns uses one shared programme for its buildings, so confirm the specific building before promoting a show. The discovery parser resolves relative links against the page's HTML base while enforcing the registered host.

MUMA's *Long time coming, not finished yet* and the Australian Tapestry Workshop's Kate Derum and Irene Davies Awards are back in See Art after first-party date checks. The ATW exhibition page and current index agree on 28 October 2026 to 23 January 2027. The September finalists announcement and catalogue carried the earlier dates. The stable exhibition IDs are preserved. The robots-aware check verified ATW and skipped MUMA's dedicated page. Canberra Museum and Gallery, Contemporary Art Tasmania and Bunbury remain manual for discovery. Bunbury's host is also excluded from automatic reverification under the city's published terms.

[PR #62](https://github.com/MusicOfScience/hangabout/pull/62) merged at `6e3afe9`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46286369796) passed and the public bundle includes the restored exhibitions and corrected ATW closing date.

## Tasmania and ACT public programmes, 29 November 2026

The catalogue adds QVMAG's Royal Park gallery in Launceston, Contemporary Art Tasmania in North Hobart and Canberra Museum and Gallery. Six dated shows were checked against official pages. Launceston's shows link to Royal Park, and its National Address Points match is labelled as an address pin. Contemporary Art Tasmania has a building pin from its visitor map. Canberra Museum and Gallery has an official address link while a building pin awaits verification.

The coverage census now reports three Tasmanian venues and two ACT venues, each with at least one recently verified current or upcoming show. Programme links were reviewed manually.

[PR #61](https://github.com/MusicOfScience/hangabout/pull/61) merged at `fde6813`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46259246421) passed. The public bundle includes the Royal Park and Contemporary Art Tasmania listings and the Canberra Museum and Gallery exhibitions. The [hosted census](https://github.com/MusicOfScience/hangabout/actions/runs/46258795895) confirmed 74 venues.

## Gallery visitor-map verification, 29 November 2026

The visitor maps published by Jan Murphy Gallery, the City of Bunbury and Cairns Regional Council supplied building pins for the three open cases from the national address review. The coordinate overlay retains their first-party source pages. The two Cairns exhibition buildings are mapped separately and the map can zoom in far enough to select each pin. This batch brings the catalogue to 54 mapped venues out of 71.

[PR #60](https://github.com/MusicOfScience/hangabout/pull/60) merged at `4dc1727`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46258370770) passed and the public bundle includes all three verified building pins.

## Verified national gallery pins, 29 November 2026

National Address Points matched eleven published visitor addresses. Grainger Gallery's unit has a building centroid. Ten other records use property centroids or frontage setbacks and are shown as street address pins. With this batch, all eight states and territories gained a gallery pin. The address review deferred Jan Murphy Gallery, Bunbury Regional Art Gallery and Cairns Court House for first-party map review. [Source and review rules](LOCAL_DEVELOPMENT.md#regional-gallery-coverage)

[PR #59](https://github.com/MusicOfScience/hangabout/pull/59) merged at `e59bfb1`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46257758740) passed, and the public bundle includes the address pin label and the verified Grainger Gallery and Linton & Kay coordinates.

## National map navigation, 29 November 2026

The selected state or territory controls the map's fallback view when matching galleries lack verified pins. The gallery directory retains address links, and the map's additional web searches use the selected jurisdiction until a user moves the map. Cached gallery pins respect the selected state. The map extents are bundled from ABS data. [Source and licence](LOCAL_DEVELOPMENT.md#regional-gallery-coverage)

[PR #58](https://github.com/MusicOfScience/hangabout/pull/58) merged at `ddcba50`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46256856287) passed. The public bundle includes the state fallback extents and the area reset used by the map and web search controls.

## Regional gallery programmes, 29 November 2026

The follow-up adds six regional venues in QLD, WA, SA and the NT and seven exhibitions verified on official pages. Cairns Art Gallery's Court House and Mulgrave records keep each show with its own building and address. The council's documented Mulgrave coordinates support a building pin. Iltja Ntjarra Many Hands Art Centre, an Aboriginal-owned gallery in Alice Springs, has a visitor link and an official events page. Its regional venue record can be found independently of the exhibition list.

The catalogue now has 71 galleries. The coverage census counts at least one recently verified exhibition in every state and territory as of 29 November. This batch uses manually reviewed programme links.

[PR #57](https://github.com/MusicOfScience/hangabout/pull/57) merged at `65f5068`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46256254631) passed and the public bundle included both Cairns venues and the Alice Springs gallery and exhibition records. The [hosted coverage census](https://github.com/MusicOfScience/hangabout/actions/runs/46256039842) confirmed 71 venues.

## First national commercial gallery batch, 29 November 2026

See Art can filter the exhibition list and gallery directory by state or territory. The directory links to gallery programmes and verified street addresses. Ten reviewed commercial galleries bring the directory to 65 venues across all eight jurisdictions, including new regional listings in Robertson and Bendigo. Nine dated exhibitions were checked on first-party pages.

Roslyn Oxley9 has a building pin from the gallery’s visitor map link. Other new galleries appear with their address links while building pins await verification. The new programme links are manually reviewed. The coverage census now reports venues, programme links and recently verified shows for each state and territory. Use that report to prioritise gaps in regional, First Nations-led, artist-run and public gallery coverage as well as commercial coverage.

[PR #56](https://github.com/MusicOfScience/hangabout/pull/56) merged at `2b67faf`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/46255621468) passed and the public bundle included the state and territory filter and new gallery and exhibition records. The [hosted census](https://github.com/MusicOfScience/hangabout/actions/runs/46255244389) reported 65 venues across all eight jurisdictions.

## Artist Opportunities, 25 November 2026

[PR #46](https://github.com/MusicOfScience/hangabout/pull/46) merged at `aeceb9f`. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/45409943782) passed and the public Opportunities view and a detail deep link were verified. A [check-only run on main](https://github.com/MusicOfScience/hangabout/actions/runs/45410119513) confirmed eight records from all five launch sources with an empty patch.

[PR #47](https://github.com/MusicOfScience/hangabout/pull/47) merged at `7dd3deb` with the Ramsay Art Prize and two Gottlieb Foundation programmes. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/45413144266) passed, the public prize page displayed its AUD 50 entry fee and official terms, and the [check-only run](https://github.com/MusicOfScience/hangabout/actions/runs/45413277587) reproduced all 11 records with an empty patch.

[PR #48](https://github.com/MusicOfScience/hangabout/pull/48) merged at `302e6cc` with Createability. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/45417622528) passed and the public detail displayed employment paid by the host and the links to the official guidelines and application. A [check-only refresh on main](https://github.com/MusicOfScience/hangabout/actions/runs/45417798871) reproduced the 12 records with an empty patch. Touring Queensland remains a registry lead after the hosted runner received HTTP 403 for its robots file.

[PR #50](https://github.com/MusicOfScience/hangabout/pull/50) and [PR #51](https://github.com/MusicOfScience/hangabout/pull/51) merged and the [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/45438918881) passed at `e216193`. The public Gunyah detail retains its fee and shows overdue verification. The [check-only refresh on main](https://github.com/MusicOfScience/hangabout/actions/runs/45439151808) reproduced 13 records from ten monitored programmes with an empty patch. PR checks now require successful hosted results for new and edited monitored registry entries.

[PR #52](https://github.com/MusicOfScience/hangabout/pull/52) added On the Move discovery and the first verified lead, Emmanuel College. The [Pages release](https://github.com/MusicOfScience/hangabout/actions/runs/45483406024) passed at `f011a2d`. The public detail displayed the stipend, deadline and official application link. The [main check](https://github.com/MusicOfScience/hangabout/actions/runs/45483690619) reproduced 14 monitored records and 26 directory leads with an empty patch.

The regional coverage follow-up adds Country Arts SA's announced Regional Arts Fund Project Grants round. The ACT grant remains under review in [draft PR #53](https://github.com/MusicOfScience/hangabout/pull/53) because both ACT Government sites returned hosted robots errors. See [Artist Opportunities](ARTIST_OPPORTUNITIES.md) for evidence, source cadence and review steps.

## Verified venue refresh pilot, 23 November 2026

The weekly GitHub workflow checks NERAM’s official structured address and pin. Verified changes within Armidale produce a draft PR with the source observation and patch. The manual workflow is a check-only run. The current first-party response agrees with Hangabout’s address and coordinates. See [local development](LOCAL_DEVELOPMENT.md#verified-venue-changes) for commands and GitHub review steps.

## Scheduled gallery directory review, 23 November 2026

The daily [source discovery workflow](https://github.com/MusicOfScience/hangabout/actions/workflows/source-discovery.yml) compares its Wikidata result with the gallery directory and discovery cache. Its job summary and JSON artifact surface candidate matches, overdue venue records and monitored programme indexes that failed or returned zero links. Review new premises and changes through the normal feature-branch workflow using first-party evidence. The separate scheduled source refresh continues publishing the supported exhibition and studio fields. See [local development](LOCAL_DEVELOPMENT.md#regional-gallery-coverage) for reproduction.

## Melbourne gallery programme links, 23 November 2026

Reviewed first-party programme links for Flinders Lane Gallery, Australian Galleries, Niagara Galleries, Scott Livesey Galleries, Vivien Anderson Gallery, Stephen McLaughlan Gallery, cbOne Gallery and Bus Projects. The gallery directory and gallery-only map pins use the links. Bus Projects publishes its exhibition listings on its homepage. The review verified programme destinations for visitor navigation and manual follow-up.

With these links, 11 of 15 Melbourne commercial and artist-run venues in the census have an official programme page, up from 3. Australian Galleries’ Melbourne exhibition filter serves the main gallery record. The separate Stock Rooms record keeps its venue website. No programme link was confirmed for Lynne Alexander Art Gallery, Sullivan+Strumpf or William Mora Galleries in this review.

The regional gallery pilot merged in [PR #42](https://github.com/MusicOfScience/hangabout/pull/42). Its [Pages deployment](https://github.com/MusicOfScience/hangabout/actions/runs/45023290718) passed at merge commit `8104878`.

## Regional gallery pilot, 22 November 2026

Four regional venue records and seven exhibition records cover Goulburn, Armidale, Castlemaine, Ararat and two existing Melbourne venues (Charles Nodrum Gallery and BLINDSIDE). The directory remains searchable after a show ends. NSW building pins use the galleries’ own published locations; the two Victorian regional markers retain locality precision and their existing identifiers.

The live candidate smoke test returned 150 distinct Wikidata items. Goulburn’s index returned 9 candidate links and NERAM’s returned 12. The dated offline census counted 2/2/2 in regional Victoria, 2/2/2 in regional NSW and 15/3/2 among Melbourne commercial and artist-run venues (identified / official programme page / recently verified current or upcoming show). These are catalogue counts, not estimates of all galleries in those areas. Manual checks remain due for the Victorian pilot venues; expand programme links for the Melbourne sample next. See the regional gallery section in [local development](LOCAL_DEVELOPMENT.md) for reproducible commands.

## Deployment review, 22 November 2026

The public Pages release from main `a5973bc` showed 20 exhibitions across 11 venues and no verified timed events for the next seven days. The live link to Margaret Ackland’s *Reflections* opened the explorer without identifying the past exhibition. The review branch resolves shared links against the complete exhibition archive while keeping the list and map on their existing freshness and date rules. Empty timed searches link to the exhibition results.

The 22 November freshness audit queued 4 exhibitions, 24 studios/opportunities, 5 workspaces/finders and 41 venues for source review. Re-run the audit for current figures. This navigation change does not refresh those records.

## National/studio data milestone (2026-09-24)

Feature branch `codex/national-studio-data` adds the next planned data stage without changing the signed-off layout or publishing unreviewed records. Studio resource IDs remain stable; `data/studio-vacancies.json` carries separate vacancy status, price, size, source and check metadata, and the loader projects the latest listing onto the existing cards while exposing `studioPremises` and `studioVacancies` in the dataset. Structured Make Art queries now understand practice/facility fields and price limits while unknown facts remain non-matches. National venue records support AU state/locality/region/timezone/coverage fields, and venue-local opening logic works across Australian zones.

The offline ingestion pilot (`scripts/ingest_fixtures.py`) emits deterministic candidates and check statuses from JSON/HTML fixtures, including deduplication, redirects and failure preservation. Interstate venue/event fixtures are validation-only and are deliberately not in the live catalogue. Real maintained data remains the existing Melbourne/Victoria catalogue; national source promotion is the next focused PR. On 2026-09-24, four Creative Spaces listings were rechecked against their current source pages and one newly listed Brunswick premises was added; the remaining vacancy records stay stale or uncertain.

## Release follow-up after the reliability PRs

Baseline: merged main `16fedff`; this branch `codex/release-freshness-deploy`.

- Gallery searches discard responses after map movement, clearing the area or showing all places. Failed request caches are evicted so the same area can be retried. An unavailable area-label service no longer suppresses successful gallery results; label fetches have a timeout.
- The studio “vacancies now” filter excludes availability older than its existing freshness limit. Stale listings remain discoverable, with availability labelled as previously listed, and no longer receive a vacancy ranking boost.
- Exhibition cards expose their checked date and warn when programme verification is overdue.
- `validate_freshness.py --report <path>` produces a source-linked recheck queue and warns without blocking the application build. `--strict` remains available for a deliberate data-maintenance gate. It does not fetch sources or update dates.
- Validation: 24 desktop/mobile browser regressions and 4 Python freshness tests pass; structural validators and typechecking pass. The source-linked queue now contains 19 event and 22 studio/opportunity records after six official programme pages were rechecked. See local-development instructions for generating the queue.

This is a reliability milestone, not completed national indexing or source re-verification. Next work remains genuine source checks followed by the fixture-driven ingestion pilot. The earlier setup evidence below is retained as history.

## Repository and authoritative baseline

- Absolute workspace: `/Users/hudson/Documents/GitHub/hangabout`.
- Origin: `https://github.com/MusicOfScience/hangabout.git`, a public repository with default branch `main`.
- Baseline after successful fetch: `16fedff` on both local main and origin/main.
- Setup branch: `chore/local-development-handover`, created from that baseline. At entry the only local change was the previously requested, untracked root `AGENTS.md`; it has been preserved and extended.
- Contents: Vite/TypeScript frontend, canonical JSON data, Python validators/discovery, Playwright tests, source policy, documentation and GitHub workflows. This is the existing checkout, not a nested clone or recreated application.

Recent main commits:

| Commit | Subject |
| --- | --- |
| `04472e2` | separate mobile studio map from search |
| `73efdc2` | repair mobile browser release gate |
| `1f58db2` | promote v2 to canonical live app |
| `0fd0390` | publish hidden-map flash fix |
| `91b46ad` | publish mobile make-art map fix |

Remote branches and all nine existing PRs were inspected. [PR #8](https://github.com/MusicOfScience/hangabout/pull/8), `agent/v2-rebuild`, remains open at `d88e0a7`, but its tree is identical to current main. Do not revive or merge it as a new baseline. Other historical PRs are merged, including [#7](https://github.com/MusicOfScience/hangabout/pull/7) for registry/first-party discovery and [#9](https://github.com/MusicOfScience/hangabout/pull/9) for the former parallel preview. Branch history differs because changes were consolidated; commit ancestry alone is not proof of missing code. No national-index implementation or separate national-work PR was found in the fetched refs or current code.

## App and deployment evidence

The canonical app is built from `src/` with Vite base `/hangabout/`. `public/v2/index.html` preserves query/hash targets when redirecting to the root. On the verification date, HTTP fetches of the public root and old v2 URL returned the application shell and that redirect respectively. [The last successful Pages run](https://github.com/MusicOfScience/hangabout/actions/runs/32953978862) built `04472e2` on 2026-08-26. This verifies shell/deployment evidence, not all current live interactions or source accuracy. No production deployment was performed during setup.

Historical handover reports deep-link, history, date, hidden-map fitting, mobile overlap, studio popup and search-area repairs. Current code and the regression suite support the deep-link/history/date/map claims. Do not interpret the seven existing test cases as exhaustive coverage: they do not directly exercise every live search-area race or external-service failure.

Merged catalogue counts, freshly measured rather than adopted as targets:

- 49 venues, with 36 effective exact/building pins after 14 coordinate overlays.
- 80 exhibitions: 53 official-source and 27 directory-source records.
- 29 make-art resources, including 18 studio premises and 5 opportunities.
- 20 cached known-art places, separate from verified exhibition coverage.
- 11 automated first-party indexes and 4 reference-only sources blocked from automation.

## Ingestion audit

There is a useful starting point, not a completed national backend. `scripts/discover_official.py` checks approved first-party indexes and emits candidate links; it does not add new galleries, parse verified exhibitions, persist HTTP caches or update live records. `src/live-discovery.ts` uses user-triggered OSM/Overpass candidates and Nominatim area labels, with in-memory caches. Those candidates do not establish a current programme.

The [latest inspected scheduled run](https://github.com/MusicOfScience/hangabout/actions/runs/35663539275), generated 2026-09-21T22:37:08Z, was green but its artifact showed 8/11 sources fetched, 3 skipped by robots and 2 successful fetches with zero links. It contained 910 candidate URLs, concentrated in KINGS (452) and Gertrude (419). This is neither 910 verified exhibitions nor a complete programme refresh. The run's exit status does not enforce per-source success.

No fresh live ingestion or factual re-verification was performed during setup. Catalogue dates and content are unchanged.

## Setup changes

- Preserve durable user instructions in root `AGENTS.md` and link the handover/development/plan documents.
- Record Node 22/Python 3.13 and npm 10; add the previously missing npm lockfile and use `npm ci` in PR/Pages workflows.
- Keep existing browser assertions, make their catalogue clock deterministic, and block external requests other than mocked tiles.
- The fixture clock starts at a repeatable date but advances normally so Leaflet pan animations finish. No application layout or catalogue change is included.
- Document exact local commands, network boundaries, honest freshness failures and a staged national plan. Update README links and mark the older Victoria-first staging guidance as historical.

See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) for commands and preview instructions, and [NATIONAL_DISCOVERY_PLAN.md](NATIONAL_DISCOVERY_PLAN.md) for the architecture proposal.

## Validation on 2026-09-23

Environment: macOS arm64, Node 22.23.2, npm 10.9.9, Python 3.13.5. Dependencies and browser runtimes are installed locally.

| Check | Result |
| --- | --- |
| Python tooling compilation | Pass |
| Data contract | Pass: 49 venues, 80 events, 28 resources |
| Coordinate provenance | Pass: 14 overlays, 36/49 effective exact/building pins |
| Source policy | Pass: 11 indexes, 4 reference-only sources |
| Known-place validator | Pass: 20 records |
| Real-date freshness | **Warning**: 19 current/upcoming events and 22 studio/opportunity records remain above the 14-day review target; strict audit still fails |
| Locked dependency installation | Pass, including cached `npm ci --offline` |
| Typecheck | Pass |
| Production build | Pass |
| Desktop/mobile browser suite | Pass: 24/24 (12 desktop Chromium, 12 mobile WebKit), 9.9 seconds |
| Lint | Not configured: `package.json` has no lint script or lint dependency |

Freshness is a data-maintenance warning, not an application-integrity release blocker. Workspace/finder and venue age limits pass. Do not alter verification dates or treat a warning as verification. The six updated events were checked against current official programme pages; the remaining records stay in the queue because their facts could not be re-established from an adequately current source during this pass. The app labels stale exhibitions and excludes stale records from current-vacancy filtering; the workflow uploads the queue and continues through typecheck, browser tests and build. Use the strict audit before a deliberate catalogue refresh or data publication.

The six source-backed updates were: Juncture Art Prize ([Linden New Art](https://www.lindenarts.org/juncture-art-prize/), 20 August–9 November 2026); `language to reach with` ([West Space](https://westspace.org.au/whats-on/), 22 August–24 October 2026); Views and Vistas of the Valley ([Incinerator Gallery](https://incineratorgallery.com.au/exhibition/views-and-vistas-of-the-valley/), 18 July–31 October 2026); Grassroots Never Dies, Worldwide ([The Substation](https://thesubstation.org.au/program/grassroots-never-dies-worldwide/), 21 May–27 September 2026); Ragnar Kjartansson: Mercy ([NGV](https://www.ngv.vic.gov.au/exhibition/ragnar-kjartansson-mercy/), 26 June–4 October 2026); and CARTIER ([NGV](https://www.ngv.vic.gov.au/exhibition/cartier/), 12 June–4 October 2026). The official pages agreed with the stored title and dates when checked on 2026-09-23.

Production-path local preview: `http://127.0.0.1:4174/hangabout/`. Restart commands are in LOCAL_DEVELOPMENT.md. The temporary dev server on 5173 was also verified and stopped.

## Workflows and release safety

- `validate.yml`: pull requests, pushes to main, and manual dispatch; read-only repository permission.
- `pages.yml`: pushes to main or manual dispatch; verifies/builds then deploys with Pages permissions. A feature-branch push and ordinary PR do not trigger it.
- `source-discovery.yml`: weekly schedule and manual dispatch, read-only, 14-day artifact retention. No automatic canonical-data update or publication.
- `source-refresh.yml`: daily schedule and manual dispatch. Permitted Creative Spaces vacancy pages are checked with robots/source-policy rules; successful explicit observations are proposed in an automation PR, while failed or ambiguous checks preserve last-good data. Gallery programme discovery remains the separate weekly artifact workflow; neither workflow publishes unverified galleries or exhibitions.

No structural validators or deployment permissions were relaxed. Freshness is now an artifact-backed warning in normal CI; `--strict` remains the deliberate data-maintenance gate. The owner reviews and merges PRs in GitHub; do not merge, auto-merge, push main or manually deploy.

## See-art map pins

`src/map-groups.ts` merges pins that would collide at the current zoom and names the group after its suburb, city or main town. Every number on the see-art map counts shows. Tapping a group lists its galleries under the map; choosing one zooms in and opens its details. Address-level pins look the same as building pins, and the distinction is stated in the pin's popup. On phones the map comes before "happening soon", using CSS order only.

## Next steps

1. Review the freshness artifact and resolve stale source-backed catalogue records. Expired opportunities need genuine review; unknown availability must remain unknown.
2. Extend the reviewed source-adapter pattern to additional authorised gallery and studio feeds, preserving last good data on failed checks; do not automatically publish candidates.
3. Add promoted interstate source coverage and static national search/shards only after review; studios remain inner/outer Melbourne.
4. Add explicit fixtures for live search-area refresh/races and failed-cache retry before expanding that surface. Retain existing desktop/mobile regressions and the editorial interface.
5. Expand maintained programmes and regional source coverage with visible coverage/freshness distinctions. Assess a separate hosted API only if measured requirements justify its cost.

For this branch's final commit use `git log -1 --oneline`; its own hash cannot be embedded in the same commit. The final task response records the pushed commit and PR URL.

## Publication authorization (resolved)

The setup commit was completed locally, but GitHub rejected the feature-branch push because the current OAuth credential has `repo`, `read:org` and `gist` scopes but lacks `workflow`. Updating the two workflow install commands requires that scope. Existing SSH access could not be verified because no trusted GitHub host key was available; no trust settings or credentials were changed. The owner subsequently approved the workflow scope and the setup branch was successfully pushed. The authentication blocker is resolved.

The recovery commands used for this branch are retained for reference:

```bash
gh auth refresh -h github.com -s workflow
git push -u origin chore/local-development-handover
gh pr create --base main --head chore/local-development-handover --title "Establish reproducible development and national discovery handover" --body-file docs/HANDOVER.md
```

This publishes the setup for review only. The catalogue freshness audit remains visible and strict mode remains available for deliberate data publication checks.
