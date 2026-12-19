"""The live homepage: the goal box into the guided start and the request card, the precise-question link, an empty goal,
the research-lab section, the agents it plugs into, the hero's ground and the light around the goal box, the page at
rest under reduced motion, and no sign-in anywhere in a default build."""

import re
from urllib.parse import quote

from playwright.sync_api import expect

from browser_frame import ASK, ENCRYPTED_QUESTION, SUBMIT
from browser_kit import journey, open_live, path_of, reload_live

DIG = "https://placeholder.supabase.co/functions/v1/dig"
# copy.home.ts HOME.ask.tooShort and HOME.ask.direct.
TOO_SHORT = "Enter at least three characters to start."
DIRECT = "I already have a precise question"
# copy.home.ts HOME.clients: heading, its list label, each app and the link to the whole page.
APPS = [("Claude", "claude"), ("ChatGPT", "chatgpt"), ("Cursor", "cursor"), ("Gemini CLI", "gemini"), ("Any MCP app", "other")]
# copy.home.ts HOME.lab: the section's heading (two sentences) and its three statements. The section has no link.
LAB_HEADING = "A team of agents. Every result sends them deeper."
LAB_STEPS = ["Many questions. One worth pursuing.", "The agents adapt while the lab sleeps.", "Start it once. Get on with your day."]
LAB_FIGURE = re.compile(r"^A team of agents works around one question")
# The lab figure's drawing (its canvas, once the client has drawn it), to compare two moments of it.
DRAWING = "el => el.querySelector('canvas').toDataURL()"
# How much of the canvas is inked: it drew a frame, not nothing.
CANVAS_INK = """el => { const c = el.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 29) n++; return n; }"""
# The recorded studies' questions and goals (content/study.ts), none of which the homepage shows.
STUDY_LINES = [ENCRYPTED_QUESTION, "Could three search agents find more relevant results by leaving a scent trail, as ants do?"]
# copy.home.ts HOME.end.line, with the wordmark: the end card's accessible name.
END_CARD = "Rabbithole. Accelerating scientific discovery."


def fake_guide(context, answers):
    """Answer the guided start's two calls to the dig function from `answers`, in order, recording each body."""
    calls = []

    def guide(route):
        if route.request.method != "POST":
            return route.fallback()
        calls.append(route.request.post_data_json)
        if len(calls) > len(answers):
            return route.fulfill(status=500, json={"error": "No more answers in this fake"})
        answer = answers[len(calls) - 1]
        if answer == "hold":
            return  # left pending; the journey settles it
        status, body = answer
        return route.fulfill(status=status, json=body)

    context.route(DIG, guide)
    return calls


def check_goal_to_request(browser, origin, width):
    """A goal typed on the homepage opens /start?goal=…, and the drafted request card replaces the guided start in
    history: Back from the card returns to the homepage, Forward and reload bring the same drafted card back."""
    topic = "Nearby planets"
    prompt = "Which observations should we compare?"
    second = "Which planets should the lab compare?"
    drafted = "How does transit depth vary with the radius of a nearby planet?"
    with journey(browser, origin, width) as (context, page):
        calls = fake_guide(context, [
            (200, {"question": prompt, "options": ["Timing", "Brightness", "Spectra", "Mass"]}),
            (200, {"question": second, "options": ["Radius", "Distance", "Age", "Orbit"]}),
            (200, {"request": {"question": drafted, "context": "Starting interest: Nearby planets",
                               "constraints": {"in_scope": ["transit photometry"], "out_of_scope": []}},
                   "lab_name": "Transit depths lab"}),
        ])
        open_live(page, origin)
        start_length = page.evaluate("history.length")
        field = page.get_by_label(ASK)
        field.fill(topic)
        field.press("Enter")
        expect(page).to_have_url(origin + "/start?goal=" + quote(topic))
        expect(page).to_have_title("Guided start | Rabbithole")
        expect(page.get_by_role("heading", level=1, name=prompt)).to_be_visible()
        expect(page.get_by_text("Optional question 1 of 2", exact=True)).to_be_visible()
        page.get_by_role("button", name=re.compile(r"^Timing\b")).click()
        # After one answer the second narrowing question comes; skipping it drafts the request at once.
        expect(page.get_by_role("heading", level=1, name=second)).to_be_visible()
        expect(page.get_by_text("Optional question 2 of 2", exact=True)).to_be_visible()
        page.get_by_role("button", name="Skip the questions and draft the request").click()
        expect(page).to_have_url(origin + "/start/request")
        expect(page.get_by_role("heading", level=1, name="Check your request")).to_be_visible()
        expect(page.get_by_role("heading", level=2, name="Transit depths lab")).to_be_visible()
        question = page.get_by_role("textbox", name="Question", exact=True)
        expect(question).to_have_value(drafted)
        expect(page.get_by_text("Research request, drafted from your answers", exact=True)).to_be_visible()
        assert [c["action"] for c in calls] == ["narrow", "narrow", "prepare"], calls
        assert calls[2] == {"action": "prepare", "area": topic, "turns": [{"q": prompt, "a": "Timing"}]}, calls[2]
        # The card took the guided start's place: one entry for the homepage, one for the card.
        assert page.evaluate("history.length") == start_length + 1, "The request card was pushed after the guided start"
        page.go_back()
        expect(page).to_have_url(origin + "/")
        expect(page.get_by_label(ASK)).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(origin + "/start/request")
        expect(question).to_have_value(drafted)
        page.reload()
        expect(page.get_by_role("heading", level=1, name="Check your request")).to_be_visible()
        expect(question).to_have_value(drafted)
        assert len(calls) == 3, "Back, Forward or reload asked the guide again"
    print(f"PASS {width}px goal to request card: /start?goal=, one question, drafted card replaces the guide in history")


