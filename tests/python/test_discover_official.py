import unittest
from unittest.mock import patch

from scripts.discover_official import discover


class OfficialProgrammeDiscoveryTests(unittest.TestCase):
    def test_programme_links_use_the_first_html_base_and_keep_the_index_host(self):
        source = {
            "venueId": "gallery",
            "name": "Gallery",
            "indexUrl": "https://example.test/whats-on/exhibitions",
            "sameDomainOnly": True,
            "includePathPatterns": ["/whats-on/exhibitions/"],
        }
        html = """
        <base href="https://example.test/">
        <base href="https://elsewhere.test/">
        <a href="whats-on/exhibitions/coral"> Coral Futures </a>
        <a href="https://elsewhere.test/whats-on/exhibitions/another">Another</a>
        """
        with patch("scripts.discover_official.robots_allows", return_value=(True, "test")), \
             patch("scripts.discover_official.fetch_html", return_value=html):
            result = discover(source)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["links"], [
            {"url": "https://example.test/whats-on/exhibitions/coral", "label": "Coral Futures"},
        ])

    def test_relative_candidate_from_external_base_stays_out_of_same_domain_index(self):
        source = {
            "venueId": "gallery",
            "name": "Gallery",
            "indexUrl": "https://example.test/programme",
            "sameDomainOnly": True,
            "includePathPatterns": ["/exhibitions/"],
        }
        html = '<base href="https://elsewhere.test/"><a href="exhibitions/coral">Coral Futures</a>'
        with patch("scripts.discover_official.robots_allows", return_value=(True, "test")), \
             patch("scripts.discover_official.fetch_html", return_value=html):
            self.assertEqual(discover(source)["links"], [])

    def test_exclusions_and_limits_keep_the_first_eligible_links_in_page_order(self):
        source = {
            "venueId": "gallery",
            "name": "Gallery",
            "indexUrl": "https://example.test/programme",
            "includePathPatterns": ["/events/"],
            "excludePathSuffixes": ["/tickets"],
            "candidateLimit": 1,
        }
        html = (
            '<a href="/events/z-new/tickets/">Tickets</a>'
            f'<a href="/events/z-new">New show {"description " * 16}</a>'
            '<a href="/events/z-new#details">Details</a>'
            '<a href="/events/a-old">Archived show</a>'
        )
        with patch("scripts.discover_official.robots_allows", return_value=(True, "test")), \
             patch("scripts.discover_official.fetch_html", return_value=html):
            result = discover(source)
        self.assertEqual(result["links"], [{"url": "https://example.test/events/z-new", "label": ""}])
        self.assertEqual(result["omittedCandidateCount"], 1)
