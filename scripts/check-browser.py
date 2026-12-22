"""Exercise a production build of apps/web, made with the CI placeholder Supabase URL, in Chromium.

The build is served the way the host serves it (vercel.json): its files as they are, each app path rewritten to
index.html, and anything else answered with 404.html and status 404. Every journey runs against local fakes only;
nothing leaves the machine (browser_kit.py). Each journey runs on its own; the run ends with a line per journey and
fails if any failed.

    RH_DIST=<dir>   the build to serve (default apps/web/dist)
    RH_ONLY=<text>  run only the journeys whose name contains this text (or: --only <text>)
    CHROMIUM_PATH   a Chromium to launch instead of Playwright's own
"""

import json
import os
import re
import sys
import threading
import time
import traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

from playwright.sync_api import sync_playwright

import browser_kit
from browser_connector import check_code_examples, check_connect_keys, check_connect_links, check_connect_picker
from browser_frame import check_handover, check_static_frame, check_static_goal_form, check_typing_while_code_arrives
from browser_guidance import check_guidance
from browser_home import (check_accessible_names, check_bar, check_blank_box, check_clients, check_empty_goal, check_goal_glow,
                          check_goal_glow_still, check_goal_to_request, check_hero_ground, check_lab_access, check_lab_section,
                          check_placeholder_screens, check_reduced_motion, check_to_agents)
from browser_preview import check_request_check
from browser_reports import (check_earworm_back_link, check_earworm_sample, check_encrypted_math, check_investigation,
                             check_moved_addresses, check_reports_index, check_unknown_report)
from browser_routes import (check_landmarks, check_legacy_addresses, check_no_sideways_scroll, check_screen_code_missing,
                            check_trailing_slash, check_unknown_path)
from browser_run import check_digs, check_lab, check_running_run, check_start_to_run, check_unknown_run

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.environ.get("RH_DIST") or ROOT / "apps/web/dist").resolve()

# Journeys known to fail because of a site defect, with the reason. Each still runs; its failure is reported, not hidden.
EXPECTED_FAILURES: dict[str, str] = {}

# `--only <text>`: run only the journeys whose name contains <text> (as RH_ONLY does).
ONLY = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv[:-1] else None


def app_paths():
    """The app's paths, from vercel.json's rewrites to /index.html, checked against APP_PATHS in apps/web/src/route.ts
    (tests/web/route.test.ts checks the same pair from the other side)."""
    rewrites = json.loads((ROOT / "vercel.json").read_text())["rewrites"]
    sources = [r["source"] for r in rewrites if r["destination"] == "/index.html"]
    declared = re.search(r"APP_PATHS: readonly string\[\] = \[(.*?)\];", (ROOT / "apps/web/src/route.ts").read_text(), re.S)
    named = re.findall(r'"([^"]+)"', declared.group(1)) if declared else []
    if sorted(sources) != sorted(named):
        raise SystemExit(f"vercel.json rewrites {sorted(sources)} but route.ts APP_PATHS is {sorted(named)}")
    return [re.compile(re.sub(r":[A-Za-z]+", "[^/]+", re.escape(s).replace("\\:", ":"))) for s in sources]


def redirects():
    """vercel.json's permanent redirects, as (pattern, destination template) pairs: `/reports/:slug` matches one segment
    and hands it to `/library/:slug`."""
    out = []
    for rule in json.loads((ROOT / "vercel.json").read_text()).get("redirects", []):
        if not rule.get("permanent"):
            raise SystemExit(f"vercel.json redirect {rule['source']} is not permanent")
        names = re.findall(r":([A-Za-z]+)", rule["source"])
        pattern = re.compile(re.sub(r":[A-Za-z]+", "([^/]+)", re.escape(rule["source"]).replace("\\:", ":")))
        out.append((pattern, names, rule["destination"]))
    return out


REDIRECTS = redirects()


def redirected(path):
    """Where vercel.json sends a path for good, or None."""
    for pattern, names, destination in REDIRECTS:
        match = pattern.fullmatch(path)
        if match:
            for name, value in zip(names, match.groups()):
                destination = destination.replace(f":{name}", value)
            return destination
    return None