def check_empty_goal(browser, origin, width):
    """An empty or too-short goal starts nothing: no dig call, the homepage stays and says why in words."""
    with journey(browser, origin, width) as (context, page):
        calls = fake_guide(context, [])
        open_live(page, origin)
        field = page.get_by_label(ASK)
        submit = page.get_by_role("button", name=SUBMIT)
        submit.click()
        expect(page.get_by_text(TOO_SHORT, exact=True)).to_be_visible()
        expect(field).to_be_focused()
        expect(field).to_have_attribute("aria-invalid", "true")
        field.fill("  ab  ")
        field.press("Enter")
        expect(page.get_by_text(TOO_SHORT, exact=True)).to_be_visible()
        assert path_of(page) == "/", path_of(page)
        field.fill("abc")
        expect(page.get_by_text(TOO_SHORT, exact=True)).to_have_count(0)
        # An address with a short goal shows the goal box again and starts nothing either.
        open_live(page, origin + "/start?goal=ab")
        expect(page.get_by_role("heading", level=1, name=ASK)).to_be_visible()
        page.wait_for_timeout(300)
        assert calls == [], f"A short goal called the guide: {calls}"
    print(f"PASS {width}px empty goal: nothing starts, the homepage says why, /start?goal=ab shows the goal box")


def open_request(page, origin, question):
    """Open the request card with `question` in it the way a visitor does: typed into the homepage's goal box, then the
    precise-question link. The text rides in the history entry, never in the address."""
    open_live(page, origin)
    page.get_by_label(ASK).fill(question)
    page.get_by_role("link", name=DIRECT).click()
    expect(page).to_have_url(origin + "/start/request")
    expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value(question)


def check_precise_question_link(browser, origin, width):
    """The quiet link under the goal box carries what was typed to /start/request in the history entry (never in the
    address, so it stays out of host logs and history), prefilled and focused; Back returns to the homepage."""
    question = "Which measurements help identify a nearby planet?"
    with journey(browser, origin, width) as (_, page):
        open_live(page, origin)
        link = page.get_by_role("link", name=DIRECT)
        expect(link).to_have_attribute("href", "/start/request")
        page.get_by_label(ASK).fill("  " + question + "  ")
        link.click()
        expect(page).to_have_url(origin + "/start/request")
        assert path_of(page) == "/start/request", f"The typed text reached the address: {path_of(page)}"
        expect(page.get_by_role("heading", level=1, name="Ask it precisely")).to_be_visible()
        editor = page.get_by_role("textbox", name="Question", exact=True)
        expect(editor).to_have_value(question)
        expect(editor).to_be_focused()
        # A reload keeps the entry, so the card keeps the question.
        reload_live(page)
        expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value(question)
        assert path_of(page) == "/start/request", path_of(page)
        page.go_back()
        expect(page).to_have_url(origin + "/")
        # With nothing typed it is a plain link to the empty card.
        page.get_by_label(ASK).fill("")
        page.get_by_role("link", name=DIRECT).click()
        expect(page).to_have_url(origin + "/start/request")
        expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value("")
        # An old-style address with the question in it is not read: the card opens empty.
        open_live(page, origin + "/start/request?question=" + quote(question, safe=""))
        expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value("")
    print(f"PASS {width}px precise-question link: the typed goal rides in the history entry to /start/request and fills the card")


