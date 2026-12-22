"""The live homepage: the goal box into the guided start and the request card, an empty goal, the blank box and its
drawn caret, the link down to the agents, the research-lab section, the agents it plugs into, the hero's ground and the
orange line that answers the goal box, and the page at rest under reduced motion. Also the bar on every screen, the lab
access list (/sign-in), and the two screens that are designed but not finished yet (/about, /talk; docs/placeholders.md)."""

import re
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import expect

from browser_frame import ASK, ENCRYPTED_QUESTION, SUBMIT
from browser_kit import REST, assert_landmarks, assert_no_sideways, journey, open_live, path_of, reload_live

DIG = "https://placeholder.supabase.co/functions/v1/dig"
# copy.home.ts HOME.ask.tooShort and HOME.ask.toAgents; the agents section's id (home/Ask.tsx AGENTS).
TOO_SHORT = "Enter at least three characters to start."
TO_AGENTS = "Connect your agent"
AGENTS_ID = "your-agent"
AGENTS_HEADING = "Plugs into the agent you already use."
# content/placeholders.ts CONTACT_EMAIL, read from there: the address is written only in that constant.
CONTACT_EMAIL = re.search(r'CONTACT_EMAIL = "([^"]+)"', (Path(__file__).resolve().parents[1] / "apps/web/src/content/placeholders.ts").read_text()).group(1)
# copy.home.ts HOME.clients: heading, its list label, each app and the link to the whole page.
APPS = [("Claude", "claude"), ("ChatGPT", "chatgpt"), ("Cursor", "cursor"), ("Gemini CLI", "gemini"), ("Any MCP app", "other")]
# copy.home.ts HOME.lab: the section's heading (two sentences) and its three statements. The section has no link.
LAB_HEADING = "Plug-and-play swarm intelligence. Built around your question."
LAB_STEPS = ["Many questions. One to chase.", "The work changes. So does your team.", "Start it once. Leave the rest to us."]
LAB_FIGURE = "Your agent sends out a team of agents that branch through a search; most branches end, one finds the answer, and it returns to your agent."
LAB_SENTENCES = ["Rabbithole turns ideas into questions. Questions into experiment specs.", "Learn. Adapt. Repeat. Until completion.",
                 "Hours of research. Results straight back to your agent."]
# The quiet line of names under the first statement, with its list's name (copy.home.ts). The others carry none.
LAB_NAMES = [("Paper indexes and data sources", ["OpenAlex", "arXiv", "Crossref", "PubMed", "DataCite"]), None, None]
# The lab figure's drawing (its canvas, once the client has drawn it), to compare two moments of it.
DRAWING = "el => el.querySelector('canvas').toDataURL()"
# How much of the canvas is inked: it drew a frame, not nothing.
CANVAS_INK = """el => { const c = el.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 29) n++; return n; }"""
# The canvas's own ground against the page's: its corner pixel and the body's computed background, both as [r, g, b].
# The production build shortens the page colour to three hex digits, which the canvas once misread as a navy box.
CANVAS_GROUND = """el => { const c = el.querySelector('canvas'), d = c.getContext('2d').getImageData(1, 1, 1, 1).data;
  const page = getComputedStyle(document.body).backgroundColor.match(/\\d+/g).slice(0, 3).map(Number);
  return [[d[0], d[1], d[2]], page]; }"""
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
    """Open the empty request card (the guided start's "Write the request myself" leads here, browser_guidance.py) and
    write `question` into it."""
    open_live(page, origin + "/start/request")
    expect(page.get_by_role("heading", level=1, name="Ask it precisely")).to_be_visible()
    page.get_by_role("textbox", name="Question", exact=True).fill(question)
    expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value(question)


CARET = "#goal .ask-caret"
CARET_SHOWN = "el => getComputedStyle(el).visibility === 'visible'"


