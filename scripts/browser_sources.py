"""Check the source-only carousel against the built app, without a live backend."""

from playwright.sync_api import expect


NAMES = ["OpenAlex", "arXiv", "Crossref", "PubMed", "DataCite", "Europe PMC", "Zenodo", "Dryad"]
RAIL = ".proof-sources .proof-tiles"


def position(page):
    return page.locator(RAIL).evaluate("el => el.scrollLeft")


def stable(page, milliseconds=3900):
    # Let a previous user-requested native smooth scroll settle before measuring a pause.
    page.wait_for_timeout(700)
    before = position(page)
    page.wait_for_timeout(milliseconds)
    assert abs(position(page) - before) <= 1, "Source list advanced while it should be paused"


def moved(page, before, direction=1):
    page.wait_for_function(
        "({before, direction}) => { const delta = document.querySelector('.proof-sources .proof-tiles').scrollLeft - before; return (direction ? delta * direction : Math.abs(delta)) > 20; }",
        arg={"before": before, "direction": direction}, timeout=6500,
    )


def show_sources(page, origin):
    page.goto(origin)
    page.locator(".proof-sources").scroll_into_view_if_needed()
    page.mouse.move(0, 0)
    expect(page.get_by_role("list", name="Paper and dataset sources", exact=True)).to_be_visible()


def assert_layout(page, width):
    rail = page.locator(RAIL)
    expect(rail.locator("li")).to_have_count(len(NAMES))
    assert rail.locator(".proof-name b").all_text_contents() == NAMES
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Page overflow at {width}px"
    assert rail.evaluate("el => el.scrollWidth > el.clientWidth"), "Sources must remain reachable in a scrollable list"
    assert page.locator(".proof-sources .proof-lead").inner_text() == "Searches for papers and datasets across"
    assert rail.locator("[aria-hidden='true']").count() == len(NAMES), "Only decorative source marks should be hidden"
    # Check every source's own content box, including items currently outside the clipped viewport.
    assert rail.locator("li").evaluate_all("els => els.every(el => el.scrollWidth <= el.clientWidth + 1)"), "Source text overflows a tile"
    app_names = page.get_by_role("list", name="Agent connections").locator(".proof-name b").all_text_contents()
    assert app_names == ["Claude", "Cursor", "ChatGPT", "Any MCP app"], "Unrelated app row changed"
    assert page.locator(".proof-row.apps a").evaluate_all(
        "els => els.map(el => el.getAttribute('href'))"
    ) == ["#connect-claude", "#connect-cursor", "#connect-chatgpt", "#connect-other"]


def check_static_sources(browser, origin, make_page):
    for width in (320, 390, 768, 1024, 1440):
        context = browser.new_context(viewport={"width": width, "height": 900},
                                      reduced_motion="reduce", service_workers="block")
        failures = []
        page = make_page(context, origin, failures)
        try:
            show_sources(page, origin)
            assert_layout(page, width)
            expect(page.get_by_role("button", name="Pause source rotation")).to_have_count(0)
            if width == 390:
                stable(page)  # Before any user action can independently pause rotation.
            rail = page.locator(RAIL)
            rail.focus()
            rail.press("End")
            assert rail.evaluate("el => Math.abs(el.scrollLeft - (el.scrollWidth - el.clientWidth)) <= 1")
            expect(page.get_by_role("button", name="Next source", exact=True)).to_have_attribute("aria-disabled", "true")
            rail.press("Home")
            assert position(page) <= 1
            rail.press("ArrowRight")
            assert position(page) > 20
            expect(page.get_by_role("button", name="Next source", exact=True)).to_have_attribute("aria-disabled", "false")
            expect(rail).to_be_focused()
            assert rail.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'"), "Keyboard focus ring is missing"
            # Walk the entire row using tap/click controls, with every provider rendered exactly once.
            for _ in NAMES:
                button = page.get_by_role("button", name="Next source", exact=True)
                if rail.evaluate("el => el.scrollWidth - el.clientWidth - el.scrollLeft <= 1"):
                    break
                before = position(page)
                button.click()
                moved(page, before)
            assert rail.evaluate("el => Math.abs(el.scrollLeft - (el.scrollWidth - el.clientWidth)) <= 1")
            assert rail.locator("li").last.evaluate(
                "el => { const a=el.getBoundingClientRect(), b=el.parentElement.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; }"
            ), "Last source cannot be fully reached"
            previous = page.get_by_role("button", name="Previous source", exact=True)
            expect(previous).to_have_attribute("aria-disabled", "false")
            before = position(page)
            previous.click()
            moved(page, before, -1)
        finally:
            context.close()
        if failures:
            raise AssertionError("\n".join(failures))
        print(f"PASS sources {width}px: no overflow, eight unique tiles, keyboard/manual access, unchanged app links")


