#!/usr/bin/env python3
"""Validate hangabout's curated data, including expansion overlays, before deploy."""

from __future__ import annotations

import json
import re
from calendar import monthrange
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
KINDS = {"artist-run","commercial","contemporary-org","first-nations-led","independent","municipal","specialist","university"}
ADMISSION = {"free","paid","unknown"}
SOURCE_TYPES = {"official","directory"}
ACCESS_LEVELS = {"full","partial","unknown"}
RESOURCE_TYPES = {"studio","workspace","finder"}
TIME_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MONTH_RE = re.compile(r"^(\d{4})-(\d{2})$")

def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))

def optional(path: Path):
    return load(path) if path.exists() else []

def require(condition: bool, message: str):
    if not condition:
        raise AssertionError(message)

def valid_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)

def valid_date(value: str, context: str) -> date:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise AssertionError(f"{context}: invalid ISO date {value!r}") from exc

def valid_exhibition_end(value: str, context: str) -> date:
    """Accept a sourced day or month boundary; month precision resolves only for comparisons."""
    if isinstance(value, str):
        match = MONTH_RE.fullmatch(value)
        if match:
            year, month = map(int, match.groups())
            require(1 <= month <= 12, f"{context}: invalid ISO month {value!r}")
            return date(year, month, monthrange(year, month)[1])
    return valid_date(value, context)

def validate_hours(venue: dict):
    hours = venue.get("hours", {})
    require(isinstance(hours, dict), f"{venue['id']}: hours must be an object")
    for weekday, span in hours.items():
        require(weekday in {str(n) for n in range(7)}, f"{venue['id']}: bad weekday {weekday}")
        require(isinstance(span, list) and len(span) == 2, f"{venue['id']}: bad hours for {weekday}")
        start, end = span
        require(all(isinstance(value, int) for value in span), f"{venue['id']}: hours must be minute integers")
        require(0 <= start < end <= 1440, f"{venue['id']}: invalid hours span {span}")
    if venue.get("hoursVerified"):
        require(bool(hours), f"{venue['id']}: verified hours cannot be empty")
        require(valid_url(venue.get("hoursSourceUrl", "")), f"{venue['id']}: verified hours need a source URL")
    closures = venue.get("closures", [])
    require(isinstance(closures, list), f"{venue['id']}: closures must be a list")
    for closure in closures:
        start = valid_date(closure.get("start"), venue["id"])
        end = valid_date(closure.get("end"), venue["id"])
        require(start <= end, f"{venue['id']}: closure starts after it ends")
        require(valid_url(closure.get("sourceUrl", "")), f"{venue['id']}: closure needs a source URL")
        require(str(closure.get("quote", "")).strip(), f"{venue['id']}: closure needs the source wording")

def validate_venue(venue: dict):
    context = venue.get("id", "<venue>")
    require(ID_RE.fullmatch(context) is not None, f"{context}: invalid id")
    require(str(venue.get("name", "")).strip(), f"{context}: missing name")
    require(venue.get("kind") in KINDS, f"{context}: uncontrolled kind {venue.get('kind')!r}")
    require(str(venue.get("suburb", "")).strip(), f"{context}: missing suburb")
    require(str(venue.get("address", "")).strip(), f"{context}: missing address")
    require(valid_url(venue.get("website", "")), f"{context}: bad website")
    require(valid_url(venue.get("sourceUrl", "")), f"{context}: bad sourceUrl")
    valid_date(venue.get("lastVerified"), context)

    has_lat = "lat" in venue
    has_lng = "lng" in venue
    require(has_lat == has_lng, f"{context}: coordinates must be both present or both absent")
    if has_lat:
        require(isinstance(venue["lat"], (int, float)) and -90 <= venue["lat"] <= 90, f"{context}: bad latitude")
        require(isinstance(venue["lng"], (int, float)) and -180 <= venue["lng"] <= 180, f"{context}: bad longitude")

    focus = venue.get("focus", [])
    require(isinstance(focus, list) and all(isinstance(value, str) and value.strip() for value in focus), f"{context}: focus must be strings")
    pathways = venue.get("artistPathways", [])
    require(isinstance(pathways, list), f"{context}: artistPathways must be a list")
    for pathway in pathways:
        require(str(pathway.get("label", "")).strip(), f"{context}: pathway missing label")
        require(valid_url(pathway.get("url", "")), f"{context}: pathway has bad URL")

    access = venue.get("access")
    if access is not None:
        require(access.get("level") in ACCESS_LEVELS, f"{context}: bad access level")
        require(str(access.get("note", "")).strip(), f"{context}: access note missing")
        require(valid_url(access.get("sourceUrl", "")), f"{context}: access note needs source URL")
    validate_hours(venue)

