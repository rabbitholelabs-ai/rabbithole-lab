"""/connect: the app picker and each app's steps, setup links, the code examples, and keys against a faked API:
created and shown once, tested, replaced, and revoked."""

import re

from playwright.sync_api import expect

from browser_guest import mock_guest
from browser_kit import API, assert_no_sideways, journey, open_live, reload_live

# The picker's buttons in the order the page draws them (app/connect/Setup.tsx APPS, then the developer choice).
APPS = [("claude", "Claude"), ("cursor", "Cursor"), ("copilot", "GitHub Copilot"), ("gemini", "Gemini CLI"),
        ("chatgpt", "ChatGPT"), ("other", "Any MCP app")]
OAUTH = "ChatGPT connects through OAuth sign-in"
# copy.app.ts AGENTS.choose and AGENTS.title.
CHOOSE = "Choose your app"
TITLE = "Connect your agent"


def setup_region(page, name):
    return page.get_by_role("region", name=name, exact=True)


# A choice is in view within the row: its box lies inside the row's box.
IN_ROW = """(el) => { const r = el.parentElement.getBoundingClientRect(), b = el.getBoundingClientRect();
  return b.left >= r.left - 1 && b.right <= r.right + 1; }"""


def check_phone_row(page, picker):
    """On a phone the picker never hides: the seven choices sit in one row that scrolls sideways (the page itself does
    not), each one at least 44px tall, and the last one is reachable and scrolled into view when chosen."""
    sizes = picker.evaluate("el => ({ scroll: el.scrollWidth, client: el.clientWidth })")
    assert sizes["scroll"] > sizes["client"], f"The picker row does not scroll sideways at a phone width: {sizes}"
    assert_no_sideways(page, "Connect")
    short = picker.get_by_role("button").evaluate_all(
        "els => els.filter(el => el.getBoundingClientRect().height < 44).map(el => el.textContent)")
    assert not short, f"Picker choices shorter than 44px: {short}"
    first = picker.get_by_role("button").first
    first.focus()
    first.press("Enter")
    expect(first).to_be_in_viewport()
    assert first.evaluate(IN_ROW), "The first choice is not in view within the row"
    last = picker.get_by_role("button", name="API & SDK", exact=True)
    last.focus()
    last.press("Enter")
    expect(last).to_have_attribute("aria-pressed", "true")
    expect(setup_region(page, "API & SDK").get_by_role("heading", name="API & SDK", exact=True)).to_be_visible()
    page.wait_for_function(IN_ROW, arg=last.element_handle())
    assert_no_sideways(page, "Connect, the last choice made")


def check_connect_picker(browser, origin, width):
    """Each app opens its own steps; reloading the page creates nothing; on a phone the picker is one row that scrolls
    sideways and keeps every choice in reach."""
    with journey(browser, origin, width) as (context, page):
        _, signups = mock_guest(context)
        open_live(page, origin + "/connect")
        expect(page.get_by_role("heading", level=1, name=TITLE)).to_be_visible()
        reload_live(page)
        expect(page.get_by_role("heading", level=1, name=TITLE)).to_be_in_viewport()
        picker = page.get_by_role("group", name=CHOOSE)
        expect(picker.get_by_role("button")).to_have_count(len(APPS) + 1)
        for name in [n for _, n in APPS] + ["API & SDK"]:
            choice = picker.get_by_role("button", name=name, exact=True)
            choice.focus()
            choice.press("Enter")
            expect(choice).to_have_attribute("aria-pressed", "true")
            region = setup_region(page, name)
            expect(region.get_by_role("heading", name=name, exact=True)).to_be_visible()
            if name == "ChatGPT":
                expect(region.get_by_text(OAUTH, exact=False)).to_be_visible()
                expect(page.get_by_label("Key name", exact=True)).to_be_hidden()
            else:
                expect(page.get_by_label("Key name", exact=True)).to_be_visible()
            if name == "Claude":
                expect(region.get_by_role("button", name="Copy the Claude connector URL")).to_be_visible()
                region.get_by_label("Use with").select_option("code")
                expect(region.get_by_role("button", name="Copy the Claude Code command")).to_be_visible()
            elif name == "GitHub Copilot":
                expect(region.get_by_role("button", name="Copy the Copilot configuration")).to_be_visible()
                expect(region).to_contain_text("~/.copilot/mcp-config.json")
            elif name == "Gemini CLI":
                expect(region.get_by_role("button", name="Copy the Gemini CLI command")).to_be_visible()
                expect(region).to_contain_text("gemini mcp add --scope user --transport http")
            elif name == "API & SDK":
                region.get_by_label("Interface", exact=True).select_option("sdk")
                expect(region.get_by_text("await client.runs.preview", exact=False)).to_be_visible()
            elif name in ("Cursor", "Any MCP app"):
                expect(region.get_by_role("button", name="Copy the MCP configuration")).to_be_visible()
            if name != "ChatGPT":
                expect(region).not_to_contain_text("placeholder.supabase.co")
        if width < 640:
            check_phone_row(page, picker)
            # A deep link to an app further along the row opens with that choice in view within the row.
            open_live(page, origin + "/connect#gemini")
            gemini = page.locator("#connect-gemini")
            expect(gemini).to_have_attribute("aria-pressed", "true")
            page.wait_for_function(IN_ROW, arg=gemini.element_handle())
            assert_no_sideways(page, "Connect, opened at #gemini")
        assert not signups, "Opening the picker made a guest account"
    print(f"PASS {width}px connect picker: seven choices, each its own steps, no key on reload, no account made")


