#!/usr/bin/env python3
"""Re-verify canonical current/upcoming exhibitions against first-party sources.

This is deliberately conservative. It does not discover or rewrite exhibition
facts. It revisits source URLs already curated into current exhibition layers
and advances ``lastVerified`` only when the source is first-party, fetchable,
robots permits access, and the exhibition title is still present in the page
text. Failed or ambiguous checks preserve the last-good record unchanged.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import time
import unicodedata
from calendar import monthrange
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
MELBOURNE_TZ = ZoneInfo("Australia/Melbourne")
USER_AGENT = "hangabout-programme-reverify/0.1 (+https://github.com/MusicOfScience/hangabout)"
TIMEOUT = 20
CHECK_RECORD_INTERVAL_DAYS = 7
CURRENT_EVENT_FILES = ("events-current.json", "events-current-coverage.json")
TIMED_EVENT_FILE = "programme-events.json"
MONTHS = ("january", "february", "march", "april", "may", "june", "july", "august",
          "september", "october", "november", "december")
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
# Characters of normalised page text either side of a title that count as "beside" it.
TIMED_WINDOW_BEFORE = 300
TIMED_WINDOW_AFTER = 900
# Characters either side of a matching date in which its start time must appear.
TIME_BESIDE_BEFORE = 250
TIME_BESIDE_AFTER = 300


class TextParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.text: list[str] = []
        self._ignored_depth = 0

    def handle_starttag(self, tag: str, attrs):
        if tag.lower() in {"script", "style", "noscript"}:
            self._ignored_depth += 1

    def handle_endtag(self, tag: str):
        if tag.lower() in {"script", "style", "noscript"} and self._ignored_depth:
            self._ignored_depth -= 1

    def handle_data(self, data: str):
        if not self._ignored_depth:
            self.text.append(data)


def normalise_text(value: str) -> str:
    value = html.unescape(value)
    value = unicodedata.normalize("NFKD", value)
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = value.casefold().replace("&", " and ")
    return re.sub(r"[^a-z0-9]+", " ", value).strip()


def page_contains_title(page_text: str, title: str) -> bool:
    wanted = normalise_text(title)
    haystack = normalise_text(page_text)
    return bool(wanted) and wanted in haystack


def source_host(url: str) -> str:
    return urlparse(url).netloc.lower().removeprefix("www.")


def load_blocked_reference_hosts() -> set[str]:
    policy = json.loads((ROOT / "sources" / "source-policy.json").read_text(encoding="utf-8"))
    return {
        source_host(str(source.get("url", "")))
        for source in policy.get("referenceSources", [])
        if source.get("automationAllowed") is False and source.get("url")
    }


def robots_allows(url: str) -> tuple[bool, str]:
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    parser = RobotFileParser()
    parser.set_url(robots_url)
    # RobotFileParser.read() announces itself as Python-urllib, which some galleries
    # refuse outright, and it then treats the refusal as "disallow everything". Ask
    # with the same honest user agent as the page request and keep its status rules.
    try:
        request = Request(robots_url, headers={"User-Agent": USER_AGENT})
        with urlopen(request, timeout=TIMEOUT) as response:
            parser.parse(response.read(500_000).decode("utf-8", errors="replace").splitlines())
    except HTTPError as exc:
        if exc.code in (401, 403) or exc.code >= 500:
            return False, f"robots unavailable: HTTP {exc.code}"
        parser.parse([])  # No robots file is published, so nothing is disallowed.
    except Exception as exc:  # pragma: no cover - live network evidence
        return False, f"robots unavailable: {type(exc).__name__}"
    return parser.can_fetch(USER_AGENT, url), robots_url


def fetch_page_text(url: str) -> str:
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"})
    with urlopen(request, timeout=TIMEOUT) as response:
        content_type = response.headers.get("Content-Type", "")
        if "html" not in content_type.lower():
            raise RuntimeError(f"unexpected content type {content_type!r}")
        body = response.read(2_000_000).decode(response.headers.get_content_charset() or "utf-8", errors="replace")
    parser = TextParser()
    parser.feed(body)
    return " ".join(parser.text)


def needs_verification(last_verified: object, checked: str, interval_days: int = CHECK_RECORD_INTERVAL_DAYS) -> bool:
    try:
        return (date.fromisoformat(checked) - date.fromisoformat(str(last_verified))).days >= interval_days
    except (TypeError, ValueError):
        return True


def exhibition_end_boundary(value: str) -> date:
    if re.fullmatch(r"\d{4}-\d{2}", value):
        year, month = map(int, value.split("-"))
        return date(year, month, monthrange(year, month)[1])
    return date.fromisoformat(value)


def _day_pattern(day: date) -> str:
    """One published date in normalised text; a contradictory weekday or year never matches."""
    weekday = WEEKDAYS[day.weekday()]
    other_weekdays = "|".join(f"{name}|{name[:3]}" for name in WEEKDAYS if name != weekday)
    not_other_weekday = "".join(f"(?<!\\b{name} )" for name in other_weekdays.split("|"))
    month = f"{MONTHS[day.month - 1][:3]}(?:{MONTHS[day.month - 1][3:]}|t)?" if day.month != 5 else "may"
    number = f"0?{day.day}(?:st|nd|rd|th)?"
    year = f"(?! (?!{day.year}\\b)20\\d\\d\\b)"
    short_year = f"(?: {day.year % 100}(?= \\d| *$))?"  # "Sat 6 Feb 27, 12pm"
    return f"{not_other_weekday}\\b(?:{number} (?:of )?{month}|{month} {number})\\b{year}{short_year}"


def _date_patterns(start: date, end: date) -> list[str]:
    """Alternatives that each prove the whole published date or date range."""
    if start == end:
        return [_day_pattern(start)]
    joined = f"{_day_pattern(start)}.{{0,60}}?{_day_pattern(end)}"
    if (start.year, start.month) != (end.year, end.month):
        return [joined]
    # "11-17 Jan" publishes the month once.
    return [joined, f"\\b0?{start.day}(?:st|nd|rd|th)? (?:to |and )?(?:{WEEKDAYS[end.weekday()]} )?{_day_pattern(end)}"]


def _time_pattern(value: str) -> str:
    hour, minute = map(int, value.split(":"))
    twelve = hour % 12 or 12
    meridiem = "pm" if hour >= 12 else "am"
    minutes = f" {minute:02d}" if minute else "(?: 00)?"
    # "6 30 8 00pm" (6.30-8.00pm) states the meridiem once, after the finish time.
    finish = r"(?: to)? \d{1,2}(?: \d\d)?"
    noon = "|12 noon|noon" if value == "12:00" else ""
    return f"(?<!\\b\\d )(?<!\\b\\d\\d )\\b(?:0?{twelve}{minutes}(?:{finish})? ?(?:{meridiem}|{meridiem[0]} m)\\b{noon})" \
        + (f"|\\b{hour:02d} {minute:02d}\\b" if hour > 12 else "") \
        + (f"|(?<!\\b\\d )(?<!\\b\\d\\d )\\b0?{twelve}{minutes}{finish} ?pm\\b" if meridiem == "am" else "")


def _finish_contradicts(text: str, end_time: str | None) -> bool:
    """True when a finish time directly follows the start time and is not the saved one."""
    published = re.match(r"(?: to| until)? (\d{1,2})(?: ([0-5]\d))? ?([ap])m\b", text)
    if not end_time or not published:
        return False
    hour = int(published[1]) % 12 + (12 if published[3] == "p" else 0)
    return f"{hour:02d}:{published[2] or '00'}" != end_time


def timed_event_evidence(page_text: str, event: dict, checked: str = "") -> str:
    """Classify what a first-party page currently says about one timed event."""
    page = normalise_text(page_text)
    title = normalise_text(event.get("sourceTitle") or event.get("title", ""))
    positions = [match.start() for match in re.finditer(rf"\b{re.escape(title)}\b", page)] if title else []
    if not positions:
        return "title-not-found"

    start = date.fromisoformat(event["startDate"])
    end = date.fromisoformat(event.get("endDate") or event["startDate"])
    dates = _date_patterns(start, end)
    start_time = event.get("startTime")
    cancelled = r"\b(?:cancelled|canceled|postponed|rescheduled)\b"
    outcome = "dates-need-review"
    for position in positions:
        # Text opens with the page's own <title>. When that is this event, the whole
        # page is about it; on a listing page only the text beside the title counts.
        window = page if position == 0 else \
            page[max(0, position - TIMED_WINDOW_BEFORE):position + len(title) + TIMED_WINDOW_AFTER]
        if re.search(cancelled, page[max(0, position - 80):position + len(title) + 200]):
            return "cancellation-needs-review"
        for match in (found for pattern in dates for found in re.finditer(pattern, window)):
            before = window[max(0, match.start() - TIME_BESIDE_BEFORE):match.start()]
            after = window[match.end():match.end() + TIME_BESIDE_AFTER]
            if re.search(cancelled, before[-40:] + " | " + after[:40]):
                return "cancellation-needs-review"
            if not start_time:
                return "verified"
            # Nearest published time first: after the date, then before it.
            pattern = _time_pattern(start_time)
            following = re.search(pattern, after)
            preceding = list(re.finditer(pattern, before))
            text, time = (after, following) if following else (before, preceding[-1] if preceding else None)
            if time and not _finish_contradicts(text[time.end():], event.get("endTime")):
                return "verified"
            outcome = "time-needs-review"
    return outcome


def reverify_timed(events: list[dict], checked: str, **kwargs) -> list[dict]:
    """Recheck upcoming talks and events: title, date and start time must sit together."""
    return reverify(events, checked, evidence=timed_event_evidence, **kwargs)


def exhibition_evidence(page_text: str, event: dict, checked: str = "") -> str:
    """Confirm a show from its saved date wording, or from the same dates written another way."""
    page = normalise_text(page_text)
    title = normalise_text(event.get("sourceTitle") or event.get("title", ""))
    positions = [match.start() for match in re.finditer(rf"\b{re.escape(title)}\b", page)] if title else []
    if not positions:
        return "title-not-found"

    confirmed = page_contains_title(page_text, event.get("sourceDateText") or "")
    start, end = str(event.get("startDate", "")), str(event.get("endDate", ""))
    if not confirmed and len(start) == len(end) == 10:
        patterns = _date_patterns(date.fromisoformat(start), date.fromisoformat(end))
        if start <= checked:  # Once a show is open, many galleries publish only its last day.
            weekday = WEEKDAYS[date.fromisoformat(end).weekday()]
            patterns.append(rf"\b(?:until|closes|closing|ends) (?:on )?(?:{weekday} |{weekday[:3]} )?{_day_pattern(date.fromisoformat(end))}")
        for position in positions:
            window = page if position == 0 else \
                page[max(0, position - TIMED_WINDOW_BEFORE):position + len(title) + TIMED_WINDOW_AFTER]
            confirmed = confirmed or any(re.search(pattern, window) for pattern in patterns)
    if not confirmed:
        return "dates-need-review"
    if any(re.search(r"\b(?:cancelled|canceled|postponed|rescheduled)\b",
                     page[max(0, position - 80):position + len(title) + 200]) for position in positions):
        return "cancellation-needs-review"
    return "verified"


def reverify(
    events: list[dict],
    checked: str,
    *,
    fetcher=fetch_page_text,
    robots=robots_allows,
    delay: float = 0.0,
    blocked_hosts: set[str] | None = None,
    evidence=exhibition_evidence,
    interval_days: int = CHECK_RECORD_INTERVAL_DAYS,
) -> list[dict]:
    today = date.fromisoformat(checked)
    blocked = blocked_hosts if blocked_hosts is not None else load_blocked_reference_hosts()
    page_cache: dict[str, tuple[str, str]] = {}
    robots_cache: dict[str, tuple[bool, str]] = {}
    results: list[dict] = []

    candidates = [
        event for event in events
        if event.get("sourceType") == "official"
        # Heide exhibitions, but not its talks, are handled by the structured feed.
        and (evidence is not exhibition_evidence or event.get("venueId") != "heide-museum-modern-art")
        and isinstance(event.get("sourceUrl"), str)
        and event.get("sourceUrl")
        and exhibition_end_boundary(event.get("endDate") or event["startDate"]) >= today
    ]

    for index, event in enumerate(candidates):
        url = event["sourceUrl"]
        result = {"id": event.get("id"), "sourceUrl": url, "status": "unknown", "changed": False}

        if source_host(url) in blocked:
            result["status"] = "skipped-policy"
            results.append(result)
            continue

        source_date_text = event.get("sourceDateText")
        has_wording = isinstance(source_date_text, str) and source_date_text.strip()
        has_exact_dates = len(str(event.get("startDate", ""))) == len(str(event["endDate"])) == 10
        if evidence is exhibition_evidence and not has_wording and not has_exact_dates:
            result["status"] = "missing-date-evidence"
            results.append(result)
            continue

        if url not in robots_cache:
            robots_cache[url] = robots(url)
        allowed, robots_note = robots_cache[url]
        result["robots"] = robots_note
        if not allowed:
            # Access we could not establish is not the same as access refused.
            result["status"] = "robots-unavailable" if robots_note.startswith("robots unavailable") else "skipped-robots"
            results.append(result)
            continue

        if url not in page_cache:
            try:
                page_cache[url] = ("ok", fetcher(url))
            except Exception as exc:  # pragma: no cover - live network evidence
                page_cache[url] = ("error", f"{type(exc).__name__}: {exc}")
            if delay and index < len(candidates) - 1:
                time.sleep(delay)

        fetch_status, payload = page_cache[url]
        if fetch_status != "ok":
            result["status"] = "fetch-error"
            result["error"] = payload
            results.append(result)
            continue

        result["status"] = evidence(payload, event, checked)
        if result["status"] != "verified":
            results.append(result)
            continue

        if needs_verification(event.get("lastVerified"), checked, interval_days):
            event["lastVerified"] = checked
            result["changed"] = True
        results.append(result)

    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Re-verify canonical current/upcoming exhibitions")
    parser.add_argument("--report", type=Path, default=ROOT / "generated/programme-reverify.json")
    parser.add_argument("--now", default=datetime.now(MELBOURNE_TZ).date().isoformat())
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--delay", type=float, default=1.0)
    parser.add_argument("--only", choices=("exhibitions", "timed"), help="recheck one kind of listing")
    parser.add_argument("--interval-days", type=int, default=CHECK_RECORD_INTERVAL_DAYS,
                        help="advance a confirmed record once its last check is this old")
    args = parser.parse_args()

    names = {"exhibitions": CURRENT_EVENT_FILES, "timed": (TIMED_EVENT_FILE,)}.get(
        args.only, (*CURRENT_EVENT_FILES, TIMED_EVENT_FILE))
    results: list[dict] = []
    for name in names:
        path = ROOT / "data" / name
        if not path.exists():
            continue
        events = json.loads(path.read_text(encoding="utf-8"))
        check = reverify_timed if name == TIMED_EVENT_FILE else reverify
        file_results = check(events, args.now, delay=args.delay, interval_days=args.interval_days)
        for result in file_results:
            result["file"] = name
        results.extend(file_results)
        if args.apply:
            path.write_text(json.dumps(events, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    payload = {
        "generatedAt": args.now,
        "mode": "apply" if args.apply else "report-only",
        "policy": "canonical first-party source URLs only; reference-only hosts blocked; published title and date (and start time for timed events) required; preserve on ambiguity",
        "summary": {
            "checked": len(results),
            "verified": sum(item["status"] == "verified" for item in results),
            "changed": sum(item.get("changed") is True for item in results),
            "preserved": sum(item["status"] != "verified" for item in results),
        },
        "results": results,
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for name in names:
        rows = [item for item in results if item["file"] == name]
        print(f"{name}: {sum(item['status'] == 'verified' for item in rows)}/{len(rows)} confirmed")
        for item in rows:
            if item["status"] != "verified":
                print(f"  - {item['status']}: {item['id']} {item['sourceUrl']} {item.get('error', '')}".rstrip())
    unconfirmed = [item for item in results if item["status"] != "verified"]
    if os.environ.get("GITHUB_ACTIONS") and unconfirmed:
        # One annotation puts the full list on the run's summary page.
        listing = "%0A".join(f"{item['status']}: {item['id']}" for item in unconfirmed)
        print(f"::warning title={len(unconfirmed)} listings not confirmed::{listing}")
    print(
        f"programme reverify: {payload['summary']['verified']}/{payload['summary']['checked']} verified, "
        f"{payload['summary']['changed']} verification dates advanced, {payload['summary']['preserved']} preserved"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