def check_blank_box(browser, origin, width):
    """The goal box stands blank: no visible label and no placeholder text, but a drawn caret at its start while it is
    empty and not focused, hidden while it is focused or holds text, and never read aloud. It is still named for screen
    readers. Under the box, no precise-question link."""
    with journey(browser, origin, width) as (_, page):
        open_live(page, origin)
        field = page.get_by_label(ASK)
        expect(field).to_have_count(1)
        expect(page.locator("label", has_text=ASK)).to_have_count(0)
        expect(page.get_by_text(ASK, exact=True)).to_have_count(0)
        assert (field.get_attribute("placeholder") or "").strip() == "", "the goal box shows placeholder text"
        caret = page.locator(CARET)
        expect(caret).to_have_attribute("aria-hidden", "true")
        assert caret.evaluate("el => getComputedStyle(el).userSelect") == "none"
        page.locator("h1").click()  # the box empty and not focused
        assert caret.evaluate(CARET_SHOWN), "no caret in the empty, unfocused box"
        field.focus()
        assert not caret.evaluate(CARET_SHOWN), "the drawn caret shows beside the real one"
        field.fill("Nearby planets")
        field.blur()
        assert not caret.evaluate(CARET_SHOWN), "the drawn caret shows over typed text"
        field.fill("")
        field.blur()
        assert caret.evaluate(CARET_SHOWN), "the caret did not come back to the emptied box"
        expect(page.get_by_role("link", name=re.compile(r"precise question", re.I))).to_have_count(0)
    print(f"PASS {width}px blank box: no label or placeholder text, a drawn caret only while empty and unfocused")


def check_to_agents(browser, origin, width, motion="no-preference"):
    """"Connect your agent" under the goal box is a real anchor to #your-agent: it goes down to the agents section and
    puts the keyboard on its heading, smoothly where motion is allowed and in one jump under reduced motion."""
    with journey(browser, origin, width, motion=motion) as (_, page):
        open_live(page, origin)
        link = page.locator(".ask").get_by_role("link", name=TO_AGENTS, exact=True)
        expect(link).to_have_attribute("href", f"#{AGENTS_ID}")
        assert link.evaluate("el => el.getBoundingClientRect().height") >= 44, "the link is shorter than 44px"
        section = page.locator(f"section#{AGENTS_ID}")
        expect(section).to_have_count(1)
        heading = section.get_by_role("heading", level=2, name=AGENTS_HEADING)
        link.click()
        if motion == "reduce":
            # One jump: on screen at once, in the very next frame.
            page.wait_for_timeout(50)
            expect(heading).to_be_in_viewport()
        else:
            page.wait_for_timeout(60)
            mid = page.evaluate("scrollY")
            target = section.evaluate("el => el.getBoundingClientRect().top + scrollY")
            assert mid < target - 10, f"the page jumped instead of scrolling ({mid} of {target})"
            expect(heading).to_be_in_viewport(timeout=3000)
        expect(heading).to_be_focused()
        assert path_of(page) == f"/#{AGENTS_ID}", path_of(page)
    print(f"PASS {width}px to agents ({motion}): the anchor goes down to the agents section and focuses its heading")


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
        page.locator(f"section#{AGENTS_ID}").get_by_role("link", name=re.compile(r"^Connect your agent\b")).click()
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
        tails = card.locator(".ec-tail").evaluate_all("els => els.map(el => el.getAttribute('d'))")
        page.wait_for_timeout(500)
        assert card.locator(".ec-tail").evaluate_all("els => els.map(el => el.getAttribute('d'))") == tails, "An end-card ribbon end creeps under reduced motion"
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
        # Under the goal box, under the agents row, and in the footer: each named by its words alone.
        expect(page.get_by_role("link", name="Connect your agent", exact=True)).to_have_count(3)
        open_live(page, origin + "/connect")
        expect(page.get_by_role("link", name="Choose your app", exact=True)).to_have_count(1)
        open_live(page, origin + "/start?goal=Nearby%20planets")
        expect(page.get_by_role("button", name="Timing", exact=True)).to_have_count(1)
        # The app's not-found screen.
        open_live(page, origin + "/library/no-such-report")
        expect(page.get_by_role("link", name="Open the encrypted-math report", exact=True)).to_have_count(1)
    with journey(browser, origin, 1280, local=("/no-such-page",), console_ok=("status of 404",)) as (_, page):
        # The static 404 page draws the same arrow in its own stylesheet.
        page.goto(origin + "/no-such-page")
        expect(page.get_by_role("link", name="Open the encrypted-math report", exact=True)).to_have_count(1)
    print("PASS accessible names: links and options are named by their words alone, on the not-found screens too")


