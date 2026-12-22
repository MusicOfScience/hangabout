from datetime import datetime, timezone
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from refresh_opportunities import (
    CATALOGUE, REGISTRY, QuarantineError, merge_observations, identity, observe, read_json,
    validate_catalogue, validate_registry,
)

PORTAL = '<a href="https://australiacouncil.fluxx.io/user_sessions/new">Apply now</a>'
RAWA = "https://regionalartswa.org.au/funding/"
CREATIVE = "https://creative.gov.au/investments-opportunities/"

# Short extracts of the published facts, in the order and markup-free form the pages use.
PAGES = {
    RAWA + "raf-project-grants/": """<main><h1>Regional Arts Fund – Project Grants</h1>
<p>Funding Amount: Up to $30,000</p><p>Opens: 2 February 2027</p><p>Closes: 15 March 2027</p>
<p>Activity Dates</p><p>Projects starting from 1 July 2027.</p>
<p>Applicants must reside in postcodes classified as regional</p><p>Have an active Australian Business Number (ABN)</p>
<p>There is no minimum grant amount.</p><a href="https://regionalarts.smartygrants.com.au/">SmartyGrants Portal</a></main>""",
    RAWA + "quick-response-grant/": """<main><h1>Regional Arts Fund – Quick Response Grants</h1>
<p>Funding Amount: Up to $3,000 for individuals and Up to $5,000 for organisations</p>
<p>Monthly rounds February - November each year</p><p>Opens: 1 February 2027</p><p>Closes: 28 February 2027</p>
<p>Applicants must live in postcodes classified as regional</p><p>Have an active Australian Business Number (ABN)</p>
<a href="https://applicanthelp.smartygrants.com.au/help-guide-for-applicants/">Help Guide</a></main>""",
    RAWA + "nlg/": """<main><h1>Next Level Fellowships</h1><p>Funding Amount: Apply for $8,000</p>
<p>Opens: 12 January 2027</p><p>Closes: 22 March 2027</p><p>For projects starting from 1 July 2027.</p>
<p>Aged between 18-26, by the closing date of the application</p><p>Based in regional WA* for at least 12 months</p></main>""",
    CREATIVE + "arts-business-first-nations-business-and-digital-development-fund": f"""<main><span>Open</span>
<h1>Arts Business: First Nations Business and Digital Development Fund</h1><p>Opening date: Tuesday 1 December 2026</p>
<p>Closing date: Tuesday 2 February 2027 at 3pm AEDT</p><p>Projects can start on or after 1 June 2027.</p>
<p>be a First Nations artist or creative worker</p><p>request between $10,000 and $50,000 in funding</p>{PORTAL}</main>""",
    CREATIVE + "marten-bequest-travelling-scholarships": f"""<main><span>Open</span>
<h1>The Marten Bequest Travelling Scholarships</h1>
<p>Applications close: Tuesday 2 February 2027, 3pm AEDT (or earlier if application limit is met)</p>
<p>Amount</p><p>$50,000 AUD, paid in quarterly instalments over two years.</p>
<p>In 2027, the scholarships will provide financial support for the disciplines of architecture, ballet, prose, sculpture and singing.</p>
<p>Australian citizens only</p><p>aged 17 – 35 years at the closing date for ballet only</p>
<p>aged 21 – 35 at the closing date for all other disciplines</p>{PORTAL}</main>""",
    "https://www.ravenswoodartprize.com.au/entry-details/": """<body><a href="/app/enter/">Enter Now</a>
<p>2027 Key Dates:</p><p>Entries open Wednesday 4 November 2026</p>
<p>Entries close Wednesday 10 February 2027 at 12.00pm AEDT</p>
<p>Professional Artist Prize – $35,000 (acquisitive)</p><p>open to all women who are Australian Citizens, Permanent Residents</p>
<p>All entrants must be 18 years or over as of 1 February 2027.</p>
<p>$50 for Professional, $30 for Emerging and $30 for Indigenous Emerging artists.</p></body>""",
    "https://www.artgallery.nsw.gov.au/art/prizes/wynne/enter/": """<main><h1>Enter the Wynne Prize 2027</h1>
<p>Value $50,000</p><p>$50 handling fee to be paid by credit/debit card</p>
<p>Entry forms available online: 27 January – 19 March 2027</p>
<p>Eligibility period: resident in Australia 19 March 2026 – 19 March 2027</p>
<a href="https://www.artgallery.nsw.gov.au/prize-entry-faqs/">prize entry FAQs</a></main>""",
    "https://www.magnt.net.au/telstra-natsiaa-entries": """<main><p>2027 Telstra NATSIAA Call for Entries are open!</p>
<a href="https://magnt.smartygrants.com.au/2027TelstraNATSIAA">APPLY</a><p>Closing Midnight ACST Monday 22 February 2027</p>
<p>Open to all Aboriginal and Torres Strait Islander artists, Telstra NATSIAA is a non-acquisitive Award that is free to enter</p>
<p>prize money of $100,000 (excl. GST)</p><p>each Award Recipient prize money of $15,000 (excl. GST)</p>
<p>Entries close Midnight ACST Monday 23 February 2027</p></main>""",
    "https://www.johnglover.com.au/conditions-of-entry/": """<body><a href="https://www.johnglover.com.au/entry/">Entry Form</a>
<h1>Terms &amp; Conditions of Entry for the Glover Prize 2027</h1><p>The winner receives $80,000 plus a bronze maquette</p>
<p>Entry is open to artists from anywhere in the world.</p><p>The entered work must be a titled landscape painting of Tasmania</p>
<p>Entries open on Monday 27 July 2026 at 10:00am (AEST)</p><p>Entries close on Friday 22 January 2027 at 6:00pm (AEDT).</p>
<p>A non-refundable administration fee of $40.00 AUD (GST-free) per entry</p></body>""",
    "https://www.jacksonsart.com/artprize/enter-2027/": """<main><p>Enter · Submissions open</p><h1>Enter Jackson's Art Prize 2027</h1>
<a href="https://jacksonsart.awardsplatform.com/">Enter now</a><p>Artists based in the UK or internationally</p>
<p>First Prize£6,000 + £2,000 Jackson’s art materials+</p><p>Submissions open10 Nov 2026</p>
<p>Deadline (12pm UK)10 Feb 2027</p><p>Early bird · 10 Nov – 10 Jan£5</p><p>Standard · 11 Jan – 10 Feb£6.50</p></main>""",
    "https://www.wyndham.vic.gov.au/services/arts-culture/wyndham-art-gallery/wyndham-art-prize": """<main><h1>Wyndham Art Prize</h1>
<p>First Prize: $15,000</p><a href="https://events.humanitix.com/2027-wyndham-art-prize-entry">APPLY NOW</a>
<h2>WYNDHAM ART PRIZE 2027 TERMS AND CONDITIONS</h2>
<p>restricted to Australian citizens and permanent residents who are aged 18 years and above and who have resided in Australia for at least 12 months</p>
<p>The competition opens at 9:00am on Monday 16 November 2026 and closes at 4:00pm on Friday 22 January 2027</p>
<p>pay the $45.00 non-refundable administration fee</p></main>""",
}
EXPECTED = {  # source: {catalogue id: (status on 23 December 2026, application fee)}
    "regional-arts-wa": {
        "regional-arts-wa-raf-project-grants-2027": ("forthcoming", None),
        "regional-arts-wa-raf-quick-response-2027-02": ("forthcoming", None),
        "regional-arts-wa-next-level-fellowships-2027": ("forthcoming", None)},
    "creative-australia-marten": {
        "creative-australia-arts-business-first-nations-development-fund-2027": ("open", None),
        "marten-bequest-scholarships-2027": ("open", None)},
    "ravenswood-australian-womens-art-prize": {"ravenswood-australian-womens-art-prize-2027": ("open", (50, "AUD"))},
    "wynne-prize": {"wynne-prize-2027": ("forthcoming", (50, "AUD"))},
    "telstra-natsiaa": {"telstra-natsiaa-2027": ("open", (0, "AUD"))},
    "glover-prize": {"glover-prize-2027": ("open", (40, "AUD"))},
    "jacksons-art-prize": {"jacksons-art-prize-2027": ("open", (6.5, "GBP"))},
    "wyndham-art-prize": {"wyndham-art-prize-2027": ("open", (45, "AUD"))},
}
NOW = datetime(2026, 12, 23, 0, tzinfo=timezone.utc)