def check_connect_links(browser, origin):
    """/connect#<app> opens that app with the keyboard on its heading; `Choose your app` always returns to the picker."""
    with journey(browser, origin, 1280) as (context, page):
        _, signups = mock_guest(context)
        # The first address is a cold load, the rest are same-document changes.
        for slug, name in APPS:
            page.goto(origin + "/connect#" + slug)
            heading = page.get_by_role("heading", name=name, exact=True)
            expect(heading).to_be_focused()
            expect(heading).to_be_in_viewport()
            expect(page.locator(f"#connect-{slug}")).to_have_attribute("aria-pressed", "true")
            if slug == "chatgpt":
                expect(page.get_by_text(OAUTH, exact=False)).to_be_visible()
                expect(page.get_by_label("Key name", exact=True)).to_be_hidden()
            else:
                expect(page.get_by_label("Key name", exact=True)).to_be_visible()
                expect(setup_region(page, name)).not_to_contain_text("placeholder.supabase.co")
        # Choosing an app and following the very same link again recovers the picker, though no hashchange fires.
        choose = page.get_by_role("link", name=re.compile(rf"^{CHOOSE}\b"))
        choose.click()
        expect(page.locator("#connect")).to_be_focused()
        page.get_by_role("button", name="ChatGPT", exact=True).click()
        choose.click()
        expect(page.locator("#connect")).to_be_focused()
        expect(page.locator("#connect-claude")).to_have_attribute("aria-pressed", "true")
        assert not signups, "Opening setup links made a guest account"
    print("PASS connect links: each /connect#<app> lands on its heading; the picker link always recovers")


def check_code_examples(browser, origin):
    """The four code examples: /connect#example-<tab> selects that tab; arrows, Home and End move between them."""
    with journey(browser, origin, 1280) as (_, page):
        panel = page.locator("#example-panel")
        for tab, command in (("SDK", "await rh.runs.preview"), ("MCP", "claude mcp add"), ("cURL", "curl --fail-with-body"), ("Prompt", "Use Rabbithole on this goal")):
            open_live(page, origin + "/connect#example-" + tab.lower())
            selected = page.get_by_role("tab", name=tab, exact=True)
            expect(selected).to_be_focused()
            expect(selected).to_be_in_viewport()
            expect(selected).to_have_attribute("aria-selected", "true")
            expect(page.get_by_role("tab", selected=True)).to_have_count(1)
            expect(panel).to_contain_text(command)
            expect(panel).not_to_contain_text("placeholder.supabase.co")
        page.get_by_role("tab", name="Prompt", exact=True).press("End")
        expect(page.locator("#example-curl")).to_be_focused()
        expect(panel).to_contain_text("curl --fail-with-body")
        page.keyboard.press("ArrowRight")
        expect(page.locator("#example-prompt")).to_be_focused()
        page.keyboard.press("ArrowLeft")
        expect(page.locator("#example-curl")).to_be_focused()
        page.keyboard.press("Home")
        expect(page.locator("#example-prompt")).to_be_focused()
        expect(page.get_by_role("region", name="How to connect").get_by_role("button", name="Copy the prompt")).to_be_visible()
    print("PASS code examples: each #example-<tab> selects its tab; Home, End and arrows move between the four")