def check_lab_section(browser, origin, width):
    """The research-lab section: its two-sentence heading, three statements in a list, a figure, and no link; the
    homepage shows no measurement and no study's question. Its visible text is exactly the heading, the statements and
    the figure's one label: no control, readout, form name or seed. The review hook stays out of this (production)
    build: no `window.__lab`, no `data-form`. With motion allowed the figure moves on screen (two moments 2.5 s apart
    differ: playback holds the still for about 1.55 s first), lights the statement it acts out, and rests off screen."""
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
        assert page.evaluate("typeof window.__lab") == "undefined", "the figure's review hook reached the production build"
        assert figure.get_attribute("data-form") is None, "the figure names its form in the production build"
        expect(figure).to_have_attribute("class", re.compile(r"\blab-fig\b"))
        figure.scroll_into_view_if_needed()
        expect(figure).to_have_attribute("data-live", "true")
        visible = """(el, skip) => { const out = []; const walk = (n) => { for (const c of n.childNodes) {
            if (c.nodeType === 3) { const t = c.textContent.trim(), p = c.parentElement;
              if (t && p && p.getClientRects().length && getComputedStyle(p).visibility !== 'hidden') out.push(t); }
            else if (c.nodeType === 1 && !(skip && c.matches(skip))) walk(c); } }; walk(el); return out.join(' ').replace(/\\s+/g, ' '); }"""
        words = section.evaluate(visible, ".lab-fig")
        expected = " ".join([LAB_HEADING] + [x for title, text, names in zip(LAB_STEPS, LAB_SENTENCES, LAB_NAMES)
                                             for x in [title, text] + (names[1] if names else [])])
        for names in filter(None, LAB_NAMES):
            items = section.get_by_role("list", name=names[0]).get_by_role("listitem")
            expect(items).to_have_text(names[1])
        assert words == expected, f"The lab section shows more than its words: {words!r}"
        # Once the canvas has taken over, the label is painted, not text; while the inline still shows, it is text.
        drawn = figure.evaluate(visible, None)
        assert drawn in ("agent", ""), f"The lab figure shows text other than its one label: {drawn!r}"
        assert section.locator("button, input, select, textarea, [role=button], [role=slider]").count() == 0, "a control in the lab section"
        first = figure.evaluate(DRAWING)
        ground, paper = figure.evaluate(CANVAS_GROUND)
        assert ground == paper, f"The lab figure's canvas is not the page's colour: {ground} on {paper}"
        page.wait_for_timeout(2500)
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


# Orange pixels on the hero canvas in a band of the row's width (inset by `inset` px each side), from `top` to `bottom`
# px relative to the row's bottom edge (negative: above it).
ORANGE_BAND = """([canvas, row, edge, top, bottom, inset]) => {
  const c = canvas.getBoundingClientRect(), b = row.getBoundingClientRect(), k = canvas.width / c.width;
  const ref = edge === 'top' ? b.top : b.bottom;
  const x = Math.max(0, Math.floor((b.left - c.left + inset) * k)), y = Math.max(0, Math.floor((ref - c.top + top) * k));
  const w = Math.max(1, Math.floor((b.width - 2 * inset) * k)), h = Math.max(1, Math.ceil((bottom - top) * k));
  const d = canvas.getContext('2d').getImageData(x, y, w, h).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 12 && d[i] > 150 && d[i] - d[i + 2] > 80 && d[i] - d[i + 1] > 40) n++;
  return n; }"""


