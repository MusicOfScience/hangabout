from copy import deepcopy
from datetime import timedelta
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from refresh_opportunities import (
    CATALOGUE, REGISTRY, digest, field_value, identity, merge_observations, observe, pr_body, read_json,
    validate_catalogue, validate_record, validate_registry, with_field,
)
from test_opportunity_reviewed_programmes import EXPECTED, NOW, PAGES

GLOVER = "glover-prize-2027"


class ReviewedTextTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sources = validate_registry(read_json(REGISTRY))
        cls.catalogue = read_json(CATALOGUE)
        cls.aliases = cls.catalogue["officialUrlAliases"]

    def existing(self, catalogue=None):
        return {identity(r, self.aliases): r for r in (catalogue or self.catalogue)["opportunities"]}

    def observations(self, source_id):
        return observe(self.sources[source_id], PAGES.__getitem__, NOW)

    def merge(self, existing, observations, source_id, now=NOW):
        return merge_observations(existing, observations, self.sources[source_id], self.sources, self.aliases, now)

    def by_id(self, records, record_id):
        return next(r for r in records.values() if r["id"] == record_id)

    def test_reviewed_listings_keep_their_text_through_a_source_check(self):
        reviewed = {r["id"]: r for r in self.catalogue["opportunities"] if "review" in r}
        self.assertIn(GLOVER, reviewed)
        for source_id in EXPECTED:
            with self.subTest(source=source_id):
                observations = self.observations(source_id)
                merged, changes = self.merge(self.existing(), observations, source_id)
                validate_catalogue(self.catalogue | {"opportunities": list(merged.values())}, self.sources)
                observed = {identity(o, self.aliases): o for o in observations}
                for key, record in merged.items():
                    before = reviewed.get(record["id"])
                    if not before or key not in observed:
                        continue
                    self.assertEqual(record["lastVerifiedAt"], "2026-12-23T00:00:00+00:00")
                    for path in before["review"]["fields"]:
                        self.assertEqual(field_value(record, path), field_value(before, path), path)
                        self.assertEqual(record["review"]["fields"][path], digest(field_value(observed[key], path)))
                    # Fields nobody reviewed still follow the adapter.
                    self.assertEqual(record["timing"], observed[key]["timing"])

    def test_changed_source_wording_is_reported_once_and_the_reviewed_text_stays(self):
        observations = self.observations("glover-prize")
        first, _ = self.merge(self.existing(), observations, "glover-prize")
        reviewed_text = field_value(self.by_id(first, GLOVER), "funding.conditions")

        # The same wording again is not reported, even when the listing is verified again.
        later = NOW + timedelta(days=20)
        again, changes = self.merge(first, observations, "glover-prize", later)
        self.assertEqual([c["change"] for c in changes], ["verified-again"])
        self.assertNotIn("reviewedTextToCheck", changes[0])

        reworded = [with_field(o, "funding.conditions", "Winner gets $90,000; acquisitive.") for o in observations]
        proposed, changes = self.merge(again, reworded, "glover-prize", later + timedelta(days=1))
        record = self.by_id(proposed, GLOVER)
        self.assertEqual(field_value(record, "funding.conditions"), reviewed_text)
        self.assertEqual(changes[0]["change"], "changed")
        self.assertEqual(changes[0]["reviewedTextToCheck"], [
            {"field": "funding.conditions", "kept": reviewed_text, "sourceCheck": "Winner gets $90,000; acquisitive."}])

        _, changes = self.merge(proposed, reworded, "glover-prize", later + timedelta(days=30))
        self.assertNotIn("reviewedTextToCheck", changes[0])

    def test_a_field_marked_without_a_fingerprint_is_reported_on_its_next_check(self):
        catalogue = deepcopy(self.catalogue)
        record = next(r for r in catalogue["opportunities"] if r["id"] == GLOVER)
        record["review"]["fields"]["restrictions"] = None
        record["restrictions"] = "Late, incomplete or emailed entries are not accepted."
        merged, changes = self.merge(self.existing(catalogue), self.observations("glover-prize"), "glover-prize")
        fields = [item["field"] for item in changes[0]["reviewedTextToCheck"]]
        self.assertIn("restrictions", fields)
        self.assertEqual(self.by_id(merged, GLOVER)["restrictions"], record["restrictions"])

    def test_only_descriptive_text_can_be_protected(self):
        record = deepcopy(next(r for r in self.catalogue["opportunities"] if r["id"] == GLOVER))
        validate_record(record, self.sources)
        for fields in ({"timing.closingDate": None}, {"applicationUrl": None}, {"summary": "abc"}, {}):
            amended = deepcopy(record)
            amended["review"]["fields"] = fields
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                validate_record(amended, self.sources)

    def test_review_pr_lists_kept_text_literally(self):
        report = {"changes": [
            {"id": "unchanged", "change": "verified-again", "url": "https://example.org/a"},
            {"id": GLOVER, "change": "changed", "url": "https://www.johnglover.com.au/conditions-of-entry/",
             "reviewedTextToCheck": [{"field": "summary", "kept": "Reviewed\ntext",
                                      "sourceCheck": "Ask @someone `now` at [here](https://example.org)"}]}]}
        body = pr_body(report, "https://github.com/o/r/actions/runs/1")
        self.assertIn("[Source observations and data patch](https://github.com/o/r/actions/runs/1)", body)
        self.assertIn("1 reviewed field.", body)
        self.assertIn("- Kept: `` Reviewed text ``", body)
        self.assertIn("- Source check: `` Ask @someone 'now' at [here](https://example.org) ``", body)
        self.assertNotIn("unchanged", body)
        self.assertNotIn("Reviewed text to check", pr_body({"changes": report["changes"][:1]}, "https://x.test/run"))


if __name__ == "__main__":
    unittest.main()
