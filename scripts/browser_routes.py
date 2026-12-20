"""Addresses: each old address lands on its new one in place, an unknown path is a real 404, every screen has one
main and one h1, and no screen scrolls sideways on a phone."""

import json
import re
from pathlib import Path

from playwright.sync_api import expect

from browser_guest import seed_guest
from browser_home import DIG
from browser_kit import assert_landmarks, assert_no_sideways, journey, open_live, path_of
from browser_run import LAB_ID, LAB_RUN, as_run, fake_labs, fake_run

# The old addresses and their new ones, shared with tests/web/route.test.ts (which checks legacy() on each).
LEGACY = [(f"/{c['search']}{c['hash']}", c["to"])
          for c in json.loads((Path(__file__).resolve().parents[1] / "tests/web/legacy-cases.json").read_text())["cases"]]


def check_legacy_addresses(browser, origin):
    """Each old address opens its new one in a fresh tab without adding a history entry: Back never passes through
    the old address."""
    with journey(browser, origin, 1280) as (context, page):
        page.goto(origin + "/library")
        first_entry = page.evaluate("history.length")
    for old, new in LEGACY:
        with journey(browser, origin, 1280) as (context, page):
            context.route(DIG, lambda route: route.fulfill(json={"question": "Which trails?", "options": ["Rain", "Sun"]}))
            fake_labs(context, {})
            open_live(page, origin + old)
            expect(page.locator("main h1")).to_have_count(1)
            assert path_of(page) == new, f"{old} opened {path_of(page)}, not {new}"
            length = page.evaluate("history.length")
            assert length == first_entry, f"{old} left {length} history entries, a fresh tab has {first_entry}"
    print(f"PASS legacy addresses: {len(LEGACY)} old addresses open their new ones in place, no extra history entry")


def check_unknown_path(browser, origin):
    """An address the app does not hold gets the static 404 page with status 404, not the app."""
    for path in ("/no-such-page", "/run/a/b", "/library/earworms/extra", "/reports/a/b", "/assets/"):
        # The host drops a trailing slash first (`/assets/` → `/assets`), so both forms are asked for on purpose.
        with journey(browser, origin, 1280, local=(path, path.rstrip("/")), console_ok=("status of 404",)) as (_, page):
            response = page.goto(origin + path)
            assert response.status == 404, f"{path} answered {response.status}"
            expect(page).to_have_title("Page not found | Rabbithole")
            expect(page.get_by_role("heading", level=1)).to_contain_text("does not exist")
            expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
            expect(page.locator("#root")).to_have_count(0)
            expect(page.locator("main#main")).to_have_count(1)
            expect(page.get_by_role("link", name="Back to the homepage")).to_have_attribute("href", "/")
            expect(page.get_by_role("banner").get_by_role("link", name="Request lab access", exact=True)).to_have_attribute("href", "/sign-in")
    print("PASS unknown paths: status 404 with the static not-found page")


def screens(context, token):
    """Every screen the app holds, with the fakes each needs to settle. Returns (address, what) pairs."""
    fake_run(context, as_run("fixture", "run-landmarks"), token, [])
    fake_labs(context, {LAB_ID: LAB_RUN}, mine=[])
    context.route(DIG, lambda route: route.fulfill(json={"question": "Which trails?", "options": ["Rain", "Sun"]}))
    context.route("https://placeholder.supabase.co/functions/v1/research-api/v1/runs",
                  lambda route: route.fulfill(json={"runs": [], "next_cursor": None}) if route.request.method == "GET" else route.fallback())
    context.route("https://placeholder.supabase.co/functions/v1/research-api/v1/keys",
                  lambda route: route.fulfill(json={"keys": []}) if route.request.method == "GET" else route.fallback())
    return [
        ("/", "The homepage"), ("/investigation", "The investigation"), ("/library", "The Technical Library"),
        ("/library/encrypted-math", "The encrypted-math post"), ("/library/scent-trails", "The scent-trails post"),
        ("/library/earworms", "The earworm sample"), ("/library/nope", "An unknown post"),
        ("/start", "The guided start with no goal"), ("/start?goal=ant%20trails", "The guided start"),
        ("/start/request", "The request card"), ("/run/run-landmarks", "A run"), ("/connect", "Connect"),
        ("/digs", "Your digs"), (f"/lab/{LAB_ID}", "An earlier lab"), ("/lab/missing", "An unknown lab"),
        ("/sign-in", "Request lab access"), ("/about", "About"), ("/talk", "Talk to us"),
    ]


