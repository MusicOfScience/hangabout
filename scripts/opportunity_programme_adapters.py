"""Adapters for reviewed grant and prize pages that publish one current round each.

A round is reported open only when the page publishes its dates and also shows evidence for
that round: an application link of its own, or an explicit open label. A link to a general
login portal never counts by itself.
"""

import re
from datetime import datetime
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from opportunity_adapters import (
    MELBOURNE, MONEY, MONTH_DATE, SYDNEY, amount, application, eligibility, entry, links,
    local_date, local_instant, money, override_status, page_text, require, timing,
)

PERTH, DARWIN, HOBART, LONDON = "Australia/Perth", "Australia/Darwin", "Australia/Hobart", "Europe/London"
DAY = rf"(?:\w+ )?({MONTH_DATE})"


def fee(value, currency="AUD"):
    return {"applicationFee": {"amount": value, "currency": currency}}


def labelled_link(html, url, label, host):
    """First https link with exactly this label on the host or one of its subdomains."""
    for link, text in links(html, url):
        parts = urlsplit(link)
        name = parts.hostname or ""
        if (parts.scheme == "https" and (name == host or name.endswith(f".{host}"))
                and re.fullmatch(label, " ".join(text.split()), re.I)):
            return link
    return None


def round_status(now, zone, closing, evidence, *, opening=None, opens_at=None, deadline=None):
    today = now.astimezone(ZoneInfo(zone)).date()
    if today > closing or deadline and now >= deadline:
        return "closed"
    if opens_at and now < opens_at or opening and today < opening:
        return "forthcoming"
    # Without a published cutoff time, the last day cannot be confirmed open.
    return "open" if evidence and (deadline or today < closing) else "unknown"