def check_connect_keys(browser, origin, width):
    """A key is shown once; a rejected key is withdrawn and a replacement is set up only on request; an unreachable
    server keeps the key; a revoked key is withdrawn with the keyboard on `Set up a replacement`."""
    credentials = ["fixture-rejected-agent-key", "fixture-replacement-agent-key"]
    tools = ["preview_research", "start_research", "get_run", "get_result", "cancel_run"]
    created, discoveries, revoked, wrong = [], [], [], []
    with journey(browser, origin, width) as (context, page):
        guest_token, signups = mock_guest(context)

        def issue(route):
            request = route.request
            if request.method != "POST" or len(created) >= len(credentials):
                return route.fallback()
            if request.headers.get("authorization") != f"Bearer {guest_token}":
                wrong.append("A key was created without the guest credential")
            name = request.post_data_json["name"]
            key = credentials[len(created)]
            created.append(name)
            return route.fulfill(status=201, json={
                "id": f"00000000-0000-4000-8000-{len(created):012}", "name": name,
                "key": key, "prefix": key[:12], "created_at": "2026-12-11T00:00:00Z",
            })

        def revoke(route):
            request = route.request
            if request.method != "DELETE":
                return route.fallback()
            if request.headers.get("authorization") != f"Bearer {guest_token}":
                wrong.append("A key was revoked without the guest credential")
            key_id = request.url.rsplit("/", 1)[1]
            revoked.append(key_id)
            return route.fulfill(json={"id": key_id, "revoked": True})

        def discover(route):
            request = route.request
            if request.method != "POST" or request.post_data_json.get("method") != "tools/list":
                return route.fallback()
            auth = request.headers.get("authorization")
            discoveries.append(auth)
            if auth == f"Bearer {credentials[0]}":
                return route.fulfill(status=401, json={"error": {"code": "unauthorized"}})
            if auth != f"Bearer {credentials[1]}":
                return route.fallback()
            if discoveries.count(auth) == 1:
                return route.abort("connectionreset")
            return route.fulfill(json={
                "jsonrpc": "2.0", "id": request.post_data_json["id"],
                "result": {"tools": [{"name": "rabbithole_" + tool} for tool in tools]},
            })

        context.route(API + "/v1/keys", issue)
        context.route(API + "/v1/keys/*", revoke)
        context.route(API + "/mcp", discover)
        open_live(page, origin + "/connect#claude")
        create = page.get_by_role("button", name="Create key", exact=True)
        test = page.get_by_role("button", name="Test connection", exact=True)
        key_name = page.get_by_label("Key name", exact=True)
        key_name.fill("First agent")
        create.click()
        expect(page.get_by_text(credentials[0], exact=True)).to_be_visible()
        expect(page.get_by_text("It is shown once.", exact=False)).to_be_visible()
        test.click()
        expect(page.get_by_text("The server rejected this key.", exact=False)).to_be_visible()
        expect(page.get_by_text(credentials[0], exact=True)).to_have_count(0)
        expect(test).to_have_count(0)
        replacement = page.get_by_role("button", name="Set up a replacement")
        expect(replacement).to_be_focused()
        replacement.click()
        expect(key_name).to_be_focused()
        assert created == ["First agent"], "Replacement setup issued a key without submission"
        key_name.fill("Second agent")
        create.click()
        expect(page.get_by_text(credentials[1], exact=True)).to_be_visible()
        expect(replacement).to_have_count(0)
        test.click()
        expect(page.get_by_text("Could not reach the hosted MCP server.", exact=False)).to_be_visible()
        expect(page.get_by_text(credentials[1], exact=True)).to_be_visible()
        test.click()
        expect(page.get_by_text("Key accepted.", exact=False)).to_be_visible()
        assert discoveries == [f"Bearer {key}" for key in [credentials[0], credentials[1], credentials[1]]], discoveries

        # Revoking the key on show withdraws it, says why, and puts the keyboard on the way to a replacement.
        keys = page.get_by_role("list", name="Your API keys")
        row = keys.get_by_role("listitem").filter(has_text="Second agent")
        row.get_by_role("button", name="Revoke", exact=True).click()
        expect(row.get_by_text("Revoke it? Agents using it stop working.", exact=True)).to_be_visible()
        assert not revoked, "Revoke asked nothing before revoking"
        row.get_by_role("button", name="Revoke", exact=True).click()
        expect(page.get_by_text(credentials[1], exact=True)).to_have_count(0)
        expect(page.get_by_text("This key was revoked. Create a key and update the credential in your agent.", exact=True)).to_be_visible()
        expect(page.get_by_text("Key revoked. Agents using it lose access now.", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Set up a replacement")).to_be_focused()
        expect(keys.get_by_role("listitem").filter(has_text="Second agent")).to_have_count(0)
        assert revoked == ["00000000-0000-4000-8000-000000000002"], revoked
        assert created == ["First agent", "Second agent"] and signups == ["signup"], (created, signups)
        assert not wrong, wrong
    print(f"PASS {width}px keys: shown once, rejected key withdrawn, explicit replacement, revoked key withdrawn with focus")
