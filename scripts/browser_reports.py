"""The Technical Library: its index, the encrypted-math post and its Markdown copy, the old /reports addresses, the
earworm sample, an unknown post, and the investigation page."""

import os
import re
import subprocess
from pathlib import Path

from playwright.sync_api import expect

from browser_frame import ENCRYPTED_QUESTION
from browser_kit import assert_landmarks, assert_no_sideways, download_text, journey, open_live, path_of
from browser_run import ROOT

# The earworm sample's question, and its banner (routes/Run.tsx in sample mode).
EARWORM = "Why do some songs get stuck in your head?"
SAMPLE_BANNER = "Sample report adapted from the public earworm lab."
# copy.docs.ts PAGE.earworm, PAGE.download.
EARWORM_TITLE = "Earworm sample report | Rabbithole"
DOWNLOAD = "Download Markdown"


def expected_markdown(slug):
    """The study's Markdown as content/study-markdown.ts writes it: the download must be exactly this."""
    script = ("const m = await import(process.argv[1]); const s = await import(process.argv[2]);"
              "process.stdout.write(m.studyMarkdown(s.STUDIES.find((x) => x.slug === process.argv[3])));")
    src = ROOT / "apps/web/src/content"
    return subprocess.run(["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", script,
                           (src / "study-markdown.ts").as_uri(), (src / "study.ts").as_uri(), slug],
                          check=True, capture_output=True, text=True, cwd=ROOT).stdout


# The library's one post (copy.docs.ts REPORTS, content/library.ts) and the parts of a post (study-markdown.ts DOC, PARTS).
POST = "/library/encrypted-math"
PARTS = ["The goal", "The review", "The question", "The experiment", "The runs", "The result", "Run history",
         "What the agent received"]