def regional_arts_wa(url, html, now, _supporting_html=None):
    text = page_text(html)
    opening, closing = (local_date(value) for value in
                        require(rf"Opens: {DAY}\s*Closes: {DAY}", text).groups())
    apply_url = labelled_link(html, url, r"apply now", "smartygrants.com.au")
    status = override_status(text, round_status(now, PERTH, closing, apply_url, opening=opening))
    common = dict(state="WA", countries=["AU"], disciplines=["all"])
    path = urlsplit(url).path.rstrip("/")
    if path.endswith("/nlg"):
        award = amount(require(rf"Funding Amount: Apply for {MONEY}", text)[1])
        ages = require(r"Aged between (\d+)\s*-\s*(\d+), by the closing date", text)
        require(r"Based in regional WA\*? for at least 12 months", text)
        start = local_date(require(rf"projects starting from ({MONTH_DATE})", text)[1])
        return [entry(
            str(closing.year), f"Next Level Fellowships · Regional WA · {closing.year}", url, apply_url,
            ["fellowship", "professional-development"], money(award, "AUD") | {"minimum": award},
            eligibility("state", "Regional Western Australia", "For regionally based young artists and arts workers.",
                        career=["emerging"], residency="Based in regional WA for at least 12 months",
                        age=f"{ages[1]}-{ages[2]} at the closing date", applicantTypes=["individual", "group"],
                        specialistCriteria="ABN registered in regional WA. Groups of 1-3 collaborators.", **common),
            timing(status, opening=opening, closing=closing, commencement=start, local_zone=PERTH, duration="One year"),
            f"${award:,} fellowships for young regional WA artists ({ages[1]}-{ages[2]}) to do a one-year creative or professional development activity.",
            applicationRequirements="Read the guidelines, discuss with the investment team, apply via Apply Now when open.",
            uncertainties="No opening or closing times published.",
        )]
    require(r"postcodes classified as regional", text)
    require(r"Have an active Australian Business Number", text)
    region = "Regional or remote Western Australia (Modified Monash MM2 or above)"
    if path.endswith("/raf-project-grants"):
        cap = amount(require(rf"Funding Amount: Up to {MONEY}", text)[1])
        require(r"There is no minimum grant amount", text)
        start = local_date(require(rf"Projects starting from ({MONTH_DATE})", text)[1])
        return [entry(
            f"{closing.year}-round-{1 if closing.month < 7 else 2}",
            f"Regional Arts Fund Project Grants · Western Australia · {closing.year}", url, apply_url,
            ["artist-grant", "professional-development"],
            money(cap, "AUD", conditions="There is no minimum grant amount."),
            eligibility("state", region, "Regional WA individuals, incorporated not-for-profits and local governments.",
                        residency="Physical address in a regional area (MMM 2+)", applicantTypes=["individual", "organisation"],
                        specialistCriteria="Active ABN registered to your name and location. For-profit companies ineligible.", **common),
            timing(status, opening=opening, closing=closing, commencement=start, local_zone=PERTH),
            f"Federal Regional Arts Fund grants of up to ${cap:,} for arts projects benefitting regional or remote WA artists and communities.",
            applicationRequirements="Talk to the Project Officer first, then apply through the Regional Arts Fund SmartyGrants portal.",
            uncertainties="Closing time not published. The page links to a general grants portal until a round-specific link appears.",
        )]
    if not path.endswith("/quick-response-grant"):
        raise ValueError("unreviewed Regional Arts WA page")
    individual, organisation = map(amount, require(
        rf"Up to {MONEY} for individuals and Up to {MONEY} for organisations", text).groups())
    recurrence = require(r"Monthly rounds (\w+)\s*[-–]\s*(\w+) each year", text)
    return [entry(
        f"{closing:%Y-%m}", f"Regional Arts Fund Quick Response Grants · Western Australia · {closing:%B %Y}", url, apply_url,
        ["artist-grant", "professional-development"],
        money(individual, "AUD", conditions=f"Up to ${individual:,} for individuals and up to ${organisation:,} for organisations."),
        eligibility("state", region, "For regional WA artists, groups, incorporated not-for-profits and local governments.",
                    residency="Live in a regional postcode (MMM 2+)", applicantTypes=["individual", "group", "organisation"],
                    specialistCriteria="Active ABN registered to your name and location.", **common),
        timing(status, opening=opening, closing=closing, local_zone=PERTH,
               duration="Projects start 2 to 12 weeks after the round closes",
               recurrence=f"Monthly rounds {recurrence[1]} to {recurrence[2]}"),
        "Small grants for regional WA artists for professional development, small projects and urgent opportunities.",
        applicationRequirements="Read guidelines, contact the Investment team, then apply via the Apply Now link while the round is open.",
        uncertainties="Exact opening and closing times are not published.",
    )]


