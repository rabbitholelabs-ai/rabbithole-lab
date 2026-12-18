"""The run page fed by faked research-API routes, the run page for a run it cannot read, Your digs and an earlier lab.

The run data is the repository's own fixture (packages/fixtures), read once through Node so the faked API answers
with exactly the shapes the contract defines. The CI build has no fixtures flag: the page reaches it only through the
faked HTTP routes, as it would reach the real API.
"""

import copy
import re
import json
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect

from browser_guest import mock_guest, seed_guest
from browser_home import open_request
from browser_kit import API, REST, assert_landmarks, download_text, journey, open_live

ROOT = Path(__file__).resolve().parents[1]
QUESTION = "Which measurements help identify a nearby planet?"
# The run page's words for a run this browser cannot read (routes/Run.tsx; run-page.md "Not-found" lines). It never
# says whether the run exists.
PRIVATE = "This dig is private to the account that started it."
PRIVATE_LINE = "If you started it, open it in the browser you used, or through the API key of that account. Digs are never public."
_FIXTURES = {}


def fixtures():
    """The completed and running fixture runs, as the contract shapes them."""
    if not _FIXTURES:
        script = ("const m = await import(process.argv[1]); const out = {};"
                  "for (const id of ['fixture', 'fixture-running']) out[id] = m.fixture(id);"
                  "process.stdout.write(JSON.stringify(out));")
        module = (ROOT / "packages/fixtures/src/fixtures.ts").as_uri()
        out = subprocess.run(["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", script, module],
                             check=True, capture_output=True, text=True, cwd=ROOT).stdout
        _FIXTURES.update(json.loads(out))
    return _FIXTURES


def as_run(fixture_id, run_id, question=QUESTION):
    """A fixture renamed to `run_id`, asking `question`."""
    f = copy.deepcopy(fixtures()[fixture_id])
    f["run"]["run_id"] = run_id
    f["run"]["question"] = question
    f["run"]["links"] = {k: v.replace(f"/{fixture_id}", f"/{run_id}").replace(f"={fixture_id}", f"={run_id}") for k, v in f["run"]["links"].items()}
    if f["report"]:
        f["report"]["run_id"] = run_id
        f["report"]["question"]["original"] = question
    return f


def fake_run(context, data, token, seen):
    """Answer GET /v1/runs/<id>, its events and its result, and POST …/cancel, for one run; record each call."""
    run_id = data["run"]["run_id"]
    base = f"{API}/v1/runs/{run_id}"

    def answer(route):
        request = route.request
        url = urlsplit(request.url)
        tail = url.path[len(urlsplit(base).path):]
        if request.headers.get("authorization") != f"Bearer {token}":
            seen.append(f"{request.method} {tail or '/'} without the guest credential")
            return route.fulfill(status=401, json={"error": {"code": "unauthorized", "message": "No credential."}})
        seen.append(f"{request.method} {tail or '/'}")
        if request.method == "GET" and tail == "":
            return route.fulfill(json=data["run"])
        if request.method == "GET" and tail == "/events":
            after = int(parse_qs(url.query).get("after", ["0"])[0])
            events = [e for e in data["events"] if e["id"] > after]
            cursor = max([after] + [e["id"] for e in data["events"]])
            return route.fulfill(json={"events": events, "next_cursor": cursor, "done": data["run"]["status"] in ("completed", "failed", "cancelled", "stopped")})
        if request.method == "GET" and tail == "/result":
            if not data["report"]:
                return route.fulfill(status=409, json={"error": {"code": "not_ready", "message": "Not ready.", "retryable": True, "details": {"poll_after_seconds": 3}}})
            return route.fulfill(json={"report": data["report"], "current_usage": data["run"]["usage"]})
        if request.method == "POST" and tail == "/cancel":
            data["run"] = {**data["run"], "status": "cancelling", "poll_after_seconds": 1}
            return route.fulfill(json=data["run"])
        return route.fallback()

    context.route(lambda url: url == base or url.startswith(base + "/") or url.startswith(base + "?"), answer)


