"""Addresses: each old address lands on its new one in place, an unknown path is a real 404, every screen has one
main and one h1, and no screen scrolls sideways on a phone."""

from playwright.sync_api import expect

from browser_guest import seed_guest
from browser_home import DIG
from browser_kit import assert_landmarks, assert_no_sideways, journey, open_live, path_of
from browser_run import LAB_ID, LAB_RUN, as_run, fake_labs, fake_run

# tests/web/route.test.ts's legacy() cases, as whole addresses, then the rest of the design's list.
LEGACY = [
    ("/?run=abc&utm_source=x#top", "/run/abc"),
    ("/?example=scent-trails", "/reports/scent-trails"),
    ("/?start=ant%20trails", "/start?goal=ant%20trails"),
    ("/?ask=1", "/start/request"),
    ("/?dig=42", "/lab/42"),
    ("/#connect-cursor", "/connect#cursor"),
    ("/#example-curl", "/connect#example-curl"),
    ("/#replay", "/investigation"),
    ("/#get-title", "/reports"),
    ("/#digs", "/digs"),
    ("/?example=earworms", "/reports/earworms"),
    ("/#connect", "/connect"),
    ("/#agents", "/connect"),
    ("/#record", "/reports"),
]


def check_legacy_addresses(browser, origin):
    """Each old address opens its new one in a fresh tab without adding a history entry: Back never passes through
    the old address."""
    with journey(browser, origin, 1280) as (context, page):
        page.goto(origin + "/reports")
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
    for path in ("/no-such-page", "/run/a/b", "/reports/earworms/extra", "/assets/"):
        with journey(browser, origin, 1280, local=(path,), console_ok=("status of 404",)) as (_, page):
            response = page.goto(origin + path)
            assert response.status == 404, f"{path} answered {response.status}"
            expect(page).to_have_title("Page not found | Rabbithole")
            expect(page.get_by_role("heading", level=1)).to_contain_text("does not exist")
            expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
            expect(page.locator("#root")).to_have_count(0)
            expect(page.get_by_role("link", name="Back to the homepage")).to_have_attribute("href", "/")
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
        ("/", "The homepage"), ("/investigation", "The investigation"), ("/reports", "The reports index"),
        ("/reports/encrypted-math", "The encrypted-math report"), ("/reports/scent-trails", "The scent-trails report"),
        ("/reports/earworms", "The earworm sample"), ("/reports/nope", "An unknown report"),
        ("/start", "The guided start with no goal"), ("/start?goal=ant%20trails", "The guided start"),
        ("/start/request", "The request card"), ("/run/run-landmarks", "A run"), ("/connect", "Connect"),
        ("/digs", "Your digs"), (f"/lab/{LAB_ID}", "An earlier lab"), ("/lab/missing", "An unknown lab"),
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
    """At 390 and 360 wide, the homepage, Connect, the investigation, a report and a run page fit the screen."""
    for width in (390, 360):
        with journey(browser, origin, width, 800) as (context, page):
            token = seed_guest(context)
            fake_run(context, as_run("fixture", "run-narrow"), token, [])
            context.route("https://placeholder.supabase.co/functions/v1/research-api/v1/keys",
                          lambda route: route.fulfill(json={"keys": []}) if route.request.method == "GET" else route.fallback())
            for address in ("/", "/connect", "/investigation", "/reports/encrypted-math", "/run/run-narrow"):
                open_live(page, origin + address)
                page.wait_for_function("() => document.querySelector('main h1')")
                if address == "/run/run-narrow":
                    expect(page.get_by_role("button", name="Download Markdown")).to_be_visible()
                page.mouse.wheel(0, 20000)
                page.wait_for_timeout(300)
                assert_no_sideways(page, address)
    print("PASS phone widths: nothing scrolls sideways at 390 and 360 on /, /connect, /investigation, a report and a run")
