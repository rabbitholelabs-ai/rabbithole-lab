"""Check the homepage the build draws into index.html, and the hand-over to the live page.

index.html arrives with the homepage already drawn (src/static.tsx), so the first frame stands before any script
runs and without one. The live page then takes its place (src/main.tsx). A journey acts on the live page, so it opens
the site through `open_live`.
"""

from playwright.sync_api import expect

LIVE = "() => document.getElementById('root').childElementCount > 0 && !document.querySelector('#root[data-static]')"
GOAL = "Find a way to make encrypted calculations more accurate."
LEAD = "Tell your AI agent a goal."
# The smallest size the display type ever takes. A page without its stylesheet draws a headline at 32px.
DISPLAY_FLOOR = 38
# All the app's CSS ships in one stylesheet (AGENTS.md): the document links it once and no screen brings another.
SHEETS = "() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.getAttribute('href')).filter((h) => h.startsWith('/'))"


def check_one_sheet(page, where):
    sheets = page.evaluate(SHEETS)
    assert len(sheets) == 1 and sheets[0].startswith("/assets/style-"), f"{where} links {sheets}, not the one stylesheet"


def open_live(page, url):
    """Open an address and wait until the live page stands where the drawing was."""
    page.goto(url)
    page.wait_for_function(LIVE)


def reload_live(page):
    page.reload()
    page.wait_for_function(LIVE)


def check_without_script(browser, origin, make_page, width):
    """The headline, the lead, the goal box and the finished replay are in the HTML, styled, and fit the screen."""
    context = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce",
                                  service_workers="block", java_script_enabled=False)
    failures = []
    page = make_page(context, origin, failures)
    try:
        page.goto(origin)
        expect(page.get_by_role("heading", level=1, name="Give your agent a research lab.")).to_be_visible()
        expect(page.locator("#top .lead")).to_contain_text(LEAD)
        expect(page.get_by_label("What is your goal?")).to_be_visible()
        expect(page.locator("#replay")).to_be_visible()
        drawn = page.evaluate("""() => ({
            standing: document.getElementById('root').hasAttribute('data-static'),
            headline: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
            sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            sections: document.querySelectorAll('#root main > section').length,
        })""")
        assert drawn["standing"], "Without the script the drawing stays in place"
        assert drawn["headline"] >= DISPLAY_FLOOR, f"The drawn headline is unstyled: {drawn['headline']}px"
        assert drawn["sideways"] <= 0, f"The drawn page scrolls sideways by {drawn['sideways']}px"
        assert drawn["sections"] >= 8, f"The drawing holds {drawn['sections']} sections"
        check_one_sheet(page, "The drawn homepage")
    finally:
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))


def check_handover(browser, origin, make_page, width):
    """What a visitor does to the drawing survives the hand-over, and no other screen ever shows the drawing."""
    context = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce", service_workers="block")
    failures = []
    page = make_page(context, origin, failures)
    held, holding = [], [True]

    def hold(route):
        if holding[0]:
            held.append(route)
        else:
            route.fallback()

    def release():
        holding[0] = False
        while held:
            held.pop().fallback()

    page.route("**/assets/*.js", hold)
    try:
        # A goal typed before the script arrives is still there, with the cursor, once the live page stands.
        page.goto(origin, wait_until="commit")
        drawing = page.locator("#root[data-static]")
        drawing.locator("#topic").fill("Find a way")
        expect(drawing.locator("#topic")).to_be_focused()
        release()
        page.wait_for_function(LIVE)
        topic = page.get_by_label("What is your goal?")
        expect(topic).to_have_value("Find a way")
        expect(topic).to_be_focused()
        topic.press("End")
        topic.press_sequentially(" to test")
        expect(topic).to_have_value("Find a way to test")
        check_one_sheet(page, "The live homepage")

        # A report opened by its address starts from an empty page, never from the homepage.
        holding[0] = True
        page.goto(origin + "/?example=encrypted-math", wait_until="commit")
        page.wait_for_function("() => document.querySelector('#root + script')")
        assert page.evaluate("document.documentElement.hasAttribute('data-screen') && document.getElementById('root').childElementCount === 0"), "A report address showed the drawn homepage"
        release()
        expect(page.get_by_role("heading", level=1)).to_contain_text("Could rounding numbers together")
        check_one_sheet(page, "A report, opened by its address,")

        # Before the script arrives the goal box is a plain form: it opens the guided start with the goal in the address.
        holding[0] = True
        page.goto(origin, wait_until="commit")
        drawing.locator("#topic").fill(GOAL)
        drawing.get_by_role("button", name="Dig in", exact=True).first.click()
        page.wait_for_url(origin + "/?start=" + GOAL.replace(" ", "+"), wait_until="commit")
        page.wait_for_function("() => document.querySelector('#root + script')")
        assert page.evaluate("document.getElementById('root').childElementCount === 0"), "The guided start showed the drawn homepage"
    finally:
        # The guided start is not opened here: its own journey does that against a local fixture (browser_guidance.py).
        while held:
            held.pop().abort()
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))


def check_frame(browser, origin, make_page, width):
    check_without_script(browser, origin, make_page, width)
    check_handover(browser, origin, make_page, width)
    print(f"PASS {width}px: the drawn homepage without the script, and its hand-over to the live page")
