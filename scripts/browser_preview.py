"""Exercise the editable request card against a simulated guest and preview API."""

from playwright.sync_api import expect

from browser_guest import mock_guest


def check_preview(browser, origin, make_page):
    question = "Which measurements help identify a nearby planet?"
    fixture_host = "https://placeholder.supabase.co"
    preview_path = "/functions/v1/research-api/v1/runs/preview"
    context = browser.new_context(service_workers="block", reduced_motion="reduce")
    failures = []
    attempts = []
    page = make_page(context, origin, failures)
    token, guest_requests = mock_guest(context)

    def preview(route):
        request = route.request
        if request.method != "POST":
            return route.fallback()
        if request.headers.get("authorization") != f"Bearer {token}":
            failures.append("Preview did not use the simulated guest credential")
            return route.abort()
        body = request.post_data_json
        attempts.append(body)
        if len(attempts) == 1:
            return route.fulfill(status=422, json={"error": {
                "code": "invalid_request", "message": "Fixture could not validate this draft.",
                "retryable": False,
            }})
        normalized = {
            **body, "context": body.get("context"),
            "budget": {**body["budget"], "max_duration_seconds": 600, "max_searches": 24},
        }
        return route.fulfill(json={"mode": "preview", "request": normalized})

    context.route(fixture_host + preview_path, preview)
    try:
        page.goto(origin)
        page.get_by_label("What are you curious about?").fill(question)
        page.get_by_role("button", name="I already have a precise question").first.click()
        editor = page.get_by_role("textbox", name="Question", exact=True)
        expect(editor).to_have_value(question)
        help_button = page.get_by_role("button", name="How the lab works")
        steps = page.locator("#request-how")
        expect(steps).to_be_visible()
        for width in (320, 360, 390):
            page.set_viewport_size({"width": width, "height": 640})
            expect(steps).to_be_hidden()
            expect(editor).to_be_in_viewport(ratio=1)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        help_button.press("Enter")
        expect(steps).to_be_visible()
        help_button.press("Enter")
        expect(steps).to_be_hidden()
        expect(editor).to_have_value(question)
        page.set_viewport_size({"width": 1280, "height": 720})
        expect(steps).to_be_visible()
        caps = page.get_by_role("group", name="Spending cap")
        expect(caps.get_by_role("radio")).to_have_count(3)
        expect(caps.get_by_role("radio", name="$0.50")).to_be_checked()
        expect(caps).to_contain_text("Web presets go up to $1.00.")
        expect(caps).to_contain_text("The alpha API accepts caps up to $2.00.")
        page.get_by_role("button", name="Use PubMed only for papers + DataCite for datasets").click()
        expect(page.get_by_role("checkbox", name="PubMed", exact=True)).to_be_checked()
        expect(page.get_by_role("checkbox", name="Find datasets for proposed tests")).to_be_checked()
        expect(page.get_by_role("checkbox", name="DataCite")).to_be_checked()
        card = page.get_by_role("region", name="Request preview")
        card.get_by_role("button", name="Preview request").click()
        expect(card.get_by_role("alert")).to_have_text("Fixture could not validate this draft.")
        expect(editor).to_have_value(question)
        card.get_by_role("button", name="Retry preview").click()
        expect(card.get_by_text(question, exact=True)).to_be_visible()
        expect(card.get_by_text("Rabbithole confirmed these settings.", exact=False)).to_be_visible()
        assert guest_requests == ["signup"], "Expected one simulated guest signup"
        assert len(attempts) == 2 and attempts[0] == attempts[1], "Retry changed the submitted draft"
        expect(card.get_by_text("PubMed · DataCite dataset search enabled", exact=True)).to_be_visible()
        assert attempts[1]["constraints"]["allowed_sources"] == ["pubmed"]
        assert attempts[1]["constraints"]["include_datasets"] is True
        assert "allowed_dataset_sources" not in attempts[1]["constraints"]
        assert attempts[1]["question"] == question

        page.set_viewport_size({"width": 320, "height": 640})
        page.get_by_role("checkbox", name="Europe PMC").check()
        page.get_by_role("checkbox", name="PubMed", exact=True).uncheck()
        page.get_by_role("checkbox", name="DataCite").uncheck()
        card.get_by_role("button", name="Preview request").click()
        expect(card.get_by_role("alert")).to_contain_text("Choose a dataset source")
        assert len(attempts) == 2
        page.get_by_role("checkbox", name="Dryad").check()
        page.get_by_role("checkbox", name="Zenodo").check()
        card.get_by_role("button", name="Preview request").click()
        expect(card.get_by_text("Europe PMC · Zenodo, Dryad dataset search enabled", exact=True)).to_be_visible()
        assert attempts[2]["constraints"]["allowed_sources"] == ["europepmc"]
        assert attempts[2]["constraints"]["allowed_dataset_sources"] == ["zenodo", "dryad"]
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button", name="Use PubMed only for papers + DataCite for datasets").click()
        expect(page.get_by_role("checkbox", name="DataCite")).to_be_checked()
        for label in ("Europe PMC", "Dryad", "Zenodo"):
            expect(page.get_by_role("checkbox", name=label)).not_to_be_checked()
    finally:
        context.close()
        if failures:
            raise AssertionError("\n".join(failures))
    print("PASS manual request: draft preserved after 422, paper and dataset choices, one simulated guest")
