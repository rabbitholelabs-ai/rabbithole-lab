"""Check the strip under the replay against the built app, without a live backend.

Two still rows: the five indexes the lab reads and the apps it works in. Nothing rolls and nothing scrolls sideways,
so there is nothing to pause. Every app is a link to its setup recipe.
"""

from playwright.sync_api import expect

from browser_frame import open_live


SOURCES = ["OpenAlex", "arXiv", "Crossref", "PubMed", "DataCite"]
APPS = [("Claude", "#connect-claude"), ("Cursor", "#connect-cursor"), ("GitHub Copilot", "#connect-copilot"),
        ("Gemini CLI", "#connect-gemini"), ("ChatGPT", "#connect-chatgpt"), ("Any MCP app", "#connect-other")]
WIDTHS = (320, 390, 768, 1024, 1440)
BOXES = """() => [...document.querySelectorAll('.proof .proof-name')].map(el => {
  const b = el.getBoundingClientRect();
  return [Math.round(b.left * 10) / 10, Math.round((b.top + scrollY) * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10];
})"""


def show_strip(page, origin):
    open_live(page, origin)
    page.locator(".proof").scroll_into_view_if_needed()
    page.mouse.move(0, 0)
    sources = page.get_by_role("group", name="Paper and dataset sources", exact=True)
    apps = page.get_by_role("group", name="Agent connections", exact=True)
    expect(sources).to_be_visible()
    expect(apps).to_be_visible()
    return sources, apps


def assert_layout(page, sources, apps, width):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Page overflow at {width}px"
    assert page.locator(".proof button").count() == 0, "The strip has no controls: nothing in it moves"
    assert sources.locator(".proof-lead").inner_text() == "Reads papers and datasets from"
    assert apps.locator(".proof-lead").inner_text() == "Works in your agent"

    # A screen reader meets each source and each app once, in the order the page draws them.
    expect(sources.get_by_role("listitem")).to_have_count(len(SOURCES))
    assert sources.locator(".proof-name b").all_text_contents() == SOURCES
    for name in SOURCES:
        expect(sources.get_by_text(name, exact=True)).to_be_visible()
    expect(apps.get_by_role("listitem")).to_have_count(len(APPS))
    links = apps.get_by_role("link")
    expect(links).to_have_count(len(APPS))
    assert links.evaluate_all("els => els.map(el => el.getAttribute('href'))") == [href for _, href in APPS]
    for name, href in APPS:
        # On a phone the app is drawn as its mark alone. Its name stays in the link for assistive technology.
        expect(apps.get_by_role("link", name=name, exact=True)).to_have_attribute("href", href)

    # Every name sits whole inside the page: no row scrolls sideways and none is cut at an edge.
    names = page.locator(".proof .proof-name")
    assert names.evaluate_all(
        "els => els.every(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= innerWidth; })"
    ), f"A name is cut off at {width}px"
    assert page.locator(".proof, .proof .in, .proof-row, .proof-list").evaluate_all(
        "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)"
    ), f"A row of the strip scrolls sideways at {width}px"
    if width < 761:
        assert links.evaluate_all(
            "els => els.every(el => { const b = el.getBoundingClientRect(); return b.width >= 44 && b.height >= 44; })"
        ), f"An app link is smaller than a thumb at {width}px"


def assert_still(page, width, milliseconds=1200):
    """Nothing in the strip moves: no animation is running and every name is where it was."""
    assert page.evaluate("document.querySelector('.proof').getAnimations({ subtree: true }).length") == 0, \
        f"Something in the strip is animating at {width}px"
    before = page.evaluate(BOXES)
    page.wait_for_timeout(milliseconds)
    assert page.evaluate(BOXES) == before, f"A name moved while the strip should rest at {width}px"


def assert_keyboard(page, apps, origin):
    """Tab reaches each app once, in order, with a visible ring. Enter opens that app's setup."""
    first = apps.get_by_role("link").first
    first.focus()
    page.keyboard.press("Shift+Tab")
    for name, _ in APPS:
        page.keyboard.press("Tab")
        link = apps.get_by_role("link", name=name, exact=True)
        expect(link).to_be_focused()
        expect(link).to_be_in_viewport(ratio=1)
        assert link.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'"), f"{name} has no keyboard focus ring"
    name, href = APPS[1]
    apps.get_by_role("link", name=name, exact=True).press("Enter")
    expect(page).to_have_url(origin + "/" + href)
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()


def check_sources(browser, origin, make_page):
    for motion in ("no-preference", "reduce"):
        for width in WIDTHS:
            context = browser.new_context(viewport={"width": width, "height": 900},
                                          reduced_motion=motion, service_workers="block")
            failures = []
            page = make_page(context, origin, failures)
            try:
                sources, apps = show_strip(page, origin)
                assert_layout(page, sources, apps, width)
                assert_still(page, width, 1200 if motion == "no-preference" else 300)
                if motion == "reduce":
                    assert_keyboard(page, apps, origin)
            finally:
                context.close()
            if failures:
                raise AssertionError("\n".join(failures))
        print(f"PASS source strip ({motion}): 320 to 1440px with no overflow, nothing moves, every source and app reachable")
