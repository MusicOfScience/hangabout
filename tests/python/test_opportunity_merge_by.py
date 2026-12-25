from copy import deepcopy
from datetime import timedelta
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from refresh_opportunities import REGISTRY, pr_body, read_json, refresh, shows_unknown_from, timestamp, validate_registry
from test_opportunities import EMPTY, NOW, PKF_PAGE, POTTER_PAGE

RUN = "https://github.com/o/r/actions/runs/1"


def change(record_id, unknown_from=None, kind="verified-again"):
    item = {"id": record_id, "change": kind, "url": f"https://example.org/{record_id}"}
    if unknown_from:
        item["mainShowsUnknownFrom"] = unknown_from
    return item


class MergeByDateTest(unittest.TestCase):
    def setUp(self):
        sources = validate_registry(read_json(REGISTRY))
        self.pkf = {"pollock-krasner": sources["pollock-krasner"]}
        self.potter = {"ian-potter-cultural-trust": sources["ian-potter-cultural-trust"]}

    def test_listing_shows_unknown_once_its_last_check_passes_the_freshness_limit(self):
        catalogue, _ = refresh(EMPTY, self.pkf, lambda _: PKF_PAGE, NOW, {})
        record, = catalogue["opportunities"]
        self.assertEqual(shows_unknown_from(record), NOW + timedelta(days=record["staleAfterDays"]))
        for status in ("closed", "suspended"):
            self.assertIsNone(shows_unknown_from(record | {"timing": record["timing"] | {"observedStatus": status}}))
        for status in ("stale", "quarantined", "discovery-only"):
            self.assertIsNone(shows_unknown_from(record | {"verificationStatus": status}))

    def test_listing_that_closes_before_it_goes_stale_has_no_deadline(self):
        catalogue, _ = refresh(EMPTY, self.potter, lambda _: POTTER_PAGE, NOW, {})
        record, = catalogue["opportunities"]
        stale = NOW + timedelta(days=record["staleAfterDays"])
        closes = timestamp(record["timing"]["closesAt"])
        self.assertEqual(shows_unknown_from(record), stale if closes > stale else None)
        self.assertEqual(shows_unknown_from(record | {"staleAfterDays": 1}), NOW + timedelta(days=1))
        self.assertIsNone(shows_unknown_from(record | {"staleAfterDays": 400}))
        by_date = record | {"staleAfterDays": 400, "timing": record["timing"] | {"closesAt": None}}
        self.assertIsNone(shows_unknown_from(by_date))
        self.assertEqual(shows_unknown_from(by_date | {"staleAfterDays": 1}), NOW + timedelta(days=1))

    def test_refresh_report_carries_the_date_from_main_for_renewed_listings(self):
        catalogue, initial = refresh(EMPTY, self.pkf, lambda _: PKF_PAGE, NOW, {})
        self.assertNotIn("mainShowsUnknownFrom", initial["changes"][0])
        record, = catalogue["opportunities"]
        _, report = refresh(catalogue, self.pkf, lambda _: PKF_PAGE, NOW + timedelta(days=18), {})
        self.assertEqual(report["changes"][0]["change"], "verified-again")
        expected = NOW + timedelta(days=record["staleAfterDays"])
        self.assertEqual(timestamp(report["changes"][0]["mainShowsUnknownFrom"]), expected)

    def test_pr_body_opens_with_the_earliest_date_in_melbourne_time(self):
        report = {"changes": [
            change("later", "2027-01-20T00:00:00+00:00"),
            change("first", "2027-01-17T18:46:00+00:00"),
            change("same-day", "2027-01-18T10:00:00+00:00"),
            change("new-listing", kind="new"),
        ]}
        body = pr_body(report, RUN, timestamp("2026-12-25T18:46:00+00:00"))
        self.assertTrue(body.startswith("**Merge by 5:46 am, Monday 18 January 2027 (Melbourne time).**"))
        self.assertIn("First to go stale: `first`, `same-day`.", body)
        self.assertIn("on 3 listings", body)
        self.assertIn(f"[Source observations and data patch]({RUN})", body)

    def test_pr_body_says_merge_now_once_the_date_has_passed(self):
        report = {"changes": [change("first", "2027-01-17T18:46:00+00:00")]}
        body = pr_body(report, RUN, timestamp("2027-01-18T00:00:00+00:00"))
        self.assertTrue(body.startswith("**Merge now.** Since 5:46 am, Monday 18 January 2027 (Melbourne time)"))
        self.assertIn("on 1 listing that", body)

    def test_pr_body_without_a_deadline_says_so(self):
        for changes in ([], [change("new-listing", kind="new")], [deepcopy(change("x", kind="no-longer-listed"))]):
            with self.subTest(changes=changes):
                body = pr_body({"changes": changes}, RUN)
                self.assertTrue(body.startswith("**No merge-by date.**"))


if __name__ == "__main__":
    unittest.main()