CHECK = "Check it yourself"
# Anything that reads as a date: a month, a year, or an ISO day.
DATE = re.compile(r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d|\b(?:19|20)\d\d\b|\d{4}-\d{2}-\d{2}")
# Where each title and the line's dot stand, to compare before and after the line draws.
PLACES = """() => [...document.querySelectorAll('main h1, main h2, .lib-number, .lib-counts, .lib-read a')]
    .map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })"""


def check_reports_index(browser, origin):
    """/library: the Technical Library with its one post leading the page: the question, its result and counts, one way
    in. No date anywhere, no link to /investigation (the owner took it off) and none to the two unlisted posts. The thin
    line draws itself once without moving anything, and is simply there under reduced motion."""
    with journey(browser, origin, 1440, motion="no-preference") as (_, page):
        page.goto(origin + "/library")
        page.wait_for_function("() => document.querySelector('.lib-number')")
        before = page.evaluate(PLACES)
        expect(page.locator(".lib-cover")).to_have_count(2)
        expect(page.locator(".lib-cover")).to_have_count(0, timeout=4000)
        after = page.evaluate(PLACES)
        assert before == after, f"the page moved while the line drew: {before} then {after}"
        for piece in (".lib-in", ".lib-turn"):
            box = page.locator(piece).bounding_box()
            assert box and box["width"] > 0 and box["x"] < page.locator(".lib-lead").bounding_box()["x"], f"{piece} is not drawn left of the post"
        dot = page.locator(".lib-number").evaluate("el => getComputedStyle(el, '::before').backgroundColor")
        assert dot not in ("rgba(0, 0, 0, 0)", "transparent"), "the line has no dot at the result"
        assert_no_sideways(page, "/library while its line draws")

        expect(page.get_by_role("heading", level=1, name="Technical Library")).to_be_visible()
        expect(page).to_have_title("Technical Library | Rabbithole")
        assert_landmarks(page, "The Technical Library")
        posts = page.get_by_role("region", name="Posts")
        expect(posts.get_by_role("heading", level=2, name=ENCRYPTED_QUESTION)).to_be_visible()
        expect(posts.get_by_text("≥ 0.5 bit", exact=True)).to_be_visible()
        expect(posts.locator(".lib-outcome")).to_contain_text("Median precision gain · Target met")
        expect(posts.locator(".lib-counts")).to_have_text("61 sources · 12 searches · 3 runs · 19 to 20 hours")
        expect(posts.locator(".lib-kind")).to_have_text(re.compile(r"^Study\s*·\s*,?\s*Cryptography$"))
        hrefs = page.get_by_role("main").get_by_role("link").evaluate_all("els => [...new Set(els.map(el => el.getAttribute('href')))]")
        assert hrefs == [POST], f"the index links {hrefs}, not only its one post"
        assert page.locator("main a[href='/investigation'], main a[href*='scent-trails'], main a[href*='earworms']").count() == 0
        text = page.get_by_role("main").inner_text()
        assert not DATE.search(text), f"the index shows a date: {DATE.search(text).group(0)}"
        assert page.locator("main time").count() == 0, "the index carries a <time>"

        page.get_by_role("link", name="Read the study", exact=True).click()
        expect(page).to_have_url(origin + POST)
        expect(page.get_by_role("heading", level=1, name=ENCRYPTED_QUESTION)).to_be_focused()
        page.go_back()
        expect(page).to_have_url(origin + "/library")
    with journey(browser, origin, 1440) as (_, page):
        open_live(page, origin + "/library")
        expect(page.locator(".lib-cover")).to_have_count(0)
        expect(page.locator(".lib-turn")).to_be_visible()
    print("PASS library index: one post with its result and counts, no date, no /investigation link, the line drawn once without a shift")


def check_encrypted_math(browser, origin):
    """/library/encrypted-math: a post. Its parts are titled without numbers; from 1024px its contents stand at the
    right, named "In this report", and mark the part in view; below 1024px they are not drawn. The Markdown copy is
    offered at the end, after every part, and is byte for byte what study-markdown.ts writes."""
    for width in (1440, 1024):
        with journey(browser, origin, width) as (_, page):
            open_live(page, origin + POST)
            expect(page.get_by_role("heading", level=1, name=ENCRYPTED_QUESTION)).to_be_visible()
            contents = page.get_by_role("navigation", name="In this report")
            expect(contents).to_be_visible()
            expect(contents.get_by_role("link")).to_have_text(PARTS + [CHECK])
            box = contents.bounding_box()
            column = page.locator("main h1").bounding_box()
            assert box["x"] >= column["x"] + column["width"] and box["x"] + box["width"] <= width, f"the contents are not at the right at {width}px: {box}"
            current = contents.locator("[aria-current]")
            expect(current).to_have_count(1)
            expect(current).to_have_text("The goal")
            expect(current).to_have_attribute("aria-current", "location")
            page.locator("#history").scroll_into_view_if_needed()
            page.evaluate("document.getElementById('history').scrollIntoView()")
            expect(current).to_have_text("Run history")
            expect(contents).to_be_in_viewport()
            contents.get_by_role("link", name="The review", exact=True).click()
            expect(page).to_have_url(origin + POST + "#review")
            expect(current).to_have_text("The review")
            assert_no_sideways(page, f"{POST} at {width}px")
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + POST)
        expect(page).to_have_title("Rounding together · Recorded study | Rabbithole")
        assert_landmarks(page, "The encrypted-math post")
        headings = page.locator("main h2").all_inner_texts()
        assert headings[:len(PARTS)] == PARTS and headings[len(PARTS)] == CHECK, f"the parts are titled {headings}"
        assert not any(re.match(r"\s*\d", h) for h in headings), f"a part keeps its number: {headings}"
        # The Markdown copy comes at the end, after every part, beside what else a reader can check.
        button = page.get_by_role("button", name=DOWNLOAD, exact=True)
        expect(button).to_have_count(1)
        assert button.evaluate("el => !!el.closest('#check') && !!(document.getElementById('received').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)"), \
            "Download is not at the end of the post"
        assert page.locator("main a[href*='scent-trails'], main a[href*='earworms'], main time").count() == 0
        name, text = download_text(page, button)
        assert name == "rabbithole-encrypted-math.md", f"Unexpected report filename: {name}"
        assert text == expected_markdown("encrypted-math"), "The downloaded Markdown differs from study-markdown.ts"
        expect(page.get_by_role("status").filter(has_text="Download started")).to_have_count(1)
        expect(button).to_have_accessible_name(DOWNLOAD)
        # The address the record names is shown as it was sent, and leads to the post's own address.
        received = page.locator("#received").get_by_role("link", name="rabbitholelabs.dev/reports/encrypted-math", exact=True)
        expect(received).to_have_attribute("href", POST)
        expect(page.get_by_role("main").get_by_role("link", name="Talk to us", exact=True)).to_have_attribute("href", "/talk")
    for width in (390, 360):
        with journey(browser, origin, width, 800) as (_, page):
            open_live(page, origin + POST)
            expect(page.get_by_role("navigation", name="In this report")).to_be_hidden()
            expect(page.get_by_role("button", name=DOWNLOAD, exact=True)).to_have_count(1)
            page.mouse.wheel(0, 30000)
            page.wait_for_timeout(300)
            assert_no_sideways(page, f"{POST} at {width}px")
    print("PASS encrypted-math post: contents at the right from 1024px marking the part in view, none on phones; no numbered headings; Download at the end, exactly as the record writes it")


