"""The homepage the build draws into index.html, and the hand-over to the live page.

index.html arrives with the homepage already drawn (apps/web/src/static.tsx), so the first frame stands before any
script runs and without one, and its goal box is a plain GET form to /start. The live page then takes its place
(apps/web/src/main.tsx). Other journeys act on the live page, so they open the site through `open_live`.
"""

import re

from playwright.sync_api import expect

from browser_kit import LIVE, assert_landmarks, assert_no_sideways, check_one_sheet, journey, path_of

# copy.home.ts HOME.hero.title, HOME.hero.lead and HOME.ask.label, HOME.ask.submit (the arrow button's name).
TITLE = "Give your agent a research lab."
LEAD = "Give your AI the freedom to experiment and discover your next breakthrough."
ASK = "What is your goal?"
SUBMIT = "Dig in"
GOAL = "Find a way to make encrypted calculations more accurate."
# content/study.ts: the encrypted-math study's question.
ENCRYPTED_QUESTION = "Could rounding numbers together make encrypted math more accurate, using the same number of bits?"
# The smallest size the display type takes (tokens.css --fs-display: clamp(2.5rem, …)). Unstyled, an h1 is 32px.
DISPLAY_FLOOR = 40


def check_static_frame(browser, origin, width):
    """Scripts off: the headline, the lead, the goal form and the lab section are in the HTML, styled, and fit."""
    with journey(browser, origin, width, script=False) as (_, page):
        response = page.goto(origin)
        assert response.status == 200
        expect(page.get_by_role("heading", level=1, name=TITLE)).to_be_visible()
        expect(page.locator("#hero-title")).to_have_text(TITLE)
        expect(page.get_by_text(LEAD, exact=True)).to_be_visible()
        form = page.locator("form#goal")
        expect(form).to_have_attribute("action", "/start")
        expect(form).to_have_attribute("method", "get")
        expect(page.get_by_label(ASK)).to_have_attribute("name", "goal")
        expect(page.get_by_label(ASK)).to_be_visible()
        expect(page.locator("#lab")).to_be_visible()
        # The lab figure is drawn whole in the HTML: one fixed run of the search at its hold: the grey branches, the
        # dead ends' caps, the one orange path back to the agent, the finder and the label. The counts are modest
        # floors any form's still meets, so a change of form or seed does not break the check.
        figure = page.locator("#lab [role=img]")
        expect(figure).to_be_visible()
        drawn_figure = figure.evaluate("""el => ({ grey: el.querySelectorAll('svg path.lf-st.lf-line').length,
            orange: el.querySelectorAll('svg path.lf-sa.lf-line').length, finder: el.querySelectorAll('svg circle.lf-fa').length,
            caps: el.querySelectorAll('svg circle.lf-fb.lf-st').length,
            labels: [...el.querySelectorAll('text.lab-you-label')].map(t => t.textContent.trim()) })""")
        assert drawn_figure["grey"] >= 30 and drawn_figure["orange"] == 1 and drawn_figure["finder"] == 1 \
            and drawn_figure["caps"] >= 5 and drawn_figure["labels"] == ["agent"], \
            f"The lab figure is not drawn whole without script: {drawn_figure}"
        # Without script no statement is dimmed or lit: all three read in full.
        expect(page.locator("#lab .lab-steps[data-beat], #lab .lab-step[data-on]")).to_have_count(0)
        expect(page.locator("#lab .lab-step-title")).to_have_count(3)
        assert_landmarks(page, "The drawn homepage")
        drawn = page.evaluate("""() => ({
            standing: document.getElementById('root').hasAttribute('data-static'),
            headline: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
            sections: document.querySelectorAll('#root main > section').length,
        })""")
        assert drawn["standing"], "Without the script the drawing stays in place"
        assert drawn["headline"] >= DISPLAY_FLOOR, f"The drawn headline is unstyled: {drawn['headline']}px"
        assert drawn["sections"] == 4, f"The drawing holds {drawn['sections']} sections, not the four"
        assert_no_sideways(page, "The drawn homepage")
        check_one_sheet(page, "The drawn homepage")
    print(f"PASS {width}px static frame: headline, lead, goal form and the lab drawn and styled without script")


