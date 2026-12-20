"""The recorded reports: the index, the encrypted-math report and its Markdown copy, the earworm sample, an unknown
report, and the investigation page."""

import re
import subprocess

from playwright.sync_api import expect

from browser_frame import ENCRYPTED_QUESTION
from browser_kit import assert_landmarks, download_text, journey, open_live
from browser_run import ROOT

# The earworm sample's question, and its banner (routes/Run.tsx in sample mode).
EARWORM = "Why do some songs get stuck in your head?"
SAMPLE_BANNER = "Sample report adapted from the public earworm lab."
# copy.docs.ts PAGE.earworm, PAGE.download; REPORTS.title, REPORTS.listLabel.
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


def check_reports_index(browser, origin):
    """/reports lists the one listed report, a link to its own address, and under its lead one quiet link to
    /investigation (the only way in to it). The two unlisted reports are not linked from it."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/reports")
        expect(page.get_by_role("heading", level=1, name="Technical Library")).to_be_visible()
        links = page.get_by_role("list", name="The reports").get_by_role("link")
        expect(links).to_have_count(1)
        assert links.evaluate_all("els => els.map(el => el.getAttribute('href'))") == ["/reports/encrypted-math"]
        assert page.locator("main a[href='/reports/scent-trails'], main a[href='/reports/earworms']").count() == 0
        expect(page).to_have_title("Technical Library | Rabbithole")
        assert_landmarks(page, "The reports index")
        investigation = page.get_by_role("main").get_by_role("link", name="One investigation, start to finish", exact=True)
        expect(investigation).to_have_count(1)
        expect(investigation).to_have_attribute("href", "/investigation")
        investigation.click()
        expect(page).to_have_url(origin + "/investigation")
        expect(page.get_by_role("heading", level=1, name="One investigation, start to finish")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(origin + "/reports")
        links = page.get_by_role("list", name="The reports").get_by_role("link")
        links.first.click()
        expect(page).to_have_url(origin + "/reports/encrypted-math")
        expect(page.get_by_role("heading", level=1, name=ENCRYPTED_QUESTION)).to_be_focused()
    print("PASS reports index: one listed report at its own address; the link under the lead opens /investigation")


def check_encrypted_math(browser, origin):
    """/reports/encrypted-math and its Markdown copy, byte for byte what study-markdown.ts writes."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/reports/encrypted-math")
        expect(page.get_by_role("heading", level=1, name=ENCRYPTED_QUESTION)).to_be_visible()
        expect(page).to_have_title("Rounding together · Recorded study | Rabbithole")
        assert_landmarks(page, "The encrypted-math report")
        expect(page.get_by_role("navigation", name="In this report")).to_be_visible()
        button = page.get_by_role("button", name=DOWNLOAD, exact=True)
        name, text = download_text(page, button)
        assert name == "rabbithole-encrypted-math.md", f"Unexpected report filename: {name}"
        assert text == expected_markdown("encrypted-math"), "The downloaded Markdown differs from study-markdown.ts"
        expect(page.get_by_role("status").filter(has_text="Download started")).to_have_count(1)
        expect(button).to_have_accessible_name(DOWNLOAD)
    print("PASS encrypted-math report: its page, and rabbithole-encrypted-math.md exactly as the record writes it")


def check_earworm_sample(browser, origin):
    """/reports/earworms: the run page in sample mode, one main, its own title, and its Markdown copy."""
    with journey(browser, origin, 1280) as (_, page):
        open_live(page, origin + "/reports/earworms")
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
        open_live(page, origin + "/reports/earworms")
        back = page.get_by_role("link", name="Back to the homepage")
        expect(back).to_have_attribute("href", "/")
        back.click()
        expect(page).to_have_url(origin + "/")
    print("PASS earworm sample: Back to the homepage opens the homepage")


def check_unknown_report(browser, origin):
    """An unknown report slug arrives as the app (status 200) and shows its not-found screen, marked noindex."""
    with journey(browser, origin, 1280) as (_, page):
        response = page.goto(origin + "/reports/no-such-report")
        assert response.status == 200, response.status
        expect(page.get_by_role("heading", level=1, name="This page does not exist.")).to_be_visible()
        expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
        expect(page).to_have_title("Page not found | Rabbithole")
        assert_landmarks(page, "An unknown report")
        page.get_by_role("link", name=re.compile(r"^Open the encrypted-math report\b")).click()
        expect(page).to_have_url(origin + "/reports/encrypted-math")
        expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(0)
    print("PASS unknown report: status 200, the app's not-found words, noindex while it shows")


def check_investigation(browser, origin):
    """/investigation: the featured study's seven steps on one page, opened at its own address (the reports index
    links to it)."""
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