def check_goal_glow(browser, origin, width):
    """With motion allowed, the goal box holding the caret answers with one thin orange line that comes out from under
    the row: orange appears just below the row's bottom edge near its centre within a second, none above the row's top
    edge, and it is gone after the box loses focus. (Under reduced motion it is simply present while focused.)"""
    with journey(browser, origin, width, motion="no-preference") as (_, page):
        open_live(page, origin)
        canvas = page.locator(f"{HERO} canvas").element_handle()
        row = page.locator("#goal .ask-row").element_handle()
        under = [canvas, row, "bottom", 1, 9, 0]
        under_middle = lambda: page.evaluate(ORANGE_BAND, [canvas, row, "bottom", 1, 9, 0])
        above = lambda: page.evaluate(ORANGE_BAND, [canvas, row, "top", -40, -1, -40])
        page.wait_for_timeout(600)
        assert under_middle() == 0, "Orange under the goal box before it was focused"
        field = page.get_by_label(ASK)
        rest = field.evaluate("el => getComputedStyle(el).borderTopColor")
        field.click()
        expect(field).to_be_focused()
        ring = field.evaluate("el => ({ outline: getComputedStyle(el).outlineStyle, top: getComputedStyle(el).borderTopColor })")
        assert ring["outline"] == "none", f"The goal box draws an outline on focus: {ring}"
        assert ring["top"] == rest, f"The goal box's top border changes on focus: {rest} to {ring['top']}"
        page.wait_for_function(f"(args) => ({ORANGE_BAND})(args) > 0", arg=under, timeout=1000)
        page.wait_for_timeout(900)
        assert above() == 0, "The goal box's orange reaches above the row's top edge"
        page.mouse.move(2, 2)  # the click left the pointer over the box, which holds the line too
        page.get_by_label(ASK).blur()
        page.wait_for_function(f"(args) => ({ORANGE_BAND})(args) === 0", arg=under, timeout=1500)
    print(f"PASS {width}px goal glow: no ring or bright border on focus; one orange line out from under the row, none above it, gone after blur")


def check_goal_glow_still(browser, origin):
    """Under reduced motion the line does not grow: with the box focused it is simply there in the still frame."""
    with journey(browser, origin, 1440, motion="reduce") as (_, page):
        open_live(page, origin)
        canvas = page.locator(f"{HERO} canvas").element_handle()
        row = page.locator("#goal .ask-row").element_handle()
        under = [canvas, row, "bottom", 1, 9, 0]
        assert page.evaluate(ORANGE_BAND, under) == 0
        page.get_by_label(ASK).focus()
        page.wait_for_timeout(100)
        assert page.evaluate(ORANGE_BAND, under) > 0, "no line under the focused box under reduced motion"
        page.get_by_label(ASK).blur()
        page.wait_for_timeout(100)
        assert page.evaluate(ORANGE_BAND, under) == 0, "the line stays after blur under reduced motion"
    print("PASS goal glow, reduced motion: the line is present while focused, with no growth")


# The bar on every screen: three quiet links and the "Request lab access" button; on phones only the wordmark and the button.
BAR = [("About", "/about"), ("Technical Library", "/library"), ("Talk to us", "/talk")]
FOOTER = [("About", "/about"), ("Technical Library", "/library"), ("Connect your agent", "/connect"), ("Your digs", "/digs"),
          ("Talk to us", "/talk"), ("Request lab access", "/sign-in"), ("API reference", "/api/openapi.json")]
SCREENS = ["/", "/library", "/library/encrypted-math", "/investigation", "/connect", "/digs", "/start", "/start/request",
           "/about", "/talk", "/sign-in", "/library/nope"]