def check_clients(browser, origin, width):
    """Plugs into your agent: each app links to its own setup on /connect, and one link opens the whole page."""
    with journey(browser, origin, width) as (_, page):
        open_live(page, origin)
        apps = page.get_by_role("list", name="Agent connections")
        expect(apps.get_by_role("link")).to_have_count(len(APPS))
        assert apps.get_by_role("link").evaluate_all("els => els.map(el => el.getAttribute('href'))") == [f"/connect#{slug}" for _, slug in APPS]
        for name, slug in APPS:
            expect(apps.get_by_role("link", name=name, exact=True)).to_have_attribute("href", f"/connect#{slug}")
        if width < 640:
            small = apps.get_by_role("link").evaluate_all(
                "els => els.filter(el => { const b = el.getBoundingClientRect(); return b.height < 44; }).map(el => el.textContent)")
            assert not small, f"App links shorter than 44px at {width}px: {small}"
        apps.get_by_role("link", name="Cursor", exact=True).click()
        expect(page).to_have_url(origin + "/connect#cursor")
        heading = page.get_by_role("heading", name="Cursor", exact=True)
        expect(heading).to_be_focused()
        expect(heading).to_be_in_viewport()
        page.go_back()
        # ChatGPT opens its own status on /connect: chosen, with the words that say how it connects.
        apps.get_by_role("link", name="ChatGPT", exact=True).click()
        expect(page).to_have_url(origin + "/connect#chatgpt")
        expect(page.locator("#connect-chatgpt")).to_have_attribute("aria-pressed", "true")
        expect(page.get_by_role("heading", name="ChatGPT", exact=True)).to_be_focused()
        page.go_back()
        page.get_by_role("link", name=re.compile(r"^Connect your agent\b")).click()
        expect(page).to_have_url(origin + "/connect")
        expect(page.get_by_role("heading", level=1, name="Connect your agent")).to_be_visible()
    print(f"PASS {width}px clients: five agents open their setup or status on /connect (ChatGPT chosen at #chatgpt), one link opens the page")


STILL = """(el) => el.toDataURL()"""
INK = """(el) => { const c = el.getContext('2d'); if (!el.width || !el.height) return 0;
  const d = c.getImageData(0, 0, el.width, el.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }"""


def check_reduced_motion(browser, origin, width):
    """Under reduced motion the hero and soil canvases draw one still frame, nothing animates, and the end card's
    ribbons are drawn to their ends."""
    with journey(browser, origin, width, motion="reduce") as (_, page):
        open_live(page, origin)
        hero = page.locator("section[aria-labelledby='hero-title'] canvas")
        expect(hero).to_have_count(1)
        card = page.get_by_role("img", name=END_CARD)  # the frame for this width; the other is not displayed
        expect(card).to_have_count(1)
        soil = page.locator("section", has=page.get_by_role("img", name=END_CARD)).locator("canvas")
        expect(soil).to_have_count(1)
        page.wait_for_timeout(500)
        first = hero.evaluate(STILL)
        page.wait_for_timeout(1000)
        assert hero.evaluate(STILL) == first, "The hero canvas changed under reduced motion"
        assert hero.evaluate(INK) > 0, "The hero canvas drew no still frame under reduced motion"
        card.scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        first = soil.evaluate(STILL)
        page.wait_for_timeout(1000)
        assert soil.evaluate(STILL) == first, "The soil canvas changed under reduced motion"
        assert soil.evaluate(INK) > 0, "The soil canvas drew no still frame under reduced motion"
        running = page.evaluate("document.querySelector('main').getAnimations({ subtree: true }).map(a => a.animationName || a.constructor.name)")
        assert not running, f"Animations run under reduced motion: {running}"
        figure = page.get_by_role("img", name=LAB_FIGURE)
        figure.scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        first = figure.evaluate(DRAWING)
        page.wait_for_timeout(1000)
        assert figure.evaluate(DRAWING) == first, "The lab figure moves under reduced motion"
        assert figure.evaluate(CANVAS_INK) > 0, "The lab figure drew no still under reduced motion"
        assert figure.get_attribute("data-live") == "false", "The lab figure's clock runs under reduced motion"
        lit = page.locator("section#lab .lab-steps[data-beat]").count()
        assert lit == 0, "A lab statement is lit under reduced motion, as if the figure were moving"
        paths = card.locator("path").evaluate_all(
            "els => els.map(el => ({ offset: parseFloat(getComputedStyle(el).strokeDashoffset) || 0, dash: getComputedStyle(el).strokeDasharray, pl: el.getAttribute('pathLength') }))")
        assert len(paths) == 4, f"The end card has {len(paths)} ribbon paths"
        for p in paths:
            assert p["offset"] == 0, f"An end-card ribbon is not fully drawn under reduced motion: {p}"
            if p["pl"] == "1" and p["dash"] not in ("none", ""):
                first_dash = float(p["dash"].replace("px", "").split(",")[0].split()[0])
                assert first_dash >= 1, f"An end-card ribbon tip is cut short: {p}"
    print(f"PASS {width}px reduced motion: hero and soil canvases still, no animation, end-card ribbons complete")


