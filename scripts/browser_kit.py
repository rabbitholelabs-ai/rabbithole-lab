"""What every journey stands on: the traffic fence, the console watch, opening the live page, and small probes.

Every request a page makes is routed before the page exists. The built site's own files and the app's paths are
allowed, the Google Fonts stylesheet is answered with an empty sheet, and anything else is recorded as a failure and
aborted. A journey adds exact local fakes for the API calls it means to make (context routes added later run first,
and `route.fallback()` hands a request back to the fence). No request leaves the machine.

Every uncaught page error, and every console error that is not the expected noise of a deliberately failed request,
fails the journey that saw it.
"""

import re
from contextlib import contextmanager
from urllib.parse import urlsplit

from playwright.sync_api import expect

LIVE = "() => document.getElementById('root').childElementCount > 0 && !document.querySelector('#root[data-static]')"
# All the app's CSS ships in one stylesheet (apps/web/vite.config.ts): the document links it once and no screen brings another.
SHEETS = "() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.getAttribute('href')).filter((h) => h.startsWith('/'))"
SIDEWAYS = "() => document.documentElement.scrollWidth - innerWidth"
API_HOST = "placeholder.supabase.co"
API = f"https://{API_HOST}/functions/v1/research-api"
REST = f"https://{API_HOST}/rest/v1"

# Set by check-browser.py: the app's path patterns (vercel.json's rewrites to /index.html), as regular expressions.
APP_PATHS: list[re.Pattern] = []
# Set by check-browser.py: the paths the host sends on for good (vercel.json's redirects), as regular expressions.
MOVED_PATHS: list[re.Pattern] = []


def app_path(path):
    return path == "/" or any(p.fullmatch(path) for p in APP_PATHS)


def make_page(context, origin, failures, local=(), console_ok=()):
    """Fence all traffic before creating the page. `local` names extra local paths a journey asks for on purpose
    (an unknown address); `console_ok` lists substrings of console errors that journey expects."""
    host = urlsplit(origin).netloc

    def intercept(route):
        request = route.request
        url = urlsplit(request.url)
        if request.method == "GET":
            if (url.scheme, url.netloc) == ("http", host) and (
                app_path(url.path) or any(p.fullmatch(url.path) for p in MOVED_PATHS) or url.path in ("/index.html", "/icon.svg", "/favicon.ico", "/film-poster.jpg", "/film.mp4", *local)
                or url.path.startswith("/assets/")
            ):
                return route.continue_()
            if url.scheme == "https" and url.netloc == "fonts.googleapis.com" and request.resource_type == "stylesheet":
                return route.fulfill(content_type="text/css", body="")
        failures.append(f"Unexpected {request.method} {url.netloc}{url.path}")
        route.abort()

    def intercept_socket(socket):
        # Realtime went with the lab view: no screen opens a socket. A routed socket never reaches a server.
        url = urlsplit(socket.url)
        failures.append(f"Unexpected WebSocket {url.netloc}{url.path}")

    def console(message):
        if message.type != "error":
            return
        text = message.text
        where = urlsplit(message.location.get("url") or "")
        # A request the fence or a fake aborted on purpose, or a fake's deliberate error status (a 401, a 422, a 503):
        # the fence already records anything it did not expect, so the browser's own line about it is noise.
        if text.startswith("Failed to load resource") and ("net::ERR_" in text or where.netloc == API_HOST):
            return
        if any(ok in text for ok in console_ok):
            return
        failures.append(f"Console error on {urlsplit(page.url).path}: {text}")

    context.route("**/*", intercept)
    context.route_web_socket("**/*", intercept_socket)
    page = context.new_page()
    page.on("pageerror", lambda error: failures.append(f"Page error on {urlsplit(page.url).path}: {error}"))
    page.on("console", console)
    return page


@contextmanager
def journey(browser, origin, width=1280, height=900, motion="reduce", script=True, local=(), console_ok=()):
    """A fresh browser context and its fenced page. Fence failures fail the journey even when its own checks pass."""
    context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion=motion,
                                  service_workers="block", java_script_enabled=script, accept_downloads=True)
    failures = []
    page = make_page(context, origin, failures, local, console_ok)
    try:
        yield context, page
    except BaseException as error:
        context.close()
        if failures:
            raise AssertionError(f"{error}\nAlso: " + "\n".join(failures)) from error
        raise
    context.close()
    if failures:
        raise AssertionError("\n".join(failures))


def open_live(page, url):
    """Open an address and wait until the live page stands where the build's drawing was."""
    response = page.goto(url)
    page.wait_for_function(LIVE)
    return response


def reload_live(page):
    page.reload()
    page.wait_for_function(LIVE)


def path_of(page):
    url = urlsplit(page.url)
    return url.path + (f"?{url.query}" if url.query else "") + (f"#{url.fragment}" if url.fragment else "")


def check_one_sheet(page, where):
    sheets = page.evaluate(SHEETS)
    assert len(sheets) == 1 and sheets[0].startswith("/assets/style-"), f"{where} links {sheets}, not the one stylesheet"


def assert_no_sideways(page, where):
    over = page.evaluate(SIDEWAYS)
    assert over <= 0, f"{where} scrolls sideways by {over}px at {page.viewport_size['width']}px"


def assert_landmarks(page, where):
    """One main landmark and one top-level heading on every screen. The main is `#main`, where the skip link points, so
    the link works without script too."""
    expect(page.locator("main"), f"{where}: one main").to_have_count(1)
    expect(page.locator("main#main"), f"{where}: the main is #main, the skip link's target").to_have_count(1)
    expect(page.locator("h1"), f"{where}: one h1").to_have_count(1)


def download_text(page, button):
    """Press a download button; return the file's suggested name and its text."""
    with page.expect_download() as pending:
        button.click()
    download = pending.value
    return download.suggested_filename, download.path().read_text(encoding="utf-8")
