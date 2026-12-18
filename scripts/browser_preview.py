"""The request card's free check against a faked guest and preview API, and its help on narrow screens."""

from urllib.parse import quote

from playwright.sync_api import expect

from browser_guest import mock_guest
from browser_kit import API, assert_no_sideways, journey, open_live


def check_request_check(browser, origin):
    question = "Which measurements help identify a nearby planet?"
    attempts, wrong = [], []
    with journey(browser, origin, 1280, 720) as (context, page):
        token, signups = mock_guest(context)

        def preview(route):
            request = route.request
            if request.method != "POST":
                return route.fallback()
            if request.headers.get("authorization") != f"Bearer {token}" or request.headers.get("x-rabbithole-client") != "web":
                wrong.append(f"Preview sent {request.headers.get('authorization')} as client {request.headers.get('x-rabbithole-client')}")
            body = request.post_data_json
            attempts.append(body)
            if len(attempts) == 1:
                return route.fulfill(status=422, json={"error": {
                    "code": "invalid_request", "message": "Fixture could not validate this draft.", "retryable": False,
                }})
            normalized = {
                **body, "context": body.get("context"),
                "budget": {**body["budget"], "max_duration_seconds": 600, "max_searches": 24},
            }
            return route.fulfill(json={"mode": "preview", "request": normalized})

        context.route(API + "/v1/runs/preview", preview)
        open_live(page, origin + "/start/request?question=" + quote(question, safe=""))
        editor = page.get_by_role("textbox", name="Question", exact=True)
        expect(editor).to_have_value(question)
        help_button = page.get_by_role("button", name="How the lab works")
        steps = page.locator("#request-how")
        expect(steps).to_be_visible()
        for width in (320, 360, 390):
            page.set_viewport_size({"width": width, "height": 640})
            expect(steps).to_be_hidden()
            expect(editor).to_be_in_viewport()
            assert_no_sideways(page, "The request card")
        help_button.press("Enter")
        expect(steps).to_be_visible()
        expect(help_button).to_have_attribute("aria-expanded", "true")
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
        expect(page.get_by_role("checkbox", name="arXiv", exact=True)).not_to_be_checked()
        expect(page.get_by_role("checkbox", name="Find datasets for proposed tests on DataCite")).to_be_checked()
        card = page.get_by_role("region", name="Request check")
        card.get_by_role("button", name="Check request").click()
        expect(card.get_by_role("alert")).to_have_text("Fixture could not validate this draft.")
        expect(editor).to_have_value(question)
        card.get_by_role("button", name="Check again").click()
        expect(card.get_by_text(question, exact=True)).to_be_visible()
        expect(card.get_by_text("Rabbithole confirmed these settings.", exact=False)).to_be_visible()
        expect(card.get_by_text("PubMed · DataCite dataset search enabled", exact=True)).to_be_visible()
        expect(card.get_by_text("$0.50 maximum · Up to 2 cycles, 24 searches and 10 min", exact=True)).to_be_visible()
        assert not wrong, wrong
        assert signups == ["signup"], "Expected one guest sign-up"
        assert len(attempts) == 2 and attempts[0] == attempts[1], "Retry changed the submitted draft"
        assert attempts[1]["constraints"]["allowed_sources"] == ["pubmed"]
        assert attempts[1]["constraints"]["include_datasets"] is True
        assert attempts[1]["question"] == question
        assert attempts[1]["budget"] == {"max_cost_usd": "0.50", "max_cycles": 2}
        assert attempts[1]["metadata"] == {"origin": "direct"}
        # Any edit clears the confirmed settings.
        editor.press("End")
        editor.press_sequentially(" Now")
        expect(card.get_by_text("Check the scope and limits for free before you start the dig.", exact=True)).to_be_visible()
    print("PASS request card: draft kept after a 422, two identical previews, one guest, narrow-screen help folds")