def check_bar(browser, origin):
    """Every screen's bar: About, Reports, Talk to us, then "Request lab access" as the hairline button (never orange); no
    "Start a dig" and no "Connect". Under 640px the links leave the bar for the footer. The footer row is the same on
    every screen, with "Connect your agent" written out."""
    for width in (390, 1440):
        with journey(browser, origin, width) as (_, page):
            for address in SCREENS:
                open_live(page, origin + address)
                page.wait_for_function("() => document.querySelector('main h1')")
                bar = page.get_by_role("banner")
                links = bar.get_by_role("link").evaluate_all(
                    "els => els.filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map(el => [el.textContent.trim(), el.getAttribute('href')])")
                want = ([["Rabbithole", "/"]] + ([list(x) for x in BAR] if width >= 640 else []) + [["Request lab access", "/sign-in"]])
                assert links == want, f"{address} at {width}px: the bar holds {links}"
                button = bar.get_by_role("link", name="Request lab access", exact=True)
                assert "btn-quiet" in (button.get_attribute("class") or ""), "Request lab access is not the bar's hairline button"
                assert button.evaluate("el => getComputedStyle(el).backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent")
                expect(bar.get_by_role("link", name="Start a dig")).to_have_count(0)
                expect(bar.get_by_role("link", name="Connect", exact=True)).to_have_count(0)
                assert page.locator("main .btn:not(.btn-quiet)").count() <= 1, f"{address} has more than one orange primary"
                footer = page.get_by_role("contentinfo").get_by_role("link").evaluate_all("els => els.map(el => [el.textContent.trim(), el.getAttribute('href')])")
                assert footer == [list(x) for x in FOOTER], f"{address}: the footer holds {footer}"
            open_live(page, origin + "/sign-in")
            expect(page.get_by_role("banner").get_by_role("link", name="Request lab access", exact=True)).to_have_attribute("aria-current", "page")
            if width >= 640:
                open_live(page, origin + "/about")
                expect(page.get_by_role("banner").get_by_role("link", name="About", exact=True)).to_have_attribute("aria-current", "page")
    print("PASS bar: About, Reports, Talk to us and the Request lab access button on every screen (the button alone on phones); the footer row")