def check_moved_addresses(browser, origin):
    """/reports and /reports/<slug> moved to /library for good: the host answers each with a 308 to its new address, and
    the app itself sends an old path on in place (the dev server, a history entry from before the move)."""
    with journey(browser, origin, 1280) as (_, page):
        for old, new, heading in (("/reports", "/library", "Technical Library"), ("/reports/encrypted-math", POST, ENCRYPTED_QUESTION),
                                  ("/reports/scent-trails", "/library/scent-trails", None), ("/reports/earworms", "/library/earworms", EARWORM)):
            response = open_live(page, origin + old)
            assert response.status == 200, f"{old} answered {response.status}"
            first = response.request.redirected_from
            assert first is not None and first.response().status == 308, f"{old} was not sent on with a 308"
            assert path_of(page) == new, f"{old} landed on {path_of(page)}, not {new}"
            if heading:
                expect(page.get_by_role("heading", level=1, name=heading, exact=True)).to_be_visible()
            else:
                expect(page.locator("main h1")).to_have_count(1)
                expect(page.get_by_role("heading", level=1, name="This report does not exist.")).to_have_count(0)
    # A server that hands the app every path, as the dev server does: the app moves the address itself, in place.
    index = (Path(os.environ.get("RH_DIST") or ROOT / "apps/web/dist") / "index.html").read_text()
    with journey(browser, origin, 1280) as (context, page):
        context.route(f"{origin}/reports/**", lambda route: route.fulfill(content_type="text/html", body=index))
        page.goto(origin + "/library")
        entries = page.evaluate("history.length")
        open_live(page, origin + "/reports/encrypted-math?utm_source=x#result")
        assert path_of(page) == POST + "?utm_source=x#result", f"the app left the old address: {path_of(page)}"
        expect(page.get_by_role("heading", level=1, name=ENCRYPTED_QUESTION)).to_be_visible()
        assert page.evaluate("history.length") == entries + 1, "the old address stayed in the history"
        # Back to an entry from before the move opens the new screen.
        page.evaluate("history.pushState(null, '', '/reports'); dispatchEvent(new PopStateEvent('popstate'))")
        expect(page.get_by_role("heading", level=1, name="Technical Library")).to_be_visible()
    print("PASS moved addresses: /reports and each /reports/<slug> land on /library with a 308, and in the app itself")


def check_earworm_sample(browser, origin):
    """/library/earworms: the run page in sample mode, one main, its own title, and its Markdown copy."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/library/earworms")
        expect(page.get_by_role("heading", level=1, name=EARWORM, exact=True)).to_be_visible()
        expect(page.get_by_text(SAMPLE_BANNER, exact=True)).to_be_visible()
        expect(page).to_have_title(EARWORM_TITLE)
        assert_landmarks(page, "The earworm sample")
        name, text = download_text(page, page.get_by_role("button", name=DOWNLOAD, exact=True))
        assert name == "rabbithole-example-earworms.md", f"Unexpected report filename: {name}"
        assert EARWORM in text and "Inner Voice Fit" in text, "The sample's Markdown is missing its question or its candidate"
        expect(page.get_by_role("button", name="Cancel dig")).to_have_count(0)
        expect(page.get_by_text("Estimated cost", exact=True)).to_have_count(0)
    print("PASS earworm sample: one main, its title, rabbithole-example-earworms.md with the question and the survivor")


def check_earworm_back_link(browser, origin):
    """The sample's `Back to the homepage` link goes where its words and its address say: the homepage."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/library/earworms")
        back = page.get_by_role("link", name="Back to the homepage")
        expect(back).to_have_attribute("href", "/")
        back.click()
        expect(page).to_have_url(origin + "/")
    print("PASS earworm sample: Back to the homepage opens the homepage")


def check_unknown_report(browser, origin):
    """An unknown report slug arrives as the app (status 200) and shows its not-found screen, marked noindex."""
    with journey(browser, origin, 1280) as (_, page):
        response = page.goto(origin + "/library/no-such-report")
        assert response.status == 200, response.status
        expect(page.get_by_role("heading", level=1, name="This page does not exist.")).to_be_visible()
        expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
        expect(page).to_have_title("Page not found | Rabbithole")
        assert_landmarks(page, "An unknown report")
        page.get_by_role("link", name=re.compile(r"^Open the encrypted-math report\b")).click()
        expect(page).to_have_url(origin + POST)
        expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(0)
    print("PASS unknown report: status 200, the app's not-found words, noindex while it shows")


def check_investigation(browser, origin):
    """/investigation: the featured study's seven steps on one page, opened at its own address."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/investigation")
        expect(page.get_by_role("heading", level=1, name="One investigation, start to finish")).to_be_visible()
        steps = page.get_by_role("list", name="Steps of the investigation").locator(":scope > li")
        expect(steps).to_have_count(7)
        # Each step is named by its own heading.
        named = steps.evaluate_all("els => els.map(li => { const id = li.getAttribute('aria-labelledby'); const h = id && document.getElementById(id); return !!h && li.querySelector('h2') === h; })")
        assert all(named), f"Steps not labelled by their own heading: {named}"
        expect(page).to_have_title("One investigation | Rabbithole")
        assert_landmarks(page, "The investigation")
    print("PASS investigation: seven steps on one page, at its own address")