def check_automatic_sources(browser, origin, make_page, touch):
    width = 390 if touch else 1440
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  has_touch=touch, is_mobile=touch,
                                  reduced_motion="no-preference", service_workers="block")
    failures = []
    page = make_page(context, origin, failures)
    try:
        show_sources(page, origin)
        assert_layout(page, width)
        if touch:
            assert page.evaluate("matchMedia('(pointer: coarse)').matches"), "Touch test did not enable coarse input"
        moved(page, position(page))
        page.get_by_role("button", name="Pause source rotation", exact=True).click()
        page.mouse.move(0, 0)
        stable(page)
        page.get_by_role("button", name="Resume source rotation", exact=True).click()
        page.mouse.move(0, 0)
        moved(page, position(page))

        # Navigation pauses and the far end reverses autoplay without a clone or a long jump.
        rail = page.locator(RAIL)
        rail.focus()
        rail.press("End")
        expect(page.get_by_role("button", name="Resume source rotation", exact=True)).to_be_visible()
        end = position(page)
        page.get_by_role("button", name="Resume source rotation", exact=True).click()
        page.mouse.move(0, 0)
        moved(page, end, -1)

        # A runtime motion-preference change must stop an already active loop.
        page.emulate_media(reduced_motion="reduce")
        expect(page.get_by_role("button", name="Pause source rotation")).to_have_count(0)
        stable(page)
        page.emulate_media(reduced_motion="no-preference")
        moved(page, position(page), -1)

        if not touch:
            rail.hover()
            stable(page)
            page.mouse.move(0, 0)
            # Focusing the list pauses permanently until the explicit resume action.
            rail.focus()
            expect(page.get_by_role("button", name="Resume source rotation", exact=True)).to_be_visible()
            rail.press("Tab")
            page.mouse.move(0, 0)
            stable(page)
            page.get_by_role("button", name="Resume source rotation", exact=True).click()
            page.mouse.move(0, 0)

        page.locator("#topic").scroll_into_view_if_needed()
        assert rail.evaluate("el => { const b = el.getBoundingClientRect(); return b.bottom <= 0 || b.top >= innerHeight; }")
        stable(page)

        # Test the exact document lifecycle signal consumed by the shared motion hook.
        # Headless browsers do not reliably background a tab when another tab is selected.
        page.locator(".proof-sources").scroll_into_view_if_needed()
        page.mouse.move(0, 0)
        page.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
        stable(page)
        page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
        moved(page, position(page), 0)

        if touch:
            # A real touch gesture must pause autoplay without stealing vertical page scrolling.
            rail.focus()
            rail.press("Home")
            page.get_by_role("button", name="Resume source rotation", exact=True).click()
            page.mouse.move(0, 0)
            box = rail.bounding_box()
            session = context.new_cdp_session(page)
            x, y = box["x"] + box["width"] * .85, box["y"] + box["height"] / 2

            def drag(dx, dy):
                session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
                for step in range(1, 11):
                    session.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * step / 10, "y": y + dy * step / 10}]})
                    page.wait_for_timeout(25)
                session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

            before = position(page)
            drag(-box["width"] * .6, 0)
            moved(page, before)
            expect(page.get_by_role("button", name="Resume source rotation", exact=True)).to_be_visible()
            stable(page)
            before_y = page.evaluate("scrollY")
            before_x = position(page)
            drag(0, -120)
            page.wait_for_function("before => scrollY > before + 20", arg=before_y)
            assert abs(position(page) - before_x) <= 1
            session.detach()
    finally:
        context.close()
    if failures:
        raise AssertionError("\n".join(failures))
    print(f"PASS {'touch' if touch else 'desktop'} source motion: autoplay, pause/resume, end reversal, reduced motion, hidden/off-screen suspension and resume")
    if touch:
        print("PASS native touch gestures: horizontal swipe pauses, vertical page scrolling remains available")


def check_sources(browser, origin, make_page):
    check_static_sources(browser, origin, make_page)
    for touch in (False, True):
        check_automatic_sources(browser, origin, make_page, touch)
