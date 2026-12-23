import unittest

from scripts.reverify_programme import needs_verification, normalise_text, page_contains_title, reverify, reverify_timed, timed_event_evidence


class ProgrammeReverifyTests(unittest.TestCase):
    def test_normalisation_handles_punctuation_and_accents(self):
        self.assertEqual(normalise_text("Amélie Smith — Look Closer"), "amelie smith look closer")

    def test_title_presence_is_punctuation_insensitive(self):
        self.assertTrue(page_contains_title("Current exhibition: THE LETTING GO (2012–2026)", "THE LETTING GO (2012-2026)"))

    def test_changed_source_dates_preserve_previous_verification(self):
        event = {"id": "show", "title": "The Blue Highway", "sourceType": "official",
                 "sourceUrl": "https://example.test/show", "endDate": "2027-01-30",
                 "sourceDateText": "4 dec. 2026 — 30 jan. 2027", "lastVerified": "2026-11-22"}
        result, = reverify([event], "2026-12-01", fetcher=lambda _: "The Blue Highway: postponed",
                           robots=lambda _: (True, "test"))
        self.assertEqual(result["status"], "dates-need-review")
        self.assertEqual(event["lastVerified"], "2026-11-22")

    def test_weekly_verification_interval(self):
        self.assertFalse(needs_verification("2026-10-24", "2026-10-29"))
        self.assertTrue(needs_verification("2026-10-22", "2026-10-29"))

    def test_missing_source_dates_preserve_previous_verification_without_fetching(self):
        event = {"id": "show", "title": "The Blue Highway", "sourceType": "official",
                 "sourceUrl": "https://example.test/show", "endDate": "2027-01-30",
                 "lastVerified": "2026-11-22"}

        def unexpected_request(url):
            self.fail(f"Unexpected source request: {url}")

        result, = reverify([event], "2026-12-01", fetcher=unexpected_request, robots=unexpected_request)
        self.assertEqual(result["status"], "missing-date-evidence")
        self.assertFalse(result["changed"])
        self.assertEqual(event["lastVerified"], "2026-11-22")

    def test_verified_title_and_dates_advance_verification(self):
        events = [
            {
                "id": "one",
                "title": "Where the Wildflowers Bloom",
                "sourceType": "official",
                "sourceUrl": "https://example.test/current",
                "endDate": "2026-11-08",
                "sourceDateText": "1 Oct – 8 Nov 2026",
                "lastVerified": "2026-10-20",
            },
            {
                "id": "two",
                "title": "Missing Show",
                "sourceType": "official",
                "sourceUrl": "https://example.test/current",
                "endDate": "2026-11-08",
                "sourceDateText": "1 Oct – 8 Nov 2026",
                "lastVerified": "2026-10-20",
            },
        ]

        results = reverify(
            events,
            "2026-10-29",
            fetcher=lambda _url: "Where the Wildflowers Bloom — 1 Oct - 8 Nov 2026",
            robots=lambda _url: (True, "robots-test"),
        )

        self.assertEqual(events[0]["lastVerified"], "2026-10-29")
        self.assertEqual(events[1]["lastVerified"], "2026-10-20")
        self.assertEqual(results[0]["status"], "verified")
        self.assertEqual(results[1]["status"], "title-not-found")

    def check_show(self, text, **changes):
        show = {"id": "show", "title": "Light Weight", "sourceType": "official", "sourceUrl": "https://example.test/show",
                "startDate": "2026-11-28", "endDate": "2027-02-28", "sourceDateText": "28 November 2026 - 28 February 2027",
                "lastVerified": "2026-12-01", **changes}
        result, = reverify([show], "2026-12-23", fetcher=lambda _: text, robots=lambda _: (True, "test"), blocked_hosts=set())
        return result["status"]

    def test_same_dates_written_differently_confirm_a_show(self):
        for text in ("What's on: Light Weight Sat 28 Nov 2026 – Sun 28 Feb 2027", "What's on: Light Weight Nov 28th to Feb 28th",
                     "What's on: Light Weight, now showing, closes 28 February 2027"):
            self.assertEqual(self.check_show(text), "verified", text)

    def test_changed_or_partial_show_dates_are_not_confirmed(self):
        for text in ("What's on: Light Weight 28 Nov 2026 – 7 Mar 2027", "What's on: Light Weight 28 Nov 2025 – 28 Feb 2026",
                     "What's on: Light Weight, closes 7 March 2027", "What's on: Light Weight opens 28 November"):
            self.assertEqual(self.check_show(text), "dates-need-review", text)
        self.assertEqual(self.check_show("What's on: Light Weight postponed, was 28 Nov 2026 – 28 Feb 2027"), "cancellation-needs-review")

    def test_a_show_that_has_not_opened_needs_both_dates(self):
        self.assertEqual(self.check_show("What's on: Light Weight until 28 February 2027", startDate="2027-01-28",
                                         sourceDateText="28 January - 28 February 2027"), "dates-need-review")


