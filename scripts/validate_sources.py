#!/usr/bin/env python3
"""Validate hangabout source policy without making network requests."""

from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def require(condition: bool, message: str):
    if not condition:
        raise AssertionError(message)


def host(url: str) -> str:
    parsed = urlparse(url)
    require(parsed.scheme == "https" and bool(parsed.netloc), f"invalid https URL: {url}")
    return parsed.netloc.lower().removeprefix("www.")


def main():
    policy = load(ROOT / "sources" / "source-policy.json")
    indexes = load(ROOT / "sources" / "official-indexes.json")

    reference = policy.get("referenceSources", [])
    refresh_sources = policy.get("refreshSources", [])
    blocked_hosts = {
        host(source["url"])
        for source in reference
        if source.get("automationAllowed") is False
    }

    venue_files = [
        ROOT / "data" / "venues.json",
        ROOT / "data" / "venues-extra.json",
        ROOT / "data" / "venues-major.json",
        ROOT / "data" / "venues-current.json",
    ]
    venue_ids = {
        venue["id"]
        for path in venue_files
        if path.exists()
        for venue in load(path)
    }

    seen = set()
    for source in indexes:
        venue_id = source.get("venueId")
        require(venue_id in venue_ids, f"official index references unknown venue: {venue_id}")
        require(venue_id not in seen, f"duplicate official index for {venue_id}")
        seen.add(venue_id)
        require(source.get("automationAllowed") is True, f"official index must explicitly allow automation: {venue_id}")
        source_host = host(source.get("indexUrl", ""))
        require(source_host not in blocked_hosts, f"blocked reference host placed in automated indexes: {source_host}")
        patterns = source.get("includePathPatterns", [])
        require(isinstance(patterns, list) and patterns, f"{venue_id}: includePathPatterns must be non-empty")
        require(all(isinstance(p, str) and p.startswith("/") for p in patterns), f"{venue_id}: bad path pattern")
        exclusions = source.get("excludePathSuffixes", [])
        require(isinstance(exclusions, list) and all(isinstance(p, str) and p.startswith("/") and p.strip("/") for p in exclusions),
                f"{venue_id}: bad excludePathSuffixes")
        if "candidateLimit" in source:
            limit = source["candidateLimit"]
            require(type(limit) is int and limit > 0, f"{venue_id}: candidateLimit must be a positive integer")

    for source in reference:
        require(source.get("automationAllowed") is False, f"reference source must be automation-disabled: {source.get('id')}")
        require(str(source.get("reason", "")).strip(), f"reference source needs a reason: {source.get('id')}")

    for source in refresh_sources:
        require(source.get("automationAllowed") is True, f"refresh source must explicitly allow automation: {source.get('id')}")
        refresh_host = source.get("host", "").lower().removeprefix("www.")
        require(refresh_host and "." in refresh_host, f"refresh source needs a valid host: {source.get('id')}")
        require(refresh_host not in blocked_hosts, f"blocked reference host placed in refresh sources: {refresh_host}")
        require(str(source.get("use", "")).strip(), f"refresh source needs a documented use: {source.get('id')}")

    venue_refresh = policy.get("venueRefreshSources", [])
    seen.clear()
    for source in venue_refresh:
        venue_id = source.get("venueId")
        require(venue_id in venue_ids and venue_id not in seen, f"invalid or duplicate venue refresh ID: {venue_id}")
        seen.add(venue_id)
        require(source.get("automationAllowed") is True, f"venue refresh must explicitly allow automation: {venue_id}")
        require(host(source.get("url", "")) not in blocked_hosts, f"blocked host in venue refresh: {venue_id}")
        require(str(source.get("use", "")).strip(), f"venue refresh needs a documented use: {venue_id}")

    print(f"validated {len(indexes)} automated first-party indexes; {len(refresh_sources)} scheduled refresh sources; {len(reference)} reference-only sources blocked from automation")


if __name__ == "__main__":
    main()
