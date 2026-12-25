# Artist Opportunities

Opportunities is the third navigation mode in Hangabout. It uses the existing Vite app, URL history, visual styles, GitHub Actions and GitHub Pages. See Art and Make Art retain their existing datasets and discovery behaviour. Opportunity deep links use `#opportunity-<id>` and work under the Pages base path. Filters run in the browser without accounts, tracking or disclosure of personal eligibility information.

## Launch coverage

The first-party checks on 25 November 2026 (Melbourne time) produced eight records from five public programmes across four independent funders. Seven records had full first-party verification at launch, and one had a confirmed future deadline with round details pending. Six supported an open-application status, one was forthcoming and one was archived.

| First-party programme | Launch records | Material evidence and gaps |
| --- | --- | --- |
| [Creative Australia Arts Projects](https://creative.gov.au/investments-opportunities/arts-projects-individuals-and-groups) | September 2026 archive, open March 2027 round and August 2027 announced deadline | Archived AUD 10,000–50,000 round and access-cost provisions. The March round is open. The Apply now link is a general login page, so the adapter reads open status from the funder's own status tag. [Its FAQ](https://creative.gov.au/investments-opportunities/application-process/faq) says closed programmes are marked closed and have no apply button. |
| [Music Australia professional development](https://creative.gov.au/investments-opportunities/music-australia-export-development-fund-international-professional-and-artistic-development) | December 2026 round | AUD 3,000–15,000 matched funding. Applicants need eligible cash funding equal to the grant request. |
| [Ian Potter Cultural Trust Emerging Artist Grants](https://www.ianpotterculturaltrust.org.au/opportunities/emerging-artist-grants/how-to-apply/) | Round 1, 2027 | Up to AUD 15,000 for eligible emerging artists, mainly for development overseas. The individual contribution has no published fixed amount. |
| [Wyndham City Arts Grants](https://www.wyndham.vic.gov.au/services/arts-culture/residencies-commissions-grants/2027-wyndham-arts-grants) | Creative Development, Skills Development and Presentation | Caps of AUD 3,000, 3,000 and 5,000. Development applicants must live in Wyndham. Presentation projects must take place there and can be proposed by artists who live outside the area. |
| [Pollock-Krasner Foundation Grant](https://www.pkf.org/how-to-apply/) | Rolling international application | Up to USD 50,000 for professional visual artists in the listed media. The funder welcomes worldwide applicants. |

At launch, the checked pages did not establish an application or participation fee for these records. Those fields stay unknown. Since 25 December 2026 the app labels them "No fee mentioned" and the "Free, or no fee mentioned" filter includes them. Only a published zero fee is labelled "Free". Caps are advertised award amounts. Participant contributions are shown independently. The amount filter requires a matching currency, so it never compares nominal AUD and USD values. Exchange-rate conversion is deferred pending a maintained, dated first-party rates source.

The launch registry had 40 entries, including the 38 requested organisations and directories, Wyndham City and Music Australia. The Australian Cultural Fund remains a reference-only fundraising platform.

## Prize and international coverage

Three first-party records extend the catalogue to 11 opportunities across eight programmes and six independent funders. Eight of the 42 registry entries now have active adapters. The other leads remain pending review.

| Programme | Verified result on 25 November 2026 |
| --- | --- |
| [Ramsay Art Prize](https://www.agsa.sa.gov.au/whats-on/ramsay-art-prize/) | AUD 100,000 acquisitive prize for eligible artists across Australia. The AUD 50 entry fee is separate from any winner expenses. Entries close at 5 pm Adelaide time on 11 December 2026. The gallery acquires the winning work and the artist retains copyright. The [entry terms](https://www.agsa.sa.gov.au/whats-on/ramsay-art-prize/ramsay-art-prize-2027-terms-and-conditions/) cover rights and the winner’s obligation to arrange legal advice at their own expense. |
| [Gottlieb Foundation Emergency Grant](https://www.gottliebfoundation.org/emergency-grant) | Rolling assistance of up to USD 15,000 for eligible artists working in painting, sculpture or printmaking who face a qualifying emergency. Awards are subject to the foundation’s annual budget. |
| [Gottlieb Foundation Individual Support Grant](https://www.gottliebfoundation.org/individual-support-grant-1) | Dated cycle for established visual artists in financial need. The 2027 deadline is 15 January at 11:59 pm US Eastern time. The award amount for this cycle is unpublished. |

The [Gottlieb funder FAQ](https://www.gottliebfoundation.org/isgrantfaq) confirms both the emergency and individual programmes accept international artists. The adapter checks the FAQ alongside the relevant programme page and the detail view links to the confirming page. The Ramsay adapter follows the current edition’s same-origin entry terms and quarantines observations if the award or fee disagrees with the programme page. Its deadline uses the Adelaide time zone, including the half-hour offset and daylight-saving changes.

## NSW access and professional development

The first-party Createability record extends the catalogue to 12 records. Nine of the 44 registry entries have active adapters.

The [Createability Internship](https://www.nsw.gov.au/grants-and-funding/2026-27-createability-internship) offers paid placements for eligible Deaf and Disabled artists and arts workers who have lived in NSW for the past 12 months. Host organisations employ and pay the interns. The guidelines leave the pay rate unpublished. Applications close at 2 pm Sydney time on 16 December 2026. The [programme index](https://www.nsw.gov.au/arts-and-culture/engage-nsw-arts-and-culture/creative-cultures-and-communities/createability) links to the current round and describes accessible application formats.

Createability shares Wyndham’s bounded discovery of dated first-party pages. The browser displays host-paid employment separately from grant amounts. Source facts are attributed to Create NSW, NSW Government. The official guidelines link opens separately under the [NSW Government linking policy](https://www.nsw.gov.au/nsw-government/about-website/copyright).

The [Touring Queensland Fund](https://www.arts.qld.gov.au/funding-opportunities/funding/touring-queensland-fund) remains a registry lead. The hosted runner received HTTP 403 for its robots file. The Western Australian Contemporary Music Fund pages disallow automated checks through robots directives and remain outside the active registry. Broader regional coverage and confirmed fees remain gaps.

## Residency coverage

[Down the Lane Artist Residency](https://www.culturefocus.com.au/down-the-lane-residency-2027) is a one-month Melbourne residency open to practising artists worldwide at the 25 November 2026 check. It includes return airfare, accommodation, workspace and an AUD 500 production budget. The AUD 50 application fee is non-refundable. The closing date is 20 December 2026. The cutoff time and participation fee are unpublished.

Down the Lane shares the bounded first-party round discovery used by Wyndham and Createability. Its date-only deadline uses the host’s local calendar and displays the unpublished cutoff. Applications are shown with status unknown on the closing date and closed on the following day. When a source publishes a participation fee, it appears on result cards alongside the application fee. Refundable deposits appear separately in the detail view.

[Gunyah](https://gunyah.blogspot.com/p/apply.html) appears with overdue verification in existing deep links and all-status browsing. Two GitHub runner checks received HTTP 404 from its robots file. Two later runs fetched it successfully before the source pause was merged.

## Directory discovery pilot

[On the Move's deadlines index](https://on-the-move.org/news/deadlines) supplies residency links for review. Its public HTML supplies the links and the robots file permits the path. No public feed or API was advertised there. The adapter checks that one index every seven days on schedule. The refresh artifact lists each unique lead and any catalogue IDs matched through explicitly reviewed discovery provenance. The directory's editorial criteria cover international mobility. Review each programme's eligibility, funding, fees and dates with its organiser before publishing.

The first extraction found 26 residency links. On the Move points to the [Emmanuel College residency programme](https://www.ecartistresidency.com/). The [college's application guidelines](https://www.ecartistresidency.com/apply) establish international eligibility, a USD 1,500 stipend, conditional travel and visa support up to USD 1,000, and supplied lodging. Artists cover materials, food, shipping and local transport. Application and participation fees are unpublished. The 2027 intake closes at 11:59 pm Boston time on 18 December 2026. The catalogue records the separate On the Move link as discovery provenance for this round.

The pilot brought the catalogue to 15 records, with 14 monitored by 11 first-party adapters. The directory report is a review queue. Candidate links enter the catalogue only after first-party verification and review.

## Regional South Australian project grants

[Country Arts SA](https://www.countryarts.org.au/available-grants/project-grants/) announces its next Regional Arts Fund Project Grants round for 1 February to 15 March 2027. Eligible activity can start from 1 July 2027. [Regional Arts Australia](https://regionalarts.com.au/regional-arts-fund/apply-to-the-raf) independently publishes the same dates. The round offers up to AUD 30,000 for arts activity that benefits regional or remote communities. Applicants need an eligible regional or remote South Australian base and an active ABN. Disability access, travel and materials can be eligible budget items.

The adapter publishes the dates as Adelaide calendar dates. The next round is forthcoming. The funder links to the general grant portal, so the round-specific application link, cutoff time and fees remain unconfirmed. Once the opening date arrives, the date announcement alone is insufficient to mark intake open. The catalogue now holds 16 records, with 15 monitored across 12 first-party adapters and one directory supplying discovery leads.

The ACT Cultural Arts Program remains under review. Both its [guidelines host](https://github.com/MusicOfScience/hangabout/actions/runs/45485045574) and the [separate ACT Government announcement host](https://github.com/MusicOfScience/hangabout/actions/runs/45485970700) returned HTTP 403 for robots.txt on GitHub Actions. See [draft PR #53](https://github.com/MusicOfScience/hangabout/pull/53) for locally verified evidence and the hosted access results.

## Refresh, 21 December 2026

The Opportunities view showed only two listings by 21 December. Every Australian record had passed its freshness limit, so the client showed it as status unknown, and the default Open & forthcoming filter hides unknown listings. The daily refresh was running, but the workflow skipped proposing updates while the 28 November proposal ([draft PR #55](https://github.com/MusicOfScience/hangabout/pull/55)) stayed open, so main kept the 24 November verification dates.

- The workflow now closes an older automated proposal and opens the newer one in its place.
- Each automated proposal now opens with a merge-by time in Melbourne time: the first moment a listing it renews would pass its freshness limit on main (last check on main plus `staleAfterDays`, leaving out listings that close first). Once that time has passed it says to merge now.
- When the default view is empty because listings are overdue for a check, it says how many are waiting and how to see them.
- All 17 existing records were rechecked on the funders' own pages. Ten have closed. Arts House's Warehouse Residency now has a published closing time of 3 pm AEDT on 18 January 2027, and Creative Australia's March 2027 round now has its amount range and application portal.
- 22 records were added after first-party checks: Victorian prizes and grants (Wyndham Art Prize, The Urbach at Shepparton Art Museum, Regional Arts Victoria project grants, City of Monash quick response grants, Baldessin Press self-funded print residencies), national prizes (Glover, Adelaide Perry Prize for Drawing, Muswellbrook, Ravenswood, Telstra NATSIAA, Wynne), Jackson's Art Prize, the Vida Lahey Travelling Scholarship, the Marten Bequest, and state grants in the ACT, Queensland, South Australia, the Northern Territory and regional NSW.
- The new records come from 19 new `seed` sources. Seed sources have no adapter, so their records go overdue after 28 days (around 18 January 2027) unless someone rechecks them. Records still marked open on that date will show as status unknown until they are rechecked.
- Some dates come from a published rule rather than a printed date: the regional NSW and Queensland quick response rounds close on the last day of each month, and artsACT's 28 February 2027 close moves to the next business day. Each record's uncertainties field says so.
- Leads checked but not added because no 2027 dates were published: Archibald and Sulman, Swan Hill Print & Drawing, Fremantle Print Award, Banyule, Olive Cotton, Bundanon, the Paris studios, Copyright Agency Create, State Library Victoria fellowships and most Victorian council rounds, which ran mid to late 2026.

## Coverage check, 21 December 2026

A second pass checked every state and territory arts body, 45 Victorian and NSW councils, and international programmes open to Australian artists. It added 25 first-party-verified records from 20 new seed sources:

- Western Australia: the Department of Creative Industries, Tourism and Sport (which now runs WA arts funding instead of DLGSC) Creative Projects and Travel and Trade rounds, and Regional Arts WA project grants, quick response grants and Next Level Fellowships.
- Tasmania: RANT Arts Regional Arts Fund quick response grants.
- National: Creative Australia's Arts Business First Nations Development Fund.
- Victorian councils: Nillumbik Prize for Contemporary Art, Whittlesea individual grants, Bendigo Sprout Art Projects and the Surf Coast Creative Development Grant.
- International: print exhibitions in Kraków, Varna and Ottawa, the Royal Academy Summer Exhibition, the Sony World Photography Awards, Cité internationale des arts, and residencies at Kala, MacDowell, the Rijksakademie, Saari, Schloss Wiepersdorf, Can Serrat and Maja Arte Contemporanea.

Checked with nothing open and no 2027 dates published: Creative Victoria, Create NSW, Arts Tasmania (its residency programme has ended), RANT Arts project grants and most council arts rounds, which ran between May and October 2026. Sydney, Inner West, Parramatta and Wollongong had nothing open. Casey's quick response grants are for organisations only. International leads not yet checked: Prince Claus Fund, Pro Helvetia, Goethe-Institut, Japan Foundation, British Council, Tokyo Arts and Space, Hangar, Künstlerhaus Bethanien, Yaddo and the Bradford and Lessedra print exhibitions. The Elizabeth Greenshields Foundation only shows past cycle dates.

## Automatic checks for key grants and prizes, 23 December 2026

Before this change, 48 of the 54 open or forthcoming records came from seed sources with no automatic check. 38 of those would still be running on 18 January 2027 but would pass their 28-day freshness limit that day and show as status unknown. The only planned recheck was a one-off on 11 January 2027.

Six sources covering 8 records now have adapters in `scripts/opportunity_programme_adapters.py`. Each is checked every three days, with a 28-day freshness limit. The daily job proposes renewed dates in a draft pull request, so **a person still has to merge that proposal** before the 28 days run out.

| Source | Records | Entry fee on the page |
| --- | --- | --- |
| Regional Arts WA | Project Grants, Quick Response Grants, Next Level Fellowships | Not stated |
| Ravenswood Australian Women's Art Prize | 2027 prize | AUD 50 professional, AUD 30 emerging and Indigenous emerging |
| Telstra NATSIAA | 2027 awards | Free |
| Glover Prize | 2027 prize | AUD 40 |
| Jackson's Art Prize | 2027 prize | GBP 6.50, or GBP 5 to 10 January |
| Wyndham Art Prize | 2027 prize | AUD 45 |

A source can list up to five reviewed `pages` on its own host. If one page cannot be read, the whole source is held back and existing records are kept. A round is reported open only inside its published dates and with evidence for that round: its own application link, or the page's explicit open label. A link to a general login portal is not enough. Regional Arts WA rounds can therefore show as unknown after their opening date until an Apply Now link appears. Jackson's page address is specific to 2027 and needs review for the next edition.

### Sources left manual

These 40 records still depend on a manual recheck.

| Reason | Sources |
| --- | --- |
| robots.txt disallows automated access | Department of Creative Industries, Tourism and Sport (WA), 2 records |
| robots.txt address returns a web page, so permission cannot be confirmed | CreateSA, 2 records |
| The site serves hosted checks a bot-check or other web page instead of the requested file | Wynne Prize; Creative Australia, 2 records (Marten Bequest and the First Nations development fund; intermittent, so worth retrying) |
| Hosted checks were refused (HTTP 403) on this organisation's sites earlier | Arts Queensland; artsACT, 2 records (refused on other ACT Government sites, this one is untested) |
| Entry fee is missing from the prize page, so a check would drop it | Muswellbrook Art Prize |
| Closes by 21 January 2027, so a check adds little this round | Adelaide Perry, Arts House Warehouse, Cité internationale des arts, Kraków, Maja Arte Contemporanea, Nillumbik, Ottawa, Royal Academy, Sony World Photography Awards (2 records), Vida Lahey |
| One record each and not yet reviewed for automatic access | Arts NT, Baldessin Press, Bendigo Sprout, Can Serrat, Flying Arts, Kala, MacDowell, Monash, RANT Arts, Regional Arts NSW, Regional Arts Victoria, Rijksakademie, Saari, Schloss Wiepersdorf, Surf Coast, The Urbach, Varna, Whittlesea |

## Grants, competitions and residencies, 25 December 2026

The view has a Show control for grants and funding, competitions, and residencies. `kindOf` in `src/opportunities.ts` gives each listing one kind from its categories: any `prize-award` is a competition, a `residency` that is not also an artist grant or professional development programme is a residency, and everything else is grants and funding.

Three listings were added from the organisers' own pages, all manual: the Walyalup Fremantle Arts Centre Print Award 2027, the AIATSIS International Women's Day 2027 poster call, and the Copyright Agency's 2027 Create Grants. The Create Grants dates are not final, so that record is partially verified and its amount and eligibility come from the 2026 round. They pass their 28-day freshness limit on 21 January 2027.

Five grant pages (Pollock-Krasner, Gottlieb, Ian Potter, artsACT and the Queensland Arts Project Fund) were reread for application fees. None mentions one, so their fees stay unknown.

## Manual recheck, 25 December 2026

The 30 manual listings that were still open or forthcoming after 18 January 2027 were checked again on the organisers' own pages, with three more that also pass their freshness limit before they close: Arts House's Warehouse Residency (overdue from 4 January 2027), the Copyright Agency Create Grants and the AIATSIS poster call. 32 of the 33 were confirmed and now go overdue around 22 January 2027.

- Copyright Agency published its 2027 round: closes 1 pm AEDT on 8 March 2027, up to five $20,000 grants, and visual artists now need exactly one major solo exhibition (three in 2026). The opening is given only as mid-December 2026 and no open label or application link was showing, so the listing stays forthcoming and is now fully verified.
- Baldessin Studio moved its self-funded residency page to `/self-funded-residency`. Studio access is now $80 a day on its studio access page. The old address is kept as a URL alias.
- Creative Australia's Marten Bequest page says applications can close before 2 February 2027 if an application limit is met.
- Regional Arts Victoria's project grants page refused the check from this environment, so that listing keeps its 21 December verification and goes overdue on 18 January 2027.

These listings still have no automatic check. The 11 January 2027 recheck routine is the next planned pass.

## Source activation and changes

Before enabling a source, verify its canonical public pages, source terms, robots directives, applicant geography and programme relevance. Inspect APIs, feeds and structured metadata before implementing page extraction. The active pages exposed the necessary evidence in public HTML. The Wyndham, Createability and Down the Lane adapters discover dated round pages from official indexes. Most other adapters monitor reviewed programme URLs and create new records when those pages publish a new round. Inspect the source registry for reviewed dates, coverage and fetch cadence.

The Python standard-library fetcher checks robots directives, applies crawl delay, enforces time and response-size limits, retries transient failures and stops on access restrictions or redirects. Third-party application portals are linked from public funder evidence. The job does not fetch authenticated application forms. Keep summaries in Hangabout’s words and publish only the facts needed for discovery.

The versioned catalogue holds first-party links, discovery provenance, timing, financial terms, eligibility and editorial fields. Null means a detail has not been established for the record. Explicit zero fees require evidence and remain distinguishable from null. Programmes with a shared page have separate round or stream keys. Where a provider publishes no round number, the adapter uses the deadline’s year and month. A cross-month rescheduling or domain migration needs a reviewed identity reconciliation. Review explicit URL aliases for cross-source matching and retain the initial ID and original funder provenance. Similar titles alone are insufficient.

A failed fetch or incompatible extraction leaves the latest valid records intact. A successful check that no longer lists a round retains it and makes its verification stale. A returning round can recover the same ID. Changes to extracted facts or normalized source text appear in the review report. When terms change beyond the mapped fields, review the official page and update the adapter where needed before accepting the proposal. Open badges require fresh, first-party evidence. The client expires precise deadlines in the published zone and hides application actions once closed, suspended or overdue. A dated announcement without an opening date stays forthcoming until new evidence arrives or the deadline passes.

### Reviewed text

A listing's `review` block names the descriptive fields a person has reviewed, such as `summary`, `funding.conditions` or `eligibility.criteria`. Source checks keep that wording and still update dates, amounts, fees, links and status from the adapter. Each reviewed field stores a fingerprint of the adapter's wording at the last check. When the source wording changes, the report lists the field under `reviewedTextToCheck` and the draft proposal PR shows the kept and new wording under **Reviewed text to check**. Merging the proposal records the new wording as seen, so the same change is not listed again. To correct reviewed text, edit the field in a separate change. To protect another field, add its path with `null` as the fingerprint; the next check lists it once for comparison. Only descriptive text fields can be protected (`REVIEWABLE_FIELDS` in `scripts/refresh_opportunities.py`).

On 25 December 2026, 23 fields on eight listings reviewed on 21 December were marked, with fingerprints taken from the 24 December check (draft PR #88), which had replaced that wording.

## Scheduled operation and release

`.github/workflows/opportunity-refresh.yml` checks due sources daily on main and retains a source-health report and proposed data patch for 30 days. The report records source failures, quarantined observations and the last successful fetch. When a request returns an HTTP error, it reports the failed URL. Unchanged source checks do not create daily data churn. Periodic verification proposals renew the public checked date before records become overdue. Only a scheduled main run can open a draft review PR, and the workflow keeps at most one open proposal at a time. A newer proposal replaces an older unmerged one, so a forgotten proposal can no longer stop later checks from reaching review. Review the diff and first-party links, then use the project’s normal merge and Pages verification flow. Pull request and manual checks are read-only in GitHub.

The pipeline uses a one- to seven-day source cadence. It introduces no paid API, model, database, npm or Python dependency. It uses existing Actions minutes, artifact retention and Pages hosting. The schedule is registered once the workflow reaches the default branch. Roll back code and catalogue changes by reverting the feature PR through the normal review flow. To pause proposals while retaining the UI, disable the workflow. To pause an individual source, move its registry entry to a reviewed inactive state and retain its validated records.

See [Local development](LOCAL_DEVELOPMENT.md#artist-opportunities) for the offline gate and live verification commands.