class Host(SimpleHTTPRequestHandler):
    """The host's rules: one trailing slash is dropped with a 308 (vercel.json `trailingSlash: false`), a moved path is
    sent on to its new one with a 308 (vercel.json `redirects`, all permanent), a file is served as it is, an app path
    gets index.html, anything else 404.html with 404."""

    def log_message(self, format, *args):
        pass

    def send_head(self):
        parts = urlsplit(self.path)
        path = unquote(parts.path)
        if len(path) > 1 and path.endswith("/"):
            self.send_response(308)
            self.send_header("Location", parts.path.rstrip("/") + (f"?{parts.query}" if parts.query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        to = redirected(path)
        if to:
            self.send_response(308)
            self.send_header("Location", to + (f"?{parts.query}" if parts.query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        target = (DIST / path.lstrip("/")).resolve()
        is_file = path != "/" and target.is_file() and DIST in target.parents
        if path == "/" or (not is_file and browser_kit.app_path(path)):
            self.path = "/index.html"
            return super().send_head()
        if is_file:
            return super().send_head()
        body = (DIST / "404.html").read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        return _Body(body)


class _Body:
    def __init__(self, data):
        self.data = data

    def read(self, *_):
        data, self.data = self.data, b""
        return data

    def close(self):
        pass


def journeys():
    """Every journey, by name. Width-dependent journeys run at a phone width and a desktop width."""
    out = []
    for width in (390, 1440):
        out += [
            (f"static frame {width}", lambda b, o, w=width: check_static_frame(b, o, w)),
            (f"static goal form {width}", lambda b, o, w=width: check_static_goal_form(b, o, w)),
            (f"hand-over {width}", lambda b, o, w=width: check_handover(b, o, w)),
            (f"typing while code arrives {width}", lambda b, o, w=width: check_typing_while_code_arrives(b, o, w)),
            (f"goal to request card {width}", lambda b, o, w=width: check_goal_to_request(b, o, w)),
            (f"empty goal {width}", lambda b, o, w=width: check_empty_goal(b, o, w)),
            (f"blank box {width}", lambda b, o, w=width: check_blank_box(b, o, w)),
            (f"to agents {width}", lambda b, o, w=width: check_to_agents(b, o, w)),
            (f"to agents, reduced motion {width}", lambda b, o, w=width: check_to_agents(b, o, w, "reduce")),
            (f"clients {width}", lambda b, o, w=width: check_clients(b, o, w)),
            (f"lab section {width}", lambda b, o, w=width: check_lab_section(b, o, w)),
            (f"hero ground {width}", lambda b, o, w=width: check_hero_ground(b, o, w)),
            (f"goal glow {width}", lambda b, o, w=width: check_goal_glow(b, o, w)),
            (f"reduced motion {width}", lambda b, o, w=width: check_reduced_motion(b, o, w)),
            (f"guidance {width}", lambda b, o, w=width: check_guidance(b, o, w)),
            (f"connect picker {width}", lambda b, o, w=width: check_connect_picker(b, o, w)),
            (f"connect keys {width}", lambda b, o, w=width: check_connect_keys(b, o, w)),
            (f"lab access {width}", lambda b, o, w=width: check_lab_access(b, o, w)),
            (f"start to run page {width}", lambda b, o, w=width: check_start_to_run(b, o, w)),
        ]
    out += [
        ("accessible names", check_accessible_names),
        ("bar", check_bar),
        ("placeholder screens", check_placeholder_screens),
        ("goal glow, reduced motion", check_goal_glow_still),
        ("connect links", check_connect_links),
        ("code examples", check_code_examples),
        ("request check", check_request_check),
        ("running run", check_running_run),
        ("unknown run", check_unknown_run),
        ("digs", check_digs),
        ("lab", check_lab),
        ("library index", check_reports_index),
        ("encrypted-math post", check_encrypted_math),
        ("moved addresses", check_moved_addresses),
        ("earworm sample", check_earworm_sample),
        ("earworm back link", check_earworm_back_link),
        ("unknown report", check_unknown_report),
        ("investigation", check_investigation),
        ("legacy addresses", check_legacy_addresses),
        ("unknown path", check_unknown_path),
        ("trailing slash", check_trailing_slash),
        ("screen code missing", check_screen_code_missing),
        ("landmarks", check_landmarks),
        ("no sideways scroll", check_no_sideways_scroll),
    ]
    only = ONLY or os.environ.get("RH_ONLY")
    return [(name, run) for name, run in out if not only or only in name]


def main():
    if not (DIST / "index.html").is_file() or not (DIST / "404.html").is_file():
        raise SystemExit(f"Build the frontend with the CI placeholder settings first ({DIST} has no index.html and 404.html).")
    browser_kit.APP_PATHS[:] = app_paths()
    browser_kit.MOVED_PATHS[:] = [pattern for pattern, _, _ in REDIRECTS]
    results = []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Host, directory=str(DIST))) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                try:
                    origin = f"http://127.0.0.1:{server.server_port}"
                    for name, run in journeys():
                        began = time.monotonic()
                        try:
                            run(browser, origin)
                            results.append((name, "pass", "", time.monotonic() - began))
                        except Exception as error:  # one journey's failure must not hide the others
                            traceback.print_exc()
                            results.append((name, "fail", str(error).strip().splitlines()[0] if str(error).strip() else type(error).__name__,
                                            time.monotonic() - began))
                            print(f"FAIL {name}", flush=True)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()

    print("\nJourneys:")
    failed = []
    for name, outcome, why, took in results:
        took = f"{took:5.1f}s"
        if outcome == "fail" and name in EXPECTED_FAILURES:
            print(f"  xfail {took}  {name}: {EXPECTED_FAILURES[name]}")
        elif outcome == "fail":
            failed.append(name)
            print(f"  FAIL  {took}  {name}: {why}")
        else:
            print(f"  pass  {took}  {name}" + ("  (expected to fail: fixed? remove it from EXPECTED_FAILURES)" if name in EXPECTED_FAILURES else ""))
    passed = sum(1 for _, outcome, _, _ in results if outcome == "pass")
    total = sum(took for *_, took in results)
    print(f"\n{passed} of {len(results)} journeys passed in {total:.0f}s.")
    if failed or any(outcome == "pass" and name in EXPECTED_FAILURES for name, outcome, _, _ in results):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
