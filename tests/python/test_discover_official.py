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