def check_start_to_run(browser, origin, width):
    """`Start the dig` on the request card starts one run as the guest and opens /run/<id>, which reads the faked API:
    the question, the execution status, the stop reason and the research outcome as separate lines, and the report."""
    run_id = "11111111-2222-4333-8444-555555555555"
    data = as_run("fixture", run_id)
    seen, started = [], []
    with journey(browser, origin, width) as (context, page):
        token, signups = mock_guest(context)

        def create(route):
            request = route.request
            if request.method != "POST":
                return route.fallback()
            started.append({"body": request.post_data_json, "key": request.headers.get("idempotency-key"),
                            "auth": request.headers.get("authorization"), "client": request.headers.get("x-rabbithole-client")})
            return route.fulfill(status=202, json={
                "schema_version": "run.v1", "run_id": run_id, "status": "queued", "phase": "planning",
                "visibility": "private", "created": True, "poll_after_seconds": 1, "links": data["run"]["links"],
            })

        context.route(API + "/v1/runs", create)
        fake_run(context, data, token, seen)
        open_request(page, origin, QUESTION)
        page.get_by_role("button", name="Start the dig", exact=True).click()
        expect(page).to_have_url(f"{origin}/run/{run_id}")
        expect(page.get_by_role("heading", level=1, name=QUESTION)).to_be_visible()
        assert len(started) == 1 and started[0]["auth"] == f"Bearer {token}" and started[0]["client"] == "web" and started[0]["key"], started
        assert started[0]["body"]["question"] == QUESTION and started[0]["body"]["budget"] == {"max_cost_usd": "0.50", "max_cycles": 2}
        assert signups == ["signup"]
        status = page.get_by_role("status").filter(has_text="Completed")
        expect(status).to_have_text("Completed A candidate passed every review check, so the lab stopped.")
        expect(page.get_by_text("A candidate passed the configured AI review checks", exact=True)).to_be_visible()
        expect(page.get_by_text("Private dig", exact=False).first).to_be_visible()
        expect(page.get_by_role("list", name="Research phases")).to_be_visible()
        expect(page).to_have_title(QUESTION + " | Rabbithole")
        assert_landmarks(page, "The run page")
        name, text = download_text(page, page.get_by_role("button", name="Download Markdown", exact=True))
        assert name == f"rabbithole-{run_id}.md", name
        assert QUESTION in text and "Inner Voice Fit" in text, "The run's Markdown is missing its question or its candidate"
        name, text = download_text(page, page.get_by_role("button", name="Download JSON", exact=True))
        assert name == f"rabbithole-{run_id}.json" and json.loads(text)["run_id"] == run_id, name
        expect(page.get_by_role("button", name="Cancel dig")).to_have_count(0)
        assert "GET /" in seen and "GET /result" in seen and all("without" not in s for s in seen), seen
        page.go_back()
        expect(page).to_have_url(origin + "/start/request")
        expect(page.get_by_role("textbox", name="Question", exact=True)).to_have_value(QUESTION)
    print(f"PASS {width}px start to run page: one run started as the guest, /run/<id> read from the faked API, four facts apart")


def check_running_run(browser, origin):
    """A running dig opened by its address: no assessment yet, its progress so far, and cancelling asks first."""
    run_id = "running-run-1"
    data = as_run("fixture-running", run_id)
    seen = []
    with journey(browser, origin, 1280) as (context, page):
        token = seed_guest(context)
        # Started 30 seconds ago, and polled only every 30 seconds: whatever moves the clock now is the page's own tick.
        data["run"]["started_at"] = (datetime.now(timezone.utc) - timedelta(seconds=30)).isoformat()
        data["run"]["poll_after_seconds"] = 30
        fake_run(context, data, token, seen)
        open_live(page, f"{origin}/run/{run_id}")
        expect(page.get_by_role("heading", level=1, name=QUESTION)).to_be_visible()
        expect(page.get_by_text("No assessment yet", exact=True)).to_be_visible()
        clock = page.locator("dl.rows > div", has=page.get_by_text("Running for", exact=True)).locator("dd")
        expect(clock).to_have_text(re.compile(r"^\d+s$"))
        before = clock.inner_text()
        expect(clock).not_to_have_text(before, timeout=2500)
        expect(page.get_by_text("Candidates proposed", exact=True)).to_be_visible()
        expect(page.get_by_text("It runs in the background. You can close this tab; the dig stays under Your digs.", exact=True)).to_be_visible()
        page.get_by_role("button", name="Cancel dig").click()
        confirm = page.get_by_role("group", name="Confirm cancellation")
        yes = confirm.get_by_role("button", name="Yes, cancel the dig")
        expect(yes).to_be_focused()
        assert "POST /cancel" not in seen, "Cancelling asked nothing first"
        yes.click()
        expect(page.get_by_text("Cancelling. No new paid work will start.", exact=True)).to_be_visible()
        assert seen.count("POST /cancel") == 1, seen
        assert all("without" not in s for s in seen), seen
    print("PASS running run: no assessment yet, progress so far, cancel asks first and sends one request")