def check_static_goal_form(browser, origin, width):
    """Scripts off: an empty goal does not submit (the browser checks it), and a goal opens /start?goal=…."""
    with journey(browser, origin, width, script=False) as (_, page):
        page.goto(origin)
        submit = page.get_by_role("button", name=SUBMIT)
        submit.click()
        page.wait_for_timeout(300)
        assert path_of(page) == "/", f"An empty goal left the homepage for {path_of(page)}"
        page.get_by_label(ASK).fill("  ab ")
        submit.click()
        page.wait_for_timeout(300)
        assert path_of(page) == "/", f"A two-character goal left the homepage for {path_of(page)}"
        page.get_by_label(ASK).fill(GOAL)
        with page.expect_navigation() as moved:
            submit.click()
        assert moved.value.status == 200
        assert path_of(page) == "/start?goal=" + GOAL.replace(" ", "+"), path_of(page)
    print(f"PASS {width}px goal form without script: empty and short goals stay, a goal opens /start?goal=")


def check_handover(browser, origin, width):
    """What a visitor types into the drawing survives the hand-over, and no other screen ever shows the drawing."""
    with journey(browser, origin, width) as (_, page):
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
            box = drawing.get_by_label(ASK)
            box.fill("Find a way")
            expect(box).to_be_focused()
            release()
            page.wait_for_function(LIVE)
            topic = page.get_by_label(ASK)
            expect(topic).to_have_value("Find a way")
            expect(topic).to_be_focused()
            topic.press("End")
            topic.press_sequentially(" to test")
            expect(topic).to_have_value("Find a way to test")
            check_one_sheet(page, "The live homepage")

            # A report opened by its address starts from an empty page, never from the homepage drawing.
            holding[0] = True
            page.goto(origin + "/reports/encrypted-math", wait_until="commit")
            page.wait_for_function("() => document.querySelector('#root + script')")
            assert page.evaluate("document.documentElement.hasAttribute('data-screen') && document.getElementById('root').childElementCount === 0"), "A report address showed the drawn homepage"
            release()
            expect(page.get_by_role("heading", level=1)).to_have_text(ENCRYPTED_QUESTION)
            check_one_sheet(page, "A report, opened by its address,")

            # An old address at / is marked too: its new screen never flashes the homepage.
            holding[0] = True
            page.goto(origin + "/?example=encrypted-math", wait_until="commit")
            page.wait_for_function("() => document.querySelector('#root + script')")
            assert page.evaluate("document.documentElement.hasAttribute('data-screen') && document.getElementById('root').childElementCount === 0"), "An old report address showed the drawn homepage"
            release()
            expect(page.get_by_role("heading", level=1)).to_have_text(ENCRYPTED_QUESTION)

            # Before the script arrives the goal box is a plain form: it opens the guided start, never the drawing.
            holding[0] = True
            page.goto(origin, wait_until="commit")
            drawing.get_by_label(ASK).fill(GOAL)
            drawing.get_by_role("button", name=SUBMIT).click()
            page.wait_for_url(origin + "/start?goal=" + GOAL.replace(" ", "+"), wait_until="commit")
            page.wait_for_function("() => document.querySelector('#root + script')")
            assert page.evaluate("document.getElementById('root').childElementCount === 0"), "The guided start showed the drawn homepage"
        finally:
            # The guided start is not opened here: its own journeys do that against local fakes.
            while held:
                held.pop().abort()
    print(f"PASS {width}px hand-over: typed goal and cursor carried to the live page; other screens never show the drawing")


def check_typing_while_code_arrives(browser, origin, width):
    """Text typed into the drawing after the app's own script has run but before the homepage's code arrives is still
    there, with the cursor, once the live page stands (main.tsx reads the drawing just before the swap)."""
    with journey(browser, origin, width) as (_, page):
        held = []
        page.route(re.compile(r".*/assets/Home-[^/]*\.js$"), lambda route: held.append(route))
        page.goto(origin, wait_until="commit")
        # The entry script has run once it asks for the homepage's code.
        page.wait_for_function("() => true")
        deadline = 100
        while not held and deadline:
            page.wait_for_timeout(50)
            deadline -= 1
        assert held, "The homepage's code was never asked for"
        box = page.locator("#root[data-static]").get_by_label(ASK)
        box.fill("Find a way")
        expect(box).to_be_focused()
        while held:
            held.pop().fallback()
        page.wait_for_function(LIVE)
        topic = page.get_by_label(ASK)
        expect(topic).to_have_value("Find a way")
        expect(topic).to_be_focused()
    print(f"PASS {width}px typing while the homepage code arrives: the text and the cursor carry to the live page")
