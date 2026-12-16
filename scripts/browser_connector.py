"""Verify setup links, explicit key replacement and read-only MCP discovery offline."""

from playwright.sync_api import expect

from browser_frame import open_live
from browser_guest import mock_guest


def check_agent_links(page, origin):
    # The first fragment is a cold load, the rest are same-document changes.
    for slug, name in (("chatgpt", "ChatGPT"), ("cursor", "Cursor"), ("copilot", "GitHub Copilot"), ("gemini", "Gemini CLI"), ("other", "Any MCP app"), ("claude", "Claude")):
        page.goto(origin + "/#connect-" + slug)
        heading = page.get_by_role("heading", name=name, exact=True)
        expect(heading).to_be_focused()
        expect(heading).to_be_in_viewport()
        if slug == "chatgpt":
            expect(page.get_by_text("ChatGPT connects through OAuth sign-in", exact=False)).to_be_visible()
            expect(page.get_by_label("Key name", exact=True)).to_be_hidden()
        else:
            expect(page.get_by_label("Key name", exact=True)).to_be_visible()
            expect(page.locator(".ag-snip")).not_to_contain_text("placeholder.supabase.co")

    # Opening setup, changing the choice and following the very same link again
    # needs to recover the picker even though the second click fires no hashchange.
    choose = page.get_by_role("link", name="Choose your app", exact=True)
    choose.click()
    expect(page.locator("#connect")).to_be_focused()
    page.get_by_role("button", name="ChatGPT", exact=True).click()
    choose.click()
    expect(page.locator("#connect")).to_be_focused()
    expect(page.get_by_role("heading", name="Connect your agent")).to_be_in_viewport()
    expect(page.locator("#connect-claude")).to_have_attribute("aria-pressed", "true")

    for tab, command in (("SDK", "await rh.runs.preview"), ("MCP", "claude mcp add")):
        page.goto(origin + "/#example-" + tab.lower())
        selected = page.get_by_role("tab", name=tab, exact=True)
        expect(selected).to_be_focused()
        expect(selected).to_be_in_viewport()
        expect(selected).to_have_attribute("aria-selected", "true")
        expect(page.locator("#example-panel")).to_contain_text(command)
        expect(page.locator("#example-panel")).not_to_contain_text("placeholder.supabase.co")
    selected.press("End")
    expect(page.locator("#example-curl")).to_be_focused()
    expect(page.locator("#example-panel")).to_contain_text("curl --fail-with-body")


def check_connector(browser, origin, make_page, width):
    api = "https://placeholder.supabase.co/functions/v1/research-api"
    credentials = ["fixture-rejected-agent-key", "fixture-replacement-agent-key"]
    tools = ["preview_research", "start_research", "get_run", "get_result", "cancel_run"]
    created, discoveries, failures = [], [], []
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  service_workers="block", reduced_motion="reduce")
    page = make_page(context, origin, failures)
    guest_token, signups = mock_guest(context)

    def issue(route):
        request = route.request
        if (request.method != "POST" or len(created) >= len(credentials)
                or request.headers.get("authorization") != f"Bearer {guest_token}"):
            return route.fallback()
        name = request.post_data_json["name"]
        key = credentials[len(created)]
        created.append(name)
        return route.fulfill(status=201, json={
            "id": f"00000000-0000-4000-8000-{len(created):012}", "name": name,
            "key": key, "prefix": key[:12], "created_at": "2026-12-11T00:00:00Z",
        })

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

    context.route(api + "/v1/keys", issue)
    context.route(api + "/mcp", discover)
    try:
        check_agent_links(page, origin)
        assert not signups and not created and not discoveries, "Opening setup must not use a credential"
        open_live(page, origin + "/#agents")
        page.get_by_role("button", name="Claude", exact=True).click()
        create = page.get_by_role("button", name="Create key", exact=True)
        test = page.get_by_role("button", name="Test connection", exact=True)
        key_name = page.get_by_label("Key name", exact=True)
        key_name.fill("First agent")
        create.click()
        expect(page.get_by_text(credentials[0], exact=True)).to_be_visible()
        test.click()
        expect(page.get_by_text("The server rejected this key.", exact=False)).to_be_visible()
        expect(page.get_by_text(credentials[0], exact=True)).to_have_count(0)
        expect(test).to_have_count(0)
        page.get_by_role("button", name="Set up a replacement").click()
        expect(key_name).to_be_focused()
        assert created == ["First agent"], "Replacement setup issued a key without submission"
        key_name.fill("Second agent")
        create.click()
        expect(page.get_by_text(credentials[1], exact=True)).to_be_visible()
        test.click()
        expect(page.get_by_text("Could not reach the hosted MCP server.", exact=False)).to_be_visible()
        expect(page.get_by_text(credentials[1], exact=True)).to_be_visible()
        test.click()
        expect(page.get_by_text("Key accepted.", exact=False)).to_be_visible()
        assert discoveries == [f"Bearer {key}" for key in [credentials[0], credentials[1], credentials[1]]]
        assert created == ["First agent", "Second agent"] and signups == ["signup"]
    finally:
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))
    print(f"PASS {width}px: rejected key cleared, explicit replacement, authenticated discovery")