def check_landmarks(browser, origin):
    """Every screen has exactly one main landmark and one h1 once it has settled, and moving between screens never
    leaves two."""
    with journey(browser, origin, 1280) as (context, page):
        token = seed_guest(context)
        for address, what in screens(context, token):
            open_live(page, origin + address)
            page.wait_for_function("() => document.querySelector('main h1')")
            page.wait_for_timeout(250)
            assert_landmarks(page, what)
    print("PASS landmarks: one main and one h1 on each of the app's screens")


def check_no_sideways_scroll(browser, origin):
    """At 390 and 360 wide, the homepage, Connect, the investigation, the library, a post and a run page fit the screen."""
    for width in (390, 360):
        with journey(browser, origin, width, 800) as (context, page):
            token = seed_guest(context)
            fake_run(context, as_run("fixture", "run-narrow"), token, [])
            context.route("https://placeholder.supabase.co/functions/v1/research-api/v1/keys",
                          lambda route: route.fulfill(json={"keys": []}) if route.request.method == "GET" else route.fallback())
            for address in ("/", "/connect", "/investigation", "/library", "/library/encrypted-math", "/library/scent-trails", "/run/run-narrow", "/about", "/talk", "/sign-in"):
                open_live(page, origin + address)
                page.wait_for_function("() => document.querySelector('main h1')")
                if address == "/run/run-narrow":
                    expect(page.get_by_role("button", name="Download Markdown")).to_be_visible()
                page.mouse.wheel(0, 20000)
                page.wait_for_timeout(300)
                assert_no_sideways(page, address)
    print("PASS phone widths: nothing scrolls sideways at 390 and 360 on /, /connect, /investigation, /library, two posts, a run, /about, /talk and /sign-in")


def check_trailing_slash(browser, origin):
    """The host drops one trailing slash with a permanent redirect (vercel.json `trailingSlash: false`), so an app
    path written with one opens its screen at the bare address."""
    with journey(browser, origin, 1280, local=("/connect/", "/library/encrypted-math/")) as (_, page):
        for slashed, bare, heading in (("/connect/", "/connect", "Connect your agent"),
                                       ("/library/encrypted-math/", "/library/encrypted-math", None)):
            response = open_live(page, origin + slashed)
            assert response.status == 200, f"{slashed} answered {response.status}"
            assert response.request.redirected_from is not None, f"{slashed} was not redirected"
            assert response.request.redirected_from.redirected_to is not None
            first = response.request.redirected_from
            assert first.response().status == 308, f"{slashed} redirected with {first.response().status}, not 308"
            assert path_of(page) == bare, f"{slashed} landed on {path_of(page)}, not {bare}"
            if heading:
                expect(page.get_by_role("heading", level=1, name=heading)).to_be_visible()
            else:
                expect(page.locator("main h1")).to_have_count(1)
    print("PASS trailing slash: /connect/ and a post with a slash land on their bare addresses with a 308")


# A screen whose code is fetched only when it is first opened (main.tsx), and its words when that code is missing
# (lib/screen-code.ts NOT_LOADED).
NOT_LOADED = "This page didn’t load."


def check_screen_code_missing(browser, origin):
    """A screen's code that never arrives: the page reloads once by itself, then says the page did not load and offers
    a reload and the way home, never a blank page."""
    with journey(browser, origin, 1280, console_ok=("Failed to fetch dynamically imported module", "error occurred in", "CodeMissing",
                                                    "A screen's code did not load")) as (context, page):
        missing = []

        def drop(route):
            missing.append(route.request.url)
            route.abort()

        context.route(re.compile(r".*/assets/Connect-[^/]*\.js$"), drop)
        open_live(page, origin + "/connect")
        expect(page.get_by_role("heading", level=1, name=NOT_LOADED)).to_be_visible()
        expect(page.get_by_role("button", name="Reload", exact=True)).to_be_visible()
        expect(page.get_by_role("link", name="Back to the homepage", exact=True)).to_have_attribute("href", "/")
        assert_landmarks(page, "The page that did not load")
        assert len(missing) >= 2, f"The page did not try again by itself: {missing}"
    print("PASS screen code missing: one reload by itself, then the didn't-load words with Reload and the way home")