def creative_australia_scheme(url, html, now, _supporting_html=None):
    text = page_text(html)
    first_nations = urlsplit(url).path.endswith("/arts-business-first-nations-business-and-digital-development-fund")
    title = ("Arts Business: First Nations Business and Digital Development Fund" if first_nations
             else "The Marten Bequest Travelling Scholarships")
    label = "Closing date" if first_nations else "Applications close"
    published = require(rf"{label}: {DAY},?(?: at)? (\d{{1,2}}(?::\d{{2}})?[ap]m) (AEDT|AEST)", text)
    deadline = local_instant(local_date(published[1]), published[2], SYDNEY)
    if deadline.tzname() != published[3].upper():
        raise ValueError("published deadline zone conflicts with eastern Australia local time")
    # The apply button is a general login page, so the page's own status label decides.
    badge = re.search(rf"\b(Open|Closed)\s+{re.escape(title)}", text)
    apply_url = labelled_link(html, url, r"apply now", "australiacouncil.fluxx.io")
    opening = local_date(require(rf"Opening date: {DAY}", text)[1]) if first_nations else None
    status = round_status(now, SYDNEY, deadline.date(), apply_url and badge and badge[1] == "Open",
                          opening=opening, deadline=deadline)
    if badge and badge[1] == "Closed" and status != "forthcoming":
        status = "closed"
    status = override_status(text, status)
    register = "Register in Creative Australia’s Application Management System at least two business days before closing, then apply online."
    if first_nations:
        minimum, maximum = map(amount, require(rf"request between {MONEY} and {MONEY} in funding", text).groups())
        require(r"be a First Nations artist or creative worker", text)
        start = local_date(require(rf"Projects can start on or after ({MONTH_DATE})", text)[1])
        return [entry(
            f"{deadline:%Y-%m}", f"{title} · {deadline:%B %Y}", url, apply_url, ["professional-development", "artist-grant"],
            money(maximum, "AUD") | {
                "minimum": minimum, "materials": "Equipment only where it supports a development activity.",
                "otherCosts": "Training, mentoring, marketing, business planning, digital skills and access costs."},
            eligibility("national", "Australia", "Visual arts is an eligible art form. One application only.",
                        disciplines=["all"], citizenship="Australian citizen or permanent resident", residency="Living in Australia",
                        applicantTypes=["individual", "group", "organisation"],
                        specialistCriteria="First Nations artists or creative workers who are sole traders; First Nations-led small organisations."),
            timing(status, opening=opening, deadline=deadline, commencement=start, duration="Up to 12 months"),
            f"${minimum:,}-${maximum:,} for First Nations artists, including visual artists, to build their practice, business and digital skills.",
            applicationRequirements=register, restrictions="First Nations applicants only.",
        )]
    award = amount(require(rf"{MONEY} AUD, paid in quarterly instalments over two years", text)[1])
    year = deadline.year
    disciplines = re.split(r", | and ", require(
        rf"In {year}, the scholarships will provide financial support for the disciplines of ([a-z, ]+)\.", text)[1])
    require(r"Australian citizens only", text)
    ballet = require(r"aged (\d+) – (\d+) years at the closing date for ballet only", text)
    others = require(r"aged (\d+) – (\d+) at the closing date for all other disciplines", text)
    visual = [name for name in disciplines if name in {"painting", "sculpture", "printmaking", "photography"}]
    return [entry(
        str(year), f"The Marten Bequest Scholarships · {year}" + (f" ({', '.join(visual)})" if visual else ""), url, apply_url,
        ["scholarship-bursary", "professional-development", "travel-mobility"],
        money(award, "AUD", conditions=f"${award:,} paid in quarterly instalments over two years."),
        eligibility("national", "Australia", f"{year} categories are {', '.join(disciplines)}.", disciplines=disciplines,
                    citizenship="Australian citizens only", applicantTypes=["individual"],
                    age=f"{others[1]}-{others[2]} at the closing date ({ballet[1]}-{ballet[2]} for ballet)"),
        timing(status, deadline=deadline, duration="Two years"),
        f"${award:,} over two years for young Australian artists to study and develop through travel.",
        applicationRequirements=register, restrictions="May close early if the application limit is reached.",
        uncertainties="Application fee not stated.",
    )]


def ravenswood(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"\b(\d{4}) Key Dates", text)[1]
    opening = local_date(require(rf"Entries open {DAY}", text)[1])
    close = require(rf"Entries close {DAY} at (\d{{1,2}})\.(\d{{2}})([ap]m) (AEDT|AEST)", text)
    deadline = local_instant(local_date(close[1]), f"{close[2]}:{close[3]}{close[4]}", SYDNEY)
    prize = amount(require(rf"Professional Artist Prize – {MONEY}", text)[1])
    professional, emerging, indigenous = map(amount, require(
        rf"{MONEY} for Professional, {MONEY} for Emerging and {MONEY} for Indigenous Emerging", text).groups())
    require(r"open to all women who are Australian Citizens, Permanent Residents", text)
    age = require(rf"must be (\d+) years or over as of ({MONTH_DATE})", text)
    apply_url = application(html, url, "www.ravenswoodartprize.com.au", r"/app/enter/?")
    status = round_status(now, SYDNEY, deadline.date(), apply_url, opening=opening, deadline=deadline)
    return [entry(
        year, f"Ravenswood Australian Women's Art Prize {year}", url, apply_url, ["prize-award"],
        money(prize, "AUD", conditions=(
            f"Three acquisitive category prizes, with ${prize:,} for the Professional Artist Prize. Entry costs ${professional} for "
            f"Professional, ${emerging} for Emerging and ${indigenous} for Indigenous Emerging artists.")) | fee(professional),
        eligibility("national", "Australia", "One category, up to two works, all for sale. Any medium within the size limits.",
                    disciplines=["all"], career=["emerging", "established"], applicantTypes=["individual"],
                    citizenship="Australian citizens or permanent residents, or lived in Australia for the 12 months before closing",
                    age=f"{age[1]}+ at {age[2]}", specialistCriteria="For women artists."),
        timing(override_status(text, status), opening=opening, deadline=deadline, recurrence="annual"),
        f"Annual acquisitive prize for women artists in Australia, any medium including photography and print, with a ${prize:,} top prize.",
        applicationRequirements="Create or use an artist profile, then enter online with images, an artist statement and CV, and pay the fee.",
        uncertainties="Emerging artists can ask for a fee waiver. Check the full terms before entering.",
    )]