def utc(*parts):
    return datetime(*parts, tzinfo=timezone.utc)


class ReviewedProgrammesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sources = validate_registry(read_json(REGISTRY))
        cls.catalogue = read_json(CATALOGUE)

    def records(self, source_id, now=NOW, edit=None):
        def fetch(url):
            html = PAGES[url]
            for old, new in edit or []:
                html = html.replace(old, new)
            return html
        return {r["officialUrl"]: r for r in observe(self.sources[source_id], fetch, now)}

    def status(self, source_id, url, now, edit=None):
        return self.records(source_id, now, edit)[url]["timing"]["observedStatus"]

    def test_checks_renew_the_existing_listings_instead_of_duplicating_them(self):
        aliases = self.catalogue["officialUrlAliases"]
        existing = {identity(r, aliases): r for r in self.catalogue["opportunities"]}
        for source_id, expected in EXPECTED.items():
            with self.subTest(source=source_id):
                self.assertEqual(self.sources[source_id]["state"], "active")
                merged, _ = merge_observations(
                    existing, list(self.records(source_id).values()), self.sources[source_id], self.sources, aliases, NOW)
                self.assertEqual(len(merged), len(existing))
                validate_catalogue(self.catalogue | {"opportunities": list(merged.values())}, self.sources)
                found = {}
                for record in merged.values():
                    if record["sourceId"] == source_id:
                        self.assertEqual(record["lastVerifiedAt"], "2026-12-23T00:00:00+00:00")
                        fee = record["funding"]["applicationFee"]
                        found[record["id"]] = (record["timing"]["observedStatus"],
                                               fee and (fee["amount"], fee["currency"]))
                self.assertEqual(found, expected)

    def test_checked_dates_and_amounts_match_the_reviewed_listings(self):
        reviewed = {r["id"]: r for r in self.catalogue["opportunities"]}
        aliases = self.catalogue["officialUrlAliases"]
        ids = {identity(r, aliases): r["id"] for r in self.catalogue["opportunities"]}
        for source_id in EXPECTED:
            for record in self.records(source_id).values():
                before = reviewed[ids[identity(record, aliases)]]
                with self.subTest(id=before["id"]):
                    for field in ("closingDate", "closesAt", "deadlineTimezone", "commencementDate"):
                        self.assertEqual(record["timing"][field], before["timing"][field], field)
                    for field in ("maximum", "currency"):
                        self.assertEqual(record["funding"][field], before["funding"][field], field)

    def test_general_portal_link_does_not_open_a_regional_wa_round(self):
        url = RAWA + "raf-project-grants/"
        during = utc(2027, 2, 10)
        self.assertEqual(self.status("regional-arts-wa", url, during), "unknown")
        apply_link = [("</main>", '<a href="https://regionalarts.smartygrants.com.au/RAFWA27">Apply Now</a></main>')]
        self.assertEqual(self.status("regional-arts-wa", url, during, apply_link), "open")

    def test_login_link_does_not_open_a_creative_australia_round(self):
        for name in ("marten-bequest-travelling-scholarships",
                     "arts-business-first-nations-business-and-digital-development-fund"):
            with self.subTest(page=name):
                url = CREATIVE + name
                self.assertEqual(self.status("creative-australia-marten", url, NOW, [("<span>Open</span>", "")]), "unknown")
                self.assertEqual(self.status("creative-australia-marten", url, NOW,
                                             [("<span>Open</span>", "<span>Closed</span>")]), "closed")

    def test_awards_platform_link_does_not_open_jacksons_prize(self):
        url = "https://www.jacksonsart.com/artprize/enter-2027/"
        self.assertEqual(self.status("jacksons-art-prize", url, NOW, [("Enter · Submissions open", "Enter")]), "unknown")

    def test_wynne_stays_unknown_until_the_form_link_is_published(self):
        url = "https://www.artgallery.nsw.gov.au/art/prizes/wynne/enter/"
        self.assertEqual(self.status("wynne-prize", url, utc(2027, 1, 26, 12, 59)), "forthcoming")
        self.assertEqual(self.status("wynne-prize", url, utc(2027, 1, 26, 13)), "unknown")
        form = [("</main>", '<a href="https://www.artgallery.nsw.gov.au/wynne-form">Wynne Prize entry form</a></main>')]
        self.assertEqual(self.status("wynne-prize", url, utc(2027, 1, 27), form), "open")

    def test_published_deadlines_close_in_local_time(self):
        for source_id, url, last_open, closed in (
            ("glover-prize", "https://www.johnglover.com.au/conditions-of-entry/", utc(2027, 1, 22, 6, 59), utc(2027, 1, 22, 7)),
            ("jacksons-art-prize", "https://www.jacksonsart.com/artprize/enter-2027/", utc(2027, 2, 10, 11, 59), utc(2027, 2, 10, 12)),
            ("ravenswood-australian-womens-art-prize", "https://www.ravenswoodartprize.com.au/entry-details/",
             utc(2027, 2, 10, 0, 59), utc(2027, 2, 10, 1)),
        ):
            with self.subTest(source=source_id):
                self.assertEqual(self.status(source_id, url, last_open), "open")
                self.assertEqual(self.status(source_id, url, closed), "closed")

    def test_date_only_deadline_is_unknown_on_the_last_day(self):
        url = "https://www.magnt.net.au/telstra-natsiaa-entries"
        self.assertEqual(self.status("telstra-natsiaa", url, utc(2027, 2, 21, 14, 29)), "open")
        self.assertEqual(self.status("telstra-natsiaa", url, utc(2027, 2, 21, 14, 30)), "unknown")
        self.assertEqual(self.status("telstra-natsiaa", url, utc(2027, 2, 22, 14, 30)), "closed")

    def test_conflicting_natsiaa_dates_use_the_earlier_and_say_so(self):
        record, = self.records("telstra-natsiaa").values()
        self.assertEqual(record["timing"]["closingDate"], "2027-02-22")
        self.assertIn("23 February 2027", record["uncertainties"])

    def test_missing_fee_or_dates_quarantine_the_check(self):
        for source_id, removed in (
            ("glover-prize", "administration fee"), ("wyndham-art-prize", "administration fee"),
            ("wynne-prize", "handling fee"), ("telstra-natsiaa", "free to enter"),
            ("jacksons-art-prize", "Standard"), ("ravenswood-australian-womens-art-prize", "for Professional"),
            ("regional-arts-wa", "Closes:"), ("creative-australia-marten", "3pm"),
        ):
            with self.subTest(source=source_id), self.assertRaises(QuarantineError):
                self.records(source_id, edit=[(removed, "")])

    def test_quarantine_reports_what_the_site_served(self):
        with self.assertRaisesRegex(QuarantineError, "Checking your browser"):
            observe(self.sources["wynne-prize"], lambda _: "<body>Checking your browser</body>", NOW)

    def test_reviewed_pages_must_stay_on_the_source_host(self):
        registry = read_json(REGISTRY)
        source = next(s for s in registry["sources"] if s["id"] == "regional-arts-wa")
        source["pages"] = ["https://example.com/funding/nlg/"]
        with self.assertRaisesRegex(ValueError, "reviewed pages"):
            validate_registry(registry)