def check_unknown_run(browser, origin):
    """A run this browser cannot read shows the same private words whether or not it exists, and never a blank page."""
    with journey(browser, origin, 1280) as (context, page):
        # No guest session: the page asks nothing of the API at all.
        open_live(page, origin + "/run/does-not-exist")
        expect(page.get_by_role("heading", level=1, name=PRIVATE)).to_be_visible()
        expect(page.get_by_text(PRIVATE_LINE, exact=True)).to_be_visible()
        assert_landmarks(page, "An unknown run")
        back = page.get_by_role("link", name="Back to the homepage", exact=True)
        expect(back).to_have_attribute("href", "/")
        back.click()
        expect(page).to_have_url(origin + "/")
    with journey(browser, origin, 1280) as (context, page):
        # A guest session, and an API that says not found: the same words.
        token = seed_guest(context)
        asked = []

        def missing(route):
            asked.append(route.request.headers.get("authorization"))
            route.fulfill(status=404, json={"error": {"code": "not_found", "message": "Run not found."}})

        context.route(API + "/v1/runs/someone-elses-run", missing)
        open_live(page, origin + "/run/someone-elses-run")
        expect(page.get_by_role("heading", level=1, name=PRIVATE)).to_be_visible()
        expect(page.get_by_text("does not exist", exact=False)).to_have_count(0)
        expect(page).to_have_title("Dig not found | Rabbithole")
        assert asked == [f"Bearer {token}"], asked
    print("PASS unknown run: the private words with and without a session; whether the run exists is never said")


RUN_LIST = [
    {"run_id": "run-a", "question": "Why do cats purr?", "status": "completed", "research_outcome": "candidate_passed_checks",
     "client": "mcp", "created_at": "2026-12-12T10:00:00Z", "finished_at": "2026-12-12T10:05:00Z"},
    {"run_id": "run-b", "question": "Do ants follow scent trails in the rain?", "status": "running", "research_outcome": None,
     "client": "web", "created_at": "2026-12-12T09:00:00Z", "finished_at": None},
]
LAB_ID = "7a1d3b2c-0000-4000-8000-000000000042"
LAB_RUN = {
    "id": LAB_ID, "question": "Can bees recognise faces?", "status": "survived", "round": 1, "version": 2, "tokens": 48211,
    "max_cycles": 3, "error": None, "featured": False, "created_at": "2026-12-01T10:00:00Z", "started_at": "2026-12-01T10:00:00Z",
    "finished_at": "2026-12-01T10:09:00Z",
    "lab": {"name": "Bee faces lab", "mission": "Find out whether bees tell faces apart.",
            "checks": [{"name": "Not already published", "question": "Has someone already shown this?"}],
            "team": [], "lessons": []},
    "finding": {"name": "Configural cue", "claim": "We hypothesise that bees learn faces as configurations.", "why": "Configural learning explains transfer.",
                "test": "Scramble the features and measure choice.", "verdict": "survives", "reason": "Held up.", "checked": 12,
                "checks": [{"name": "Not already published", "pass": True, "note": "No match found."}],
                "evidence": [], "closest": None, "tried": 3},
}
LAB_NODES = [
    {"id": "n1", "run_id": LAB_ID, "parent_id": None, "depth": 0, "round": 0, "title": "Explorer one", "brief": None, "role": "explorer",
     "status": "done", "output": {"gap": "Nobody scrambled the features."}, "created_at": "2026-12-01T10:01:00Z", "finished_at": "2026-12-01T10:02:00Z"},
    {"id": "n2", "run_id": LAB_ID, "parent_id": None, "depth": 1, "round": 0, "title": "OpenAlex", "brief": None, "role": "tool",
     "status": "done", "output": {"papers": [{"title": "Bees and faces", "year": 2005, "url": "https://example.org/bees"}]},
     "created_at": "2026-12-01T10:01:30Z", "finished_at": "2026-12-01T10:01:40Z"},
]


def fake_labs(context, rows_by_id, mine=None):
    """Answer the read-only Supabase tables an earlier lab is read from: runs (one, by id), nodes, and my_labs."""
    asked = []

    def rest(route):
        request = route.request
        url = urlsplit(request.url)
        table = url.path.rsplit("/", 1)[1]
        query = parse_qs(url.query)
        asked.append(table)
        if request.method != "GET":
            return route.fallback()
        if table == "runs":
            lab_id = query.get("id", ["eq."])[0][3:]
            row = rows_by_id.get(lab_id)
            if "vnd.pgrst.object" in (request.headers.get("accept") or ""):
                return route.fulfill(json=row) if row else route.fulfill(status=406, json={"code": "PGRST116", "message": "No rows"})
            return route.fulfill(json=[row] if row else [])
        if table == "nodes":
            run_id = query.get("run_id", ["eq."])[0][3:]
            return route.fulfill(json=LAB_NODES if run_id in rows_by_id else [])
        if table == "my_labs" and mine is not None:
            return route.fulfill(json=mine)
        return route.fallback()

    context.route(lambda url: url.startswith(REST + "/"), rest)
    return asked