def wynne(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"Enter the Wynne Prize (\d{4})", text)[1]
    window = require(rf"Entry forms available online: (\d{{1,2}} [A-Za-z]+) – ({MONTH_DATE})", text)
    closing = local_date(window[2])
    opening = local_date(f"{window[1]} {closing.year}")
    prize = amount(require(rf"Value {MONEY}", text)[1])
    entry_fee = amount(require(rf"{MONEY} handling fee", text)[1])
    resident = require(rf"resident in Australia ({MONTH_DATE}) – ({MONTH_DATE})", text)
    # The gallery says a form link appears on this page once entries open.
    apply_url = labelled_link(html, url, r"(?:.*\bentry form\b.*|enter (?:now|online))", "artgallery.nsw.gov.au")
    status = round_status(now, SYDNEY, closing, apply_url, opening=opening)
    return [entry(
        year, f"Wynne Prize {year}", url, apply_url, ["prize-award"],
        money(prize, "AUD", conditions=f"${prize:,} to the winner. ${entry_fee} handling fee paid by card on the online form.") | fee(entry_fee),
        eligibility("national", "Australia", "Landscape painting (oil, watercolour, acrylic or mixed media, incl. seascapes and cityscapes) or figure sculpture.",
                    disciplines=["painting", "sculpture"], applicantTypes=["individual"],
                    residency=f"Resident in Australia {resident[1]} to {resident[2]} (citizen, permanent resident or other legal right to reside)"),
        timing(override_status(text, status), opening=opening, closing=closing, local_zone=SYDNEY, recurrence="annual"),
        "One of AGNSW's flagship prizes, for landscape painting or figure sculpture, shown alongside the Archibald and Sulman.",
        applicationRequirements="Online entry form and fee, then deliver the original work to the Gallery on the published delivery dates.",
        uncertainties="No closing time given for the online form.",
    )]


def natsiaa(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"\b(\d{4}) Telstra NATSIAA Call for Entries", text)[1]
    dates = sorted({local_date(value) for value in re.findall(
        rf"(?:Closing|Entries close) Midnight ACST (?:\w+ )?({MONTH_DATE})", text, re.I)})
    if not dates:
        raise ValueError("expected a published NATSIAA closing date")
    require(r"free to enter", text)
    require(r"Open to all Aboriginal and Torres Strait Islander artists", text)
    top = amount(require(rf"prize money of {MONEY}", text)[1])
    category = amount(require(rf"each Award Recipient prize money of {MONEY}", text)[1])
    apply_url = application(html, url, "magnt.smartygrants.com.au", rf"/{year}TelstraNATSIAA/?")
    announced = re.search(rf"{year} Telstra NATSIAA Call for Entries are open", text, re.I)
    status = round_status(now, DARWIN, dates[0], apply_url and announced)
    conflict = (" The page also gives " + ", ".join(f"{day.day} {day:%B %Y}" for day in dates[1:]) + "; the earlier date is used here."
                if len(dates) > 1 else "")
    return [entry(
        year, f"Telstra National Aboriginal and Torres Strait Islander Art Awards {year}", url, apply_url, ["prize-award"],
        money(top, "AUD", conditions=f"Telstra Art Award ${top:,}; category awards of ${category:,} each.") | {"minimum": category} | fee(0),
        eligibility("national", "Australia", "One individual work, one collaborative work, or both. Works must be made within 12 months of closing.",
                    disciplines=["painting", "works-on-paper", "3d", "multimedia", "all"], applicantTypes=["individual", "group"],
                    specialistCriteria="Aboriginal and/or Torres Strait Islander artists only, individuals or collectives."),
        timing(override_status(text, status), closing=dates[0], local_zone=DARWIN, recurrence="annual"),
        f"Australia's major national award for First Nations artists, free to enter, with a ${top:,} top award and a ${category:,} Work on Paper category.",
        applicationRequirements="Apply through the SmartyGrants portal.",
        restrictions="Panel members and Telstra and MAGNT staff and their relatives cannot enter.",
        uncertainties=f"Entries close at midnight Darwin time without saying which end of the day.{conflict}",
    )]


