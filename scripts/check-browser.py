"""Smoke-test a production build made with the CI placeholder Supabase URL."""

import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from browser_connector import check_connector
from browser_frame import check_frame, open_live, reload_live
from browser_guidance import check_guidance
from browser_preview import check_preview
from browser_sources import check_sources

DIST = Path(__file__).resolve().parents[1] / "dist"
QUESTION = "Why do some songs get stuck in your head?"


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def make_page(context, origin, failures):
    """Fence all traffic before creating the page; journeys may add exact local fakes."""
    def intercept(route):
        request = route.request
        url = urlsplit(request.url)
        if request.method == "GET":
            if (url.scheme, url.netloc) == ("http", urlsplit(origin).netloc) and (
                url.path in ("/", "/index.html", "/icon.svg", "/favicon.ico")
                or url.path.startswith("/assets/")
            ):
                return route.continue_()
            if url.scheme == "https" and url.netloc == "fonts.googleapis.com" and request.resource_type == "stylesheet":
                return route.fulfill(content_type="text/css", body="")
            if (url.scheme, url.netloc, url.path) == ("https", "placeholder.supabase.co", "/rest/v1/runs") and not urlsplit(request.frame.url).query:
                return route.fulfill(json=[])
        failures.append(f"Unexpected {request.method} {url.netloc}{url.path}")
        route.abort()

    def intercept_socket(socket):
        url = urlsplit(socket.url)
        if (url.scheme, url.netloc, url.path) != ("wss", "placeholder.supabase.co", "/realtime/v1/websocket") or urlsplit(page.url).query:
            failures.append(f"Unexpected WebSocket {url.netloc}{url.path}")
        # A routed socket stays local unless connect_to_server is explicitly called.

    context.route("**/*", intercept)
    context.route_web_socket("**/*", intercept_socket)
    page = context.new_page()
    page.on("pageerror", lambda error: failures.append(f"Page error: {error}"))
    return page


def check_journey(browser, origin, width):
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  reduced_motion="reduce", service_workers="block")
    failures = []
    page = make_page(context, origin, failures)
    try:
        open_live(page, origin)
        topic = page.get_by_label("What is your goal?")
        expect(topic).to_be_visible()
        connector = page.get_by_role("link", name="Connect your agent", exact=True)
        connector.focus()
        connector.press("Enter")
        expect(page).to_have_url(origin + "/#agents")
        expect(page.get_by_role("heading", name="Connect your agent")).to_be_in_viewport()
        # A saved shortcut must reopen the same picker without creating a key.
        reload_live(page)
        expect(page.locator("#connect")).to_be_focused()
        expect(page.get_by_role("heading", name="Connect your agent")).to_be_in_viewport()
        picker = page.get_by_role("group", name="Choose your app")
        marks = picker.locator("img")
        expect(marks).to_have_count(6)
        assert marks.evaluate_all("(imgs) => imgs.every(img => img.complete && img.naturalWidth > 0)")
        for app in ("ChatGPT", "Cursor", "GitHub Copilot", "Gemini CLI", "Another app", "Claude", "API & SDK"):
            choice = page.get_by_role("button", name=app, exact=True)
            choice.focus()
            choice.press("Enter")
            title = page.get_by_role("heading", name=app, exact=True)
            expect(title).to_be_visible()
            if app == "ChatGPT":
                expect(page.get_by_text("ChatGPT connects through OAuth sign-in", exact=False)).to_be_visible()
                expect(page.get_by_label("Key name", exact=True)).to_be_hidden()
            elif app == "Claude":
                expect(page.get_by_role("button", name="Copy the Claude connector URL")).to_be_visible()
                page.get_by_label("Use with").select_option("code")
                expect(page.get_by_role("button", name="Copy the Claude Code command")).to_be_visible()
            elif app == "GitHub Copilot":
                expect(page.get_by_role("button", name="Copy the Copilot configuration")).to_be_visible()
                expect(page.locator(".ag-snip")).to_contain_text("~/.copilot/mcp-config.json")
            elif app == "Gemini CLI":
                expect(page.get_by_role("button", name="Copy the Gemini CLI command")).to_be_visible()
                expect(page.locator(".ag-snip")).to_contain_text("gemini mcp add --scope user --transport http")
            elif app == "API & SDK":
                page.get_by_label("Interface", exact=True).select_option("sdk")
                expect(page.get_by_text("await client.runs.preview", exact=False)).to_be_visible()
            else:
                expect(page.get_by_role("button", name="Copy the MCP configuration")).to_be_visible()
            if width < 761:
                page.get_by_role("button", name="Choose another app", exact=False).click()
                expect(choice).to_be_focused()
        sample = page.get_by_role("link", name="Explore the earworm sample report")
        sample.click()
        expect(page).to_have_url(origin + "/?example=earworms")
        expect(page.get_by_role("heading", name=QUESTION, exact=True)).to_be_visible()
        expect(page.get_by_text("Sample report adapted from the public earworm lab.", exact=True)).to_be_visible()
        with page.expect_download() as pending:
            page.get_by_role("button", name="Download Markdown").click()
        download = pending.value
        if download.suggested_filename != "rabbithole-example-earworms.md":
            raise AssertionError(f"Unexpected report filename: {download.suggested_filename}")
        content = download.path().read_text(encoding="utf-8")
        if QUESTION not in content or "Inner Voice Fit" not in content:
            raise AssertionError("Downloaded Markdown is missing the sample question or its candidate")
        page.get_by_role("link", name="Back to the homepage").click()
        expect(page).to_have_url(origin + "/#get-title")
        expect(topic).to_be_visible()
    finally:
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))
    print(f"PASS {width}px: connector, public report, Markdown export, return home")


def main():
    if not (DIST / "index.html").is_file():
        raise SystemExit("Build the frontend with the CI placeholder settings first.")
    handler = partial(StaticFiles, directory=str(DIST))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                try:
                    origin = f"http://127.0.0.1:{server.server_port}"
                    for width in (390, 1440):
                        check_frame(browser, origin, make_page, width)
                        check_journey(browser, origin, width)
                        check_connector(browser, origin, make_page, width)
                        check_guidance(browser, origin, make_page, width)
                    check_preview(browser, origin, make_page)
                    check_sources(browser, origin, make_page)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