def check_accessible_names(browser, origin):
    """A decorative arrow drawn after a link or an option stays out of its accessible name: a screen reader hears
    "Connect your agent", not "Connect your agent right arrow" (journeys.md: the link named exactly `Connect your agent`)."""
    with journey(browser, origin, 1280) as (context, page):
        fake_guide(context, [(200, {"question": "Which observations should we compare?", "options": ["Timing", "Brightness"]})])
        open_live(page, origin)
        expect(page.get_by_role("link", name="Connect your agent", exact=True)).to_have_count(1)
        open_live(page, origin + "/connect")
        expect(page.get_by_role("link", name="Choose your app", exact=True)).to_have_count(1)
        open_live(page, origin + "/start?goal=Nearby%20planets")
        expect(page.get_by_role("button", name="Timing", exact=True)).to_have_count(1)
        # The app's not-found screen.
        open_live(page, origin + "/reports/no-such-report")
        expect(page.get_by_role("link", name="Open the encrypted-math report", exact=True)).to_have_count(1)
    with journey(browser, origin, 1280, local=("/no-such-page",), console_ok=("status of 404",)) as (_, page):
        # The static 404 page draws the same arrow in its own stylesheet.
        page.goto(origin + "/no-such-page")
        expect(page.get_by_role("link", name="Open the encrypted-math report", exact=True)).to_have_count(1)
    print("PASS accessible names: links and options are named by their words alone, on the not-found screens too")


def check_lab_section(browser, origin, width):
    """The research-lab section: its two-sentence heading, three statements in a list, a figure, and no link; the
    homepage shows no measurement and no study's question. With motion allowed the figure moves on screen (two
    moments a second apart differ), lights the statement it acts out, and rests off screen."""
    with journey(browser, origin, width, motion="no-preference") as (_, page):
        open_live(page, origin)
        section = page.locator("section#lab")
        expect(section).to_have_count(1)
        expect(section.get_by_role("heading", level=2, name=LAB_HEADING)).to_be_visible()
        assert section.get_attribute("aria-labelledby") == "lab-title"
        expect(section.get_by_role("list").get_by_role("heading", level=3)).to_have_text(LAB_STEPS)
        expect(section.get_by_role("link")).to_have_count(0)
        said = page.locator("main").inner_text()
        numbers = re.findall(r".{0,30}\d.{0,30}", said)
        assert not numbers, f"The homepage shows a number: {numbers}"
        for line in STUDY_LINES:
            assert line not in said, f"The homepage shows a study's question: {line}"
        figure = section.get_by_role("img")
        expect(figure).to_have_count(1)
        expect(figure).to_have_attribute("aria-label", LAB_FIGURE)
        assert re.search(r"\d", figure.get_attribute("aria-label") or "") is None
        figure.scroll_into_view_if_needed()
        expect(figure).to_have_attribute("data-live", "true")
        first = figure.evaluate(DRAWING)
        page.wait_for_timeout(1000)
        assert figure.evaluate(DRAWING) != first, "The lab figure does not move on screen"
        expect(section.locator(".lab-step[data-on]")).to_have_count(1)
        page.evaluate("scrollTo(0, 0)")
        if not figure.evaluate("el => { const b = el.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; }"):
            expect(figure).to_have_attribute("data-live", "false")
            page.wait_for_timeout(200)
            first = figure.evaluate(DRAWING)
            page.wait_for_timeout(1000)
            assert figure.evaluate(DRAWING) == first, "The lab figure keeps moving off screen"
    print(f"PASS {width}px lab section: heading, three statements, no link; no number or study on the page; the figure moves only on screen")