def glover(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"Conditions of Entry for the Glover Prize (\d{4})", text)[1]
    published = rf"{DAY} at (\d{{1,2}}:\d{{2}}[ap]m) \((AEST|AEDT)\)"
    opens, closes = (require(rf"Entries {verb} on {published}", text) for verb in ("open", "close"))
    opens_at, deadline = (local_instant(local_date(item[1]), item[2], HOBART) for item in (opens, closes))
    if (opens_at.tzname(), deadline.tzname()) != (opens[3].upper(), closes[3].upper()):
        raise ValueError("published Glover times conflict with Tasmanian local time")
    prize = amount(require(rf"winner receives {MONEY}", text)[1])
    entry_fee = amount(require(rf"administration fee of {MONEY}", text)[1])
    require(r"open to artists from anywhere in the world", text)
    require(r"landscape painting of Tasmania", text)
    apply_url = application(html, url, "www.johnglover.com.au", r"/entry/?")
    status = round_status(now, HOBART, deadline.date(), apply_url, opening=opens_at.date(), opens_at=opens_at, deadline=deadline)
    return [entry(
        year, f"Glover Prize {year}", url, apply_url, ["prize-award"],
        money(prize, "AUD", conditions=f"Winner gets ${prize:,} plus a bronze maquette; acquisitive. The ${entry_fee} fee is per entry and non-refundable.") | fee(entry_fee),
        eligibility("international", "Open to artists anywhere in the world",
                    "A titled landscape painting of Tasmania in any 2D medium, made in the last 12 months and never shown. No AI. Photography and digital work without a painterly element excluded.",
                    disciplines=["painting"], applicantTypes=["individual"]),
        timing(override_status(text, status), opening=opens_at.date(), opens_at=opens_at, deadline=deadline, recurrence="annual"),
        "Major Australian landscape painting prize, for a painting of Tasmania. Finalists exhibit at Evandale.",
        applicationRequirements=f"Online entry only: form, ${entry_fee} fee, one JPEG, artist statement and one-page CV.",
        restrictions="Late or incomplete entries not accepted.",
    )]