def validate_event(event: dict, venue_ids: set[str]):
    context = event.get("id", "<event>")
    require(ID_RE.fullmatch(context) is not None, f"{context}: invalid id")
    require(event.get("venueId") in venue_ids, f"{context}: unknown venue {event.get('venueId')!r}")
    require(str(event.get("title", "")).strip(), f"{context}: missing title")
    artists = event.get("artists")
    require(isinstance(artists, list) and all(isinstance(value, str) and value.strip() for value in artists), f"{context}: artists must be a list of non-empty names")
    require(str(event.get("eventType", "")).strip(), f"{context}: missing eventType")
    require(event.get("admission") in ADMISSION, f"{context}: bad admission")
    require(event.get("sourceType") in SOURCE_TYPES, f"{context}: bad sourceType")
    require(str(event.get("sourceName", "")).strip(), f"{context}: missing sourceName")
    require(valid_url(event.get("sourceUrl", "")), f"{context}: bad source URL")
    valid_date(event.get("lastVerified"), context)

    start = valid_date(event.get("startDate"), context)
    end = valid_exhibition_end(event.get("endDate"), context)
    require(start <= end, f"{context}: startDate is after endDate")

    tags = event.get("tags", [])
    require(isinstance(tags, list) and all(isinstance(value, str) and value.strip() for value in tags), f"{context}: tags must be strings")
    opening = event.get("opening")
    if opening is not None:
        opening_date = valid_date(opening.get("date"), context)
        require(start.toordinal() - 14 <= opening_date.toordinal() <= end.toordinal(), f"{context}: implausible opening date")
        require(TIME_RE.fullmatch(opening.get("start", "")) is not None, f"{context}: bad opening start time")
        require(TIME_RE.fullmatch(opening.get("end", "")) is not None, f"{context}: bad opening end time")
        require(opening["start"] < opening["end"], f"{context}: opening start must precede end")

def validate_resource(resource: dict):
    context = resource.get("id", "<resource>")
    require(ID_RE.fullmatch(context) is not None, f"{context}: invalid id")
    require(str(resource.get("name", "")).strip(), f"{context}: missing name")
    require(resource.get("resourceType") in RESOURCE_TYPES, f"{context}: bad resource type")
    require(str(resource.get("suburb", "")).strip(), f"{context}: missing suburb")
    require(str(resource.get("address", "")).strip(), f"{context}: missing address")
    require(str(resource.get("summary", "")).strip(), f"{context}: missing summary")
    require(str(resource.get("availability", "")).strip(), f"{context}: missing availability")
    require(valid_url(resource.get("website", "")), f"{context}: bad website")
    require(str(resource.get("sourceName", "")).strip(), f"{context}: missing sourceName")
    require(resource.get("sourceType") in SOURCE_TYPES, f"{context}: bad sourceType")
    valid_date(resource.get("lastVerified"), context)
    tags = resource.get("tags", [])
    require(isinstance(tags, list) and all(isinstance(value, str) and value.strip() for value in tags), f"{context}: tags must be strings")

def main():
    base_venues = load(ROOT / "data" / "venues.json")
    extra_venues = optional(ROOT / "data" / "venues-extra.json")
    base_events = load(ROOT / "data" / "events.json")
    extra_events = optional(ROOT / "data" / "events-extra.json")
    resources = optional(ROOT / "data" / "make-resources.json")

    venues = [*base_venues, *extra_venues]
    events = [*base_events, *extra_events]

    venue_ids = [v.get("id") for v in venues]
    event_ids = [e.get("id") for e in events]
    resource_ids = [r.get("id") for r in resources]

    require(len(venue_ids) == len(set(venue_ids)), "duplicate venue id across base/extra")
    require(len(event_ids) == len(set(event_ids)), "duplicate event id across base/extra")
    require(len(resource_ids) == len(set(resource_ids)), "duplicate make-resource id")

    for venue in venues:
        validate_venue(venue)
    known_venues = set(venue_ids)
    for event in events:
        validate_event(event, known_venues)
    for resource in resources:
        validate_resource(resource)

    official = sum(event["sourceType"] == "official" for event in events)
    directory = len(events) - official
    mapped = sum("lat" in venue for venue in venues)
    print(
        f"validated {len(venues)} venues ({mapped} mapped), "
        f"{len(events)} events ({official} official, {directory} directory), "
        f"{len(resources)} make-art resources"
    )

if __name__ == "__main__":
    main()