def check_digs(browser, origin):
    """Your digs lists the API's runs as links to /run/<id> and the earlier labs as links to /lab/<id>."""
    with journey(browser, origin, 1280) as (context, page):
        token = seed_guest(context)
        listed = []

        def runs(route):
            if route.request.method != "GET":
                return route.fallback()
            listed.append(route.request.headers.get("authorization"))
            route.fulfill(json={"runs": RUN_LIST, "next_cursor": None})

        context.route(API + "/v1/runs", runs)
        fake_labs(context, {LAB_ID: LAB_RUN}, mine=[{"runs": {"id": LAB_ID, "question": LAB_RUN["question"], "status": "survived", "version": 2}}])
        open_live(page, origin + "/digs")
        expect(page.get_by_role("heading", level=1, name="Your digs")).to_be_visible()
        first = page.get_by_role("link", name="Why do cats purr?", exact=True)
        expect(first).to_have_attribute("href", "/run/run-a")
        expect(page.get_by_text("A candidate passed the configured AI review checks · MCP", exact=True)).to_be_visible()
        expect(page.get_by_text("Running · Web", exact=True)).to_be_visible()
        expect(page.get_by_role("link", name="Do ants follow scent trails in the rain?")).to_have_attribute("href", "/run/run-b")
        expect(page.get_by_role("heading", level=2, name="Your earlier digs")).to_be_visible()
        expect(page.get_by_role("link", name=LAB_RUN["question"])).to_have_attribute("href", f"/lab/{LAB_ID}")
        expect(page.get_by_text("Idea passed lab review", exact=True)).to_be_visible()
        assert_landmarks(page, "Your digs")
        assert listed == [f"Bearer {token}"], listed
        # Opening a dig is a link within the site: the run page, with the keyboard on its heading.
        context.route(API + "/v1/runs/run-a", lambda route: route.fulfill(status=404, json={"error": {"code": "not_found", "message": "Run not found."}}))
        first.click()
        expect(page).to_have_url(origin + "/run/run-a")
        expect(page.get_by_role("heading", level=1, name=PRIVATE)).to_be_visible()
    with journey(browser, origin, 1280) as (context, page):
        # With no guest session there is nothing to list, and nothing is asked of the API.
        open_live(page, origin + "/digs")
        expect(page.get_by_text("No digs yet. Your first one will show up here.", exact=True)).to_be_visible()
        expect(page.get_by_role("link", name="Start a dig").last).to_have_attribute("href", "/#goal")
    print("PASS digs: API runs link to /run/<id>, earlier labs to /lab/<id>; with no session, one sentence and nothing asked")


def check_lab(browser, origin):
    """/lab/<id> shows an earlier lab as a plain read-only record; an unknown id shows the app's not-found screen."""
    with journey(browser, origin, 1280) as (context, page):
        asked = fake_labs(context, {LAB_ID: LAB_RUN})
        open_live(page, f"{origin}/lab/{LAB_ID}")
        expect(page.get_by_role("heading", level=1, name=LAB_RUN["question"])).to_be_visible()
        expect(page.get_by_text("Idea passed lab review", exact=True)).to_be_visible()
        expect(page.get_by_text("Bee faces lab, version 1", exact=False)).to_be_visible()
        expect(page.get_by_text("3 ideas tried. This one passed all 1 AI review checks.", exact=True)).to_be_visible()
        expect(page.get_by_role("heading", level=2, name="Bees learn faces as configurations.")).to_be_visible()
        expect(page.get_by_text("No match in our search", exact=True).first).to_be_visible()
        expect(page.get_by_text("Nobody scrambled the features.", exact=True)).to_be_visible()
        expect(page).to_have_title("Bee faces lab | Rabbithole")
        assert_landmarks(page, "An earlier lab")
        assert sorted(set(asked)) == ["nodes", "runs"], asked
        page.goto(origin + "/lab/no-such-lab")
        page.wait_for_function("() => document.querySelector('main h1')")
        # NotFound names what is missing ("This lab does not exist."); the static page says "This page does not exist."
        expect(page.get_by_role("heading", level=1, name=re.compile(r"^This (lab|page) does not exist\.$"))).to_be_visible()
        expect(page.locator("meta[name=robots][content=noindex]")).to_have_count(1)
    with journey(browser, origin, 1280) as (context, page):
        # The tables do not answer: the lab says so, offers another try and a plain link to the homepage.
        context.route(lambda url: url.startswith(REST + "/"), lambda route: route.fulfill(status=500, json={"message": "Unavailable"}))  # 503 is retried by the client for 7s
        open_live(page, f"{origin}/lab/{LAB_ID}")
        expect(page.get_by_role("button", name="Try again")).to_be_visible()
        back = page.get_by_role("link", name="Back to the homepage", exact=True)
        expect(back).to_have_attribute("href", "/")
        back.click()
        expect(page).to_have_url(origin + "/")
    print("PASS lab: an earlier lab as rows from the faked tables; an unknown lab shows the app's not-found, noindex")