def jacksons(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"Enter Jackson['’]s Art Prize (\d{4})", text)[1]
    short_date = r"(\d{1,2} [A-Z][a-z]{2} \d{4})"
    opening, closing = (datetime.strptime(require(pattern, text)[1], "%d %b %Y").date() for pattern in
                        (rf"Submissions open\s*{short_date}", rf"Deadline \(12pm UK\)\s*{short_date}"))
    deadline = local_instant(closing, "12pm", LONDON)
    pounds = r"£(\d+(?:\.\d{2})?)"
    early = require(rf"Early bird · [^£]*?– (\d{{1,2}} [A-Z][a-z]{{2}})\s*{pounds}", text)
    standard = float(require(rf"Standard · [^£]*{pounds}", text)[1])
    prize = amount(require(r"First Prize\s*£([\d,]+)", text)[1])
    require(r"Artists based in the UK or internationally", text)
    apply_url = labelled_link(html, url, r"enter now", "jacksonsart.awardsplatform.com")
    # The awards platform link is a general sign-in page, so require the page's open label.
    labelled_open = re.search(r"Enter · Submissions open\b", text)
    status = round_status(now, LONDON, closing, apply_url and labelled_open, opening=opening, deadline=deadline)
    return [entry(
        year, f"Jackson's Art Prize {year}", url, apply_url, ["prize-award"],
        money(prize, "GBP", conditions=(f"First Prize GBP {prize:,} plus art materials; most other awards are art materials. Entry costs GBP {float(early[2]):g} "
                                        f"early bird to {early[1]}, then GBP {standard:.2f} per entry; five entries for the price of four.")) | fee(standard, "GBP"),
        eligibility("international", "Artists based in the UK or anywhere internationally",
                    "Any 2D medium, any theme. No 3D, digital or AI art, pure photography or giclee prints.",
                    disciplines=["painting", "drawing", "printmaking"], career=["amateur", "emerging", "established"],
                    applicantTypes=["individual"]),
        timing(override_status(text, status), opening=opening, deadline=deadline, recurrence="annual"),
        "International UK-run prize open to Australians for painting, drawing and printmaking, with dedicated intaglio, relief and planographic print awards.",
        applicationRequirements="Create an account on the awards platform, submit one form per artwork with images, bio, statement and details, and pay online.",
        uncertainties="Most prizes are art-materials vouchers rather than cash; shipping of finalist works from Australia not checked.",
    )]


def wyndham_prize(url, html, now, _supporting_html=None):
    text = page_text(html)
    year = require(r"Wyndham Art Prize (\d{4}) Terms and Conditions", text)[1]
    window = require(rf"competition opens at (\d{{1,2}}:\d{{2}}[ap]m) on {DAY} and closes at (\d{{1,2}}:\d{{2}}[ap]m) on {DAY}", text)
    opens_at = local_instant(local_date(window[2]), window[1])
    deadline = local_instant(local_date(window[4]), window[3])
    prize = amount(require(rf"First Prize: {MONEY}", text)[1])
    entry_fee = amount(require(rf"pay the {MONEY}(?:\.\d{{2}})? non-refundable administration fee", text)[1])
    age = require(r"Australian citizens and permanent residents who are aged (\d+) years and above and who have resided in Australia for at least 12 months", text)[1]
    apply_url = application(html, url, "events.humanitix.com", rf"/{year}-wyndham-art-prize-entry/?")
    status = round_status(now, MELBOURNE, deadline.date(), apply_url, opening=opens_at.date(), opens_at=opens_at, deadline=deadline)
    return [entry(
        year, f"Wyndham Art Prize {year}", url, apply_url, ["prize-award", "exhibition-opportunity"],
        money(prize, "AUD", conditions=f"First prize ${prize:,}, with further prizes including one for emerging Wyndham artists. The ${entry_fee} fee is non-refundable.") | fee(entry_fee),
        eligibility("national", "Australia; Local Emerging Artist Prize for Wyndham residents only",
                    "Up to two works within the published size and weight limits. Previous-year winners can enter but cannot win.",
                    disciplines=["painting", "sculpture", "photography", "video", "works-on-paper", "digital-media"],
                    citizenship="Australian citizens or permanent residents", residency="Lived in Australia for at least 12 months",
                    age=f"{age}+", applicantTypes=["individual"]),
        timing(override_status(text, status), opening=opens_at.date(), opens_at=opens_at, deadline=deadline, recurrence="annual"),
        f"National open-media art prize run by Wyndham Art Gallery in Werribee, with a ${prize:,} first prize and a finalists' exhibition.",
        applicationRequirements=f"Pay the ${entry_fee} fee and submit entry details through the Humanitix entry page. Video works need a URL.",
        restrictions="Council staff, Councillors, judges and their families cannot enter.",
        uncertainties="Humanitix has shown a conflicting closing time; the council page's time is used here.",
    )]


PROGRAMME_ADAPTERS = {
    "regional-arts-wa": regional_arts_wa, "creative-australia-scheme": creative_australia_scheme,
    "ravenswood": ravenswood, "wynne": wynne, "natsiaa": natsiaa, "glover": glover, "jacksons": jacksons,
    "wyndham-prize": wyndham_prize,
}
