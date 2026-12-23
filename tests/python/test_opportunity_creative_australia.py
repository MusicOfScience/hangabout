from datetime import datetime, timezone
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from opportunity_adapters import creative_australia, music_australia


ARTS_URL = "https://creative.gov.au/investments-opportunities/arts-projects-individuals-and-groups"
MUSIC_URL = ("https://creative.gov.au/investments-opportunities/"
             "music-australia-export-development-fund-international-professional-and-artistic-development")
LOGIN = '<a href="https://australiacouncil.fluxx.io/user_sessions/new">{}</a>'
APPLY = LOGIN.format("Apply now")
NOW = datetime(2026, 12, 22, 22, tzinfo=timezone.utc)

# Condensed from the funder's page on 22 December 2026, including the status tag above the title.
ARTS_PAGE = f"""<main><ul><li><span> Visual Arts </span></li><li><span> Open </span></li></ul>
<h1> Arts Projects for Individuals and Groups </h1>{APPLY}
<h2>Key dates</h2><p>Applications close: Tuesday 2 March 2027 at 3pm (AEDT)</p>
<p>Supported activity: from 7 June 2027</p>
<p>You can apply for between $10,000 to $50,000.</p>
<h2>Future closing dates</h2><p>Tuesday 31 August 2027 at 3pm (AEST)</p>
<p>Only individuals and groups may apply to this category. You must be an Australian citizen or an Australian permanent resident.</p>
<p>Access costs are legitimate expenses.</p></main>"""

MUSIC_PAGE = f"""<main><ul><li><span> Contemporary music </span></li><li><span> Open </span></li></ul>
<h1> MUSIC AUSTRALIA EXPORT DEVELOPMENT FUND: International Professional and Artistic Development (Category 2) </h1>{APPLY}
<h2>MUSIC AUSTRALIA EXPORT DEVELOPMENT FUND: International Professional and Artistic Development (Category 2)</h2>
<h2>Key dates</h2><p>Applications close: Tuesday 2 March 2027 at 3pm (AEDT)</p>
<p>The International Professional and Artistic Development fund (Category 2) supports international professional
development activity with matched funding of $3,000 to $15,000.</p>
<p>Australian citizens or permanent residents who are practising contemporary music artists,
including emerging, breakthrough and established acts.</p>
<p>You need matched funding that is equal to or greater than the grant request.
You cannot use in-kind (non-financial) contributions for matched funding.
You cannot use other federal, state or local government grant sources for matched funding.</p>
<p>You must be registered in our application management system a minimum of two business days prior.</p></main>"""

TAG = "<li><span> Open </span></li>"


class CreativeAustraliaStatusTest(unittest.TestCase):
    pages = ((creative_australia, ARTS_URL, ARTS_PAGE), (music_australia, MUSIC_URL, MUSIC_PAGE))

    def status(self, adapter, url, page, now=NOW):
        return adapter(url, page, now)[0]["timing"]["observedStatus"]

    def test_general_login_link_is_not_an_open_round(self):
        for adapter, url, page in self.pages:
            with self.subTest(adapter=adapter.__name__):
                self.assertIn("/user_sessions/new", page)
                self.assertEqual(self.status(adapter, url, page.replace(TAG, "")), "unknown")

    def test_status_follows_the_funders_tag(self):
        for tag, expected in (("Open", "open"), ("Closing Soon", "open"), ("Opening Soon", "forthcoming"),
                              ("Closed", "unknown")):
            for adapter, url, page in self.pages:
                with self.subTest(adapter=adapter.__name__, tag=tag):
                    tagged = page.replace(TAG, f"<li><span> {tag} </span></li>")
                    self.assertEqual(self.status(adapter, url, tagged), expected)

    def test_open_tag_still_needs_the_apply_button(self):
        for adapter, url, page in self.pages:
            with self.subTest(adapter=adapter.__name__):
                login_only = page.replace(APPLY, LOGIN.format("Application Management System login"))
                self.assertEqual(self.status(adapter, url, login_only), "unknown")

    def test_deadline_overrides_an_out_of_date_open_tag(self):
        at_close = datetime(2027, 3, 2, 4, tzinfo=timezone.utc)
        for adapter, url, page in self.pages:
            with self.subTest(adapter=adapter.__name__):
                self.assertEqual(self.status(adapter, url, page, at_close), "closed")

    def test_future_round_stays_forthcoming_while_the_current_round_is_open(self):
        current, future = creative_australia(ARTS_URL, ARTS_PAGE, NOW)
        self.assertEqual((current["roundKey"], current["timing"]["observedStatus"]), ("2027-03", "open"))
        self.assertEqual((future["roundKey"], future["timing"]["observedStatus"]), ("2027-08", "forthcoming"))
        self.assertIsNone(future["applicationUrl"])


if __name__ == "__main__":
    unittest.main()