def check_lab_access(browser, origin, width):
    """/sign-in ("Join the lab"): an email goes to the access list and the form gives way to one line that says so. A
    failure keeps the address in the box and says what to do, and pressing the button twice sends one request."""
    saved = "You’re on the list. We’ll write to you when there’s a place."
    with journey(browser, origin, width) as (context, page):
        asked, answers = [], [(400, {"code": "22023", "message": "INVALID_EMAIL"}), (503, {"message": "down"}), "drop", "hold"]
        held = []

        def access_list(route):
            if route.request.method != "POST":
                return route.fallback()
            asked.append(route.request.post_data_json)
            answer = answers[min(len(asked), len(answers)) - 1]
            if answer == "drop":
                return route.abort()
            if answer == "hold":
                return held.append(route)
            return route.fulfill(status=answer[0], json=answer[1])

        context.route(f"{REST}/rpc/request_lab_access", access_list)
        open_live(page, origin + "/sign-in")
        expect(page).to_have_title("Join the lab | Rabbithole")
        expect(page.get_by_role("heading", level=1, name="Join the lab α")).to_be_visible()
        assert_landmarks(page, "Request lab access")
        email, button = page.get_by_label("Email"), page.get_by_role("main").get_by_role("button", name="Request access", exact=True)
        problem = page.get_by_role("main").get_by_role("alert")
        # The page promises no link and no account: there are none yet.
        assert not re.search(r"access link|creates your account", page.get_by_role("main").inner_text()), "the page promises a link or an account"

        # Nothing typed: the browser asks for an address and nothing is sent.
        button.click()
        assert not asked, "an empty form was sent"

        # The browser takes "ada@example"; the list does not, and says it is the address that is wrong.
        email.fill("ada@example")
        email.press("Enter")
        expect(problem).to_have_text("Check the address and try again.")
        expect(email).to_have_attribute("aria-invalid", "true")
        expect(email).to_be_focused()

        # The list is down, then the connection drops: the address stays in the box.
        email.fill("ada@example.org")
        for _ in range(2):
            button.click()
            expect(problem).to_have_text("That did not go through. Check your connection and try again.")
            expect(email).to_have_value("ada@example.org")
            expect(email).not_to_have_attribute("aria-invalid", "true")

        # While one is on its way, a second press sends nothing.
        email.press("Enter")
        expect(page.get_by_role("main").get_by_role("button", name="Sending", exact=True)).to_have_attribute("aria-disabled", "true")
        expect(problem).to_have_count(0)
        email.press("Enter")
        page.wait_for_timeout(200)
        assert asked == [{"p_email": "ada@example"}] + [{"p_email": "ada@example.org"}] * 3, f"the list was sent {asked}"
        assert_no_sideways(page, "/sign-in")
        held[0].fulfill(status=204)

        # Saved: the form gives way to the line, which has the keyboard's place and is read aloud.
        line = page.get_by_text(saved, exact=True)
        expect(line).to_be_visible()
        expect(line).to_be_focused()
        expect(page.get_by_role("main").locator("form")).to_have_count(0)
        assert_landmarks(page, "Request lab access, saved")
        assert_no_sideways(page, "/sign-in, saved")
        assert path_of(page) == "/sign-in", f"the address changed to {path_of(page)}"
    print(f"PASS lab access at {width}: an email is saved once, a refused or failed one says what to do and keeps the address")


def check_placeholder_screens(browser, origin):
    """/about and /talk each open with one main and one h1 (designed, not finished: docs/placeholders.md). Talk to us
    writes to CONTACT_EMAIL."""
    with journey(browser, origin, 1280) as (context, page):
        open_live(page, origin + "/about")
        expect(page).to_have_title("About | Rabbithole")
        expect(page.get_by_role("heading", level=1, name="About Rabbithole")).to_be_visible()
        expect(page.get_by_role("heading", level=2)).to_have_text(["What we do", "Talk to us"])
        assert_landmarks(page, "About")
        # The film: a clean poster that is one button, labelled in its lower-left corner; no controls until it is pressed.
        film, start = page.locator("video.about-film-video"), page.get_by_role("button", name="Watch the film", exact=True)
        expect(start).to_have_count(1)
        assert film.evaluate("v => v.paused && !v.controls"), "the film shows controls or plays before it is asked to"
        frame, label = page.locator(".about-film").bounding_box(), page.locator(".about-film-watch").bounding_box()
        button = start.bounding_box()
        assert abs(button["width"] - frame["width"]) < 3 and abs(button["height"] - frame["height"]) < 3, "the whole poster is not the button"
        assert label["x"] - frame["x"] < 40 and frame["y"] + frame["height"] - (label["y"] + label["height"]) < 40, "the label is not in the lower-left corner"
        start.click()
        expect(start).to_have_count(0)
        assert film.evaluate("v => v.controls"), "the browser's controls did not appear once the film started"
        film.evaluate("v => v.pause()")
        page.get_by_role("main").get_by_role("link", name="Talk to us", exact=True).click()
        expect(page).to_have_url(origin + "/talk")
        expect(page).to_have_title("Talk to us | Rabbithole")
        expect(page.get_by_role("heading", level=1, name="Talk to us")).to_be_visible()
        assert_landmarks(page, "Talk to us")
        mail = page.get_by_role("main").get_by_role("link", name=CONTACT_EMAIL, exact=True)
        expect(mail).to_have_attribute("href", f"mailto:{CONTACT_EMAIL}")
    print("PASS placeholder screens: /about and /talk open, the address is CONTACT_EMAIL")