HERO = "section[aria-labelledby='hero-title']"


def check_hero_ground(browser, origin, width):
    """From 640px up the hero's canvas runs on under the hero's edge (the mirrored ground); on a phone it ends with it."""
    with journey(browser, origin, width) as (_, page):
        open_live(page, origin)
        hero = page.locator(HERO).evaluate("el => el.getBoundingClientRect().height")
        canvas = page.locator(f"{HERO} canvas").evaluate("el => el.getBoundingClientRect().height")
        if width >= 640:
            assert canvas > hero + 1, f"The hero canvas ({canvas}px) does not run under the hero ({hero}px) at {width}px"
        else:
            assert abs(canvas - hero) <= 1, f"The hero canvas ({canvas}px) is not the hero's height ({hero}px) at {width}px"
    print(f"PASS {width}px hero ground: the canvas {'runs on under' if width >= 640 else 'ends with'} the hero")


ORANGE_NEAR_BOX = """([canvas, box]) => {
  const c = canvas.getBoundingClientRect(), b = box.getBoundingClientRect(), k = canvas.width / c.width, pad = 90;
  const x = Math.max(0, Math.floor((b.left - c.left - pad) * k)), y = Math.max(0, Math.floor((b.top - c.top - pad) * k));
  const w = Math.min(canvas.width - x, Math.ceil((b.width + 2 * pad) * k)), h = Math.min(canvas.height - y, Math.ceil((b.height + 2 * pad) * k));
  const d = canvas.getContext('2d').getImageData(x, y, w, h).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 12 && d[i] > 150 && d[i] - d[i + 2] > 80 && d[i] - d[i + 1] > 40) n++;
  return n; }"""


def check_goal_glow(browser, origin, width):
    """With motion allowed, the goal box holding the caret spills a little orange into the hero's grid around it, and
    it is gone again soon after the caret leaves. (Under reduced motion the hero is one still frame: nothing to see.)"""
    with journey(browser, origin, width, motion="no-preference") as (_, page):
        open_live(page, origin)
        canvas = page.locator(f"{HERO} canvas").element_handle()
        box = page.locator("form#goal").element_handle()
        page.wait_for_timeout(600)
        assert page.evaluate(ORANGE_NEAR_BOX, [canvas, box]) == 0, "Orange around the goal box before it was focused"
        page.get_by_label(ASK).focus()
        page.wait_for_function(f"(args) => ({ORANGE_NEAR_BOX})(args) > 0", arg=[canvas, box], timeout=2000)
        page.get_by_label(ASK).blur()
        page.wait_for_function(f"(args) => ({ORANGE_NEAR_BOX})(args) === 0", arg=[canvas, box], timeout=2000)
    print(f"PASS {width}px goal glow: orange runs out from the focused goal box and is gone after it loses focus")


def check_no_sign_in(browser, origin):
    """A default build (VITE_RH_AUTH unset, as in production) shows nothing about signing in: no link in the bar or the
    footer, and /sign-in is the app's not-found screen."""
    for width in (390, 1440):
        with journey(browser, origin, width) as (_, page):
            for address in ("/", "/connect"):
                open_live(page, origin + address)
                expect(page.get_by_role("link", name=re.compile(r"sign in", re.I))).to_have_count(0)
            open_live(page, origin + "/sign-in")
            expect(page.get_by_role("heading", level=1)).to_contain_text("does not exist")
            expect(page).to_have_title("Page not found | Rabbithole")
            expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
            expect(page.get_by_label("Email")).to_have_count(0)
            expect(page.get_by_role("link", name=re.compile(r"sign in", re.I))).to_have_count(0)
    print("PASS no sign-in: no link in the bar or the footer, and /sign-in is the not-found screen")
