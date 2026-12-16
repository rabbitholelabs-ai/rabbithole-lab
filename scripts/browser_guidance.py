"""Exercise optional guidance and manual handoff against a delayed local fixture."""

from playwright.sync_api import expect

from browser_frame import open_live


def check_guidance(browser, origin, make_page, width):
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  service_workers="block", reduced_motion="reduce")
    failures, calls, held = [], [], []
    page = make_page(context, origin, failures)
    topic = "Nearby planets"
    prompt = "Which observations should we compare?"
    answer = "Transit depths"
    edited = "How does transit depth vary with the radius of a nearby planet?"
    narrow = {"action": "narrow", "area": topic, "turns": []}
    prepare = {"action": "prepare", "area": topic, "turns": [{"q": prompt, "a": answer}]}
    endpoint = "https://placeholder.supabase.co/functions/v1/dig"

    def guide(route):
        body = route.request.post_data_json
        if route.request.method != "POST" or body not in (narrow, prepare):
            return route.fallback()
        calls.append(body)
        if calls == [narrow]:
            return route.abort("connectionreset")
        if calls == [narrow, narrow]:
            return route.fulfill(json={"question": prompt, "options": ["Timing", "Brightness"]})
        if calls == [narrow, narrow, prepare]:
            return route.fulfill(status=503, json={"error": "Guide unavailable in fixture"})
        if calls == [narrow, narrow, prepare, prepare]:
            held.append(route)
            return
        return route.fallback()

    context.route(endpoint, guide)
    try:
        open_live(page, origin)
        field = page.get_by_label("What is your goal?")
        field.fill(topic)
        field.press("Enter")
        retry = page.get_by_role("button", name="Try again", exact=True)
        manual = page.get_by_role("button", name="Write the request myself", exact=True)
        notes = page.get_by_role("article", name=topic, exact=True)
        expect(page.get_by_text("The lab did not answer.", exact=False)).to_be_visible()
        expect(notes).to_be_visible()
        expect(page.locator(".compose .blank, .compose [aria-busy=true]")).to_have_count(0)
        expect(manual).to_have_count(1)
        expect(page.get_by_role("heading", name="Continue with your topic")).to_be_focused()
        page.keyboard.press("Tab")
        expect(retry).to_be_focused()
        retry.press("Enter")
        expect(page.get_by_role("heading", name=prompt)).to_be_visible()
        page.get_by_label("Your own answer").fill(answer)
        page.get_by_role("button", name="Skip the questions and draft the request").click()
        expect(page.get_by_text("Guide unavailable in fixture", exact=True)).to_be_visible()
        expect(notes.get_by_text(prompt, exact=True)).to_be_visible()
        expect(notes.get_by_text(answer, exact=True)).to_be_visible()
        expect(page.locator(".compose .blank, .compose [aria-busy=true]")).to_have_count(0)
        expect(manual).to_have_count(1)
        with page.expect_request(endpoint):
            retry.click()
        expect(page.get_by_role("heading", name="Drafting your request")).to_be_visible()
        expect(notes).to_have_count(0)
        expect(page.locator(".compose [aria-busy=true]")).to_be_visible()
        assert len(held) == 1
        with page.expect_event("requestfailed", predicate=lambda request: request == held[0].request) as aborted:
            manual.click()
        assert aborted.value.failure == "net::ERR_ABORTED"
        editor = page.get_by_role("textbox", name="Question", exact=True)
        expect(editor).to_have_value(f"{topic}: {answer}")
        expect(editor).to_be_focused()
        editor.fill(edited)

        # Release the superseded response after the visitor has edited the manual draft.
        held[0].fulfill(json={"request": {"question": "Late prepared question"}, "lab_name": "Late guide"})
        page.wait_for_load_state("networkidle")
        expect(editor).to_have_value(edited)
        expect(page.get_by_role("heading", name="Late guide")).to_have_count(0)
        assert calls == [narrow, narrow, prepare, prepare], "Retry must preserve the topic and typed answer"
    finally:
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))
    print(f"PASS {width}px: interrupted guidance, identical retry, preserved manual edit")