class TimedEventTests(unittest.TestCase):
    TALK = {"id": "talk", "title": "Floor Talk – Rick Amor", "sourceType": "official",
            "sourceUrl": "https://example.test/talk", "startDate": "2027-01-16", "endDate": "2027-01-16",
            "startTime": "11:00", "lastVerified": "2026-12-20"}

    def evidence(self, text, **changes):
        return timed_event_evidence(text, {**self.TALK, **changes})

    def test_published_formats_that_confirm_a_talk(self):
        for text in ("Floor Talk – Rick Amor Saturday 16 January | 11am",
                     "Sat 16 Jan 2027, 11-11.45am Floor Talk - Rick Amor",
                     "Floor Talk – Rick Amor, January 16th 11:00 AM to 12:00 PM",
                     "Floor Talk – Rick Amor 16 January 2027, 11am–12pm",
                     "Floor Talk – Rick Amor Sat 16 Jan 27, 11am–12pm",
                     "Floor Talk – Rick Amor 16 January 2027, 11–1pm"):
            self.assertEqual(self.evidence(text), "verified", text)

    def test_contradictions_are_not_confirmed(self):
        for text, status in (
            ("Floor Talk – Rick Amor Saturday 16 January 2028 11am", "dates-need-review"),
            ("Floor Talk – Rick Amor Sunday 16 January 11am", "dates-need-review"),
            ("Floor Talk – Rick Amor Saturday 23 January 11am", "dates-need-review"),
            ("Floor Talk – Rick Amor Saturday 16 January 2pm", "time-needs-review"),
            ("Floor Talk – Rick Amor Saturday 16 January 11pm", "time-needs-review"),
            ("POSTPONED Floor Talk – Rick Amor Saturday 16 January 11am", "cancellation-needs-review"),
            ("Another talk Saturday 16 January 11am", "title-not-found"),
        ):
            self.assertEqual(self.evidence(text), status, text)

    def test_changed_finish_time_is_not_confirmed(self):
        text = "Floor Talk – Rick Amor Saturday 16 January 11am–12pm"
        self.assertEqual(self.evidence(text, endTime="12:00"), "verified")
        self.assertEqual(self.evidence(text, endTime="12:30"), "time-needs-review")

    def test_date_far_from_the_title_does_not_confirm(self):
        self.assertEqual(self.evidence("What's on: Floor Talk – Rick Amor " + "other words " * 200 + "16 January 11am"), "dates-need-review")

    def test_a_page_titled_after_the_event_is_read_in_full(self):
        self.assertEqual(self.evidence("Floor Talk – Rick Amor | Gallery " + "other words " * 200 + "16 January 11am"), "verified")

    def test_source_title_is_matched_when_ours_is_descriptive(self):
        text = "What's on: Rick Amor in person, Saturday 16 January 11am"
        self.assertEqual(self.evidence(text), "title-not-found")
        self.assertEqual(self.evidence(text, sourceTitle="Rick Amor in person"), "verified")

    def test_shared_meridiem_and_multi_day_ranges(self):
        self.assertEqual(self.evidence("Floor Talk – Rick Amor 6.30-8.00pm Sat 16 Jan 2027", startTime="18:30"), "verified")
        festival = {"startTime": None, "startDate": "2027-01-11", "endDate": "2027-01-17"}
        self.assertEqual(self.evidence("Floor Talk – Rick Amor 11–17 Jan", **festival), "verified")
        self.assertEqual(self.evidence("Floor Talk – Rick Amor 11–18 Jan", **festival), "dates-need-review")

    def test_only_confirmed_upcoming_talks_advance(self):
        events = [dict(self.TALK), {**self.TALK, "id": "moved", "startTime": "14:00"},
                  {**self.TALK, "id": "past", "startDate": "2026-12-01", "endDate": "2026-12-01"}]
        results = reverify_timed(events, "2026-12-27", robots=lambda _: (True, "test"),
                                 fetcher=lambda _: "Floor Talk – Rick Amor Saturday 16 January 11am", blocked_hosts=set())
        self.assertEqual([row["status"] for row in results], ["verified", "time-needs-review"])
        self.assertEqual([event["lastVerified"] for event in events], ["2026-12-27", "2026-12-20", "2026-12-20"])


if __name__ == "__main__":
    unittest.main()
