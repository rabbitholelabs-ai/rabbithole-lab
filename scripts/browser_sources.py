"""Check the two rolling rows of the proof strip against the built app, without a live backend."""

from playwright.sync_api import expect


SOURCES = ["OpenAlex", "arXiv", "Crossref", "PubMed", "DataCite"]
APPS = [("Claude", "#connect-claude"), ("Cursor", "#connect-cursor"), ("GitHub Copilot", "#connect-copilot"),
        ("Gemini CLI", "#connect-gemini"), ("ChatGPT", "#connect-chatgpt"), ("Any MCP app", "#connect-other")]
RAILS = {"sources": ".proof-sources .proof-rail", "apps": ".proof-row.apps .proof-rail"}
SHIFTS = "() => [...document.querySelectorAll('.proof-track')].map(t => new DOMMatrix(getComputedStyle(t).transform).m41)"


def shifts(page):
    """How far each row's track has slid, in pixels. Negative is leftwards."""
    return page.evaluate(SHIFTS)


def rolling(page, rows=(0, 1)):
    before = shifts(page)
    page.wait_for_function(
        f"({{before, rows}}) => {{ const now = ({SHIFTS})(); return rows.every(i => Math.abs(now[i] - before[i]) > 12); }}",
        arg={"before": before, "rows": list(rows)}, timeout=6000,
    )
    return before


def still(page, rows=(0, 1), milliseconds=1600):
    page.wait_for_timeout(500)  # a roll takes a third of a second to come to rest
    before = shifts(page)
    page.wait_for_timeout(milliseconds)
    after = shifts(page)
    for row in rows:
        assert abs(after[row] - before[row]) <= 0.5, f"Row {row} moved {after[row] - before[row]:.1f}px while it should rest"


def show_strip(page, origin):
    page.goto(origin)
    page.locator(".proof").scroll_into_view_if_needed()
    page.mouse.move(0, 0)
    expect(page.get_by_role("group", name="Paper and dataset sources", exact=True)).to_be_visible()
    expect(page.get_by_role("group", name="Agent connections", exact=True)).to_be_visible()


def assert_layout(page, width):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Page overflow at {width}px"
    assert page.locator(".proof button").count() == 0, "The strip has no buttons"
    assert page.locator(".proof-sources .proof-lead").inner_text() == "Searches for papers and datasets across"
    assert page.locator(".proof-row.apps .proof-lead").inner_text() == "Connect your research tools"
    for row, names in (("sources", SOURCES), ("apps", [name for name, _ in APPS])):
        lists = page.locator(f"{RAILS[row]} .proof-panes")
        expect(lists).to_have_count(2)
        # One list is real. The second is for the eye only and is hidden from assistive technology.
        assert lists.nth(0).get_attribute("aria-hidden") is None and lists.nth(1).get_attribute("aria-hidden") == "true"
        for i in (0, 1):
            assert lists.nth(i).locator(".proof-name b").all_text_contents() == names, f"{row} list {i} changed"
        assert page.get_by_role("group", name="Paper and dataset sources" if row == "sources" else "Agent connections", exact=True) \
            .get_by_role("listitem").count() == len(names), f"A screen reader should meet each of the {row} once"
        # No name may reach a hairline, in either list, on or off screen.
        assert lists.locator("li").evaluate_all(
            "els => els.every(li => { const n = li.querySelector('.proof-name').getBoundingClientRect(), b = li.getBoundingClientRect(); return n.width === 0 || (n.left >= b.left + 4 && n.right <= b.right - 4); })"
        ), f"A {row} name spills out of its pane at {width}px"
    links = page.locator(f"{RAILS['apps']} .proof-panes").nth(0).locator("a")
    assert links.evaluate_all("els => els.map(el => el.getAttribute('href'))") == [href for _, href in APPS]
    copies = page.locator(f"{RAILS['apps']} .proof-panes").nth(1).locator("a")
    assert copies.evaluate_all("els => els.every(el => el.tabIndex === -1)"), "The copy's links must not be keyboard stops"


def check_still_strip(browser, origin, make_page):
    """Reduced motion: nothing rolls, and every source and app can still be reached."""
    for width in (320, 390, 768, 1024, 1440):
        context = browser.new_context(viewport={"width": width, "height": 900},
                                      reduced_motion="reduce", service_workers="block")
        failures = []
        page = make_page(context, origin, failures)
        try:
            show_strip(page, origin)
            assert_layout(page, width)
            assert shifts(page) == [0, 0], "A track is offset although nothing may roll"
            still(page, milliseconds=1200)
            for row in RAILS:
                rail = page.locator(RAILS[row])
                assert rail.locator(".proof-panes").nth(1).evaluate("el => getComputedStyle(el).display") == "none"
                panes = rail.locator(".proof-panes").nth(0).locator("li")
                if width >= 900:
                    # With room, every pane is laid out. Nothing is hidden beyond an edge.
                    assert panes.evaluate_all(
                        "els => { const r = els[0].closest('.proof-rail').getBoundingClientRect(); return els.every(el => { const b = el.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; }); }"
                    ), f"A {row} pane is out of reach at {width}px"
                    assert rail.evaluate("el => el.tabIndex") == -1, "A row that shows everything needs no keyboard stop of its own"
                else:
                    # A narrow screen shows the row as one list: all of it if it fits, or scrolling sideways if not.
                    assert rail.evaluate("el => getComputedStyle(el).overflowX === 'auto'"), f"The {row} row must be able to scroll at {width}px"
                    assert panes.evaluate_all(
                        "els => { const rail = els[0].closest('.proof-rail'), r = rail.getBoundingClientRect(), last = els[els.length - 1].getBoundingClientRect(); return rail.scrollWidth > rail.clientWidth || last.right <= r.right + 1; }"
                    ), f"The last of the {row} is cut off with no way to reach it at {width}px"
            if width < 900:
                sources = page.locator(RAILS["sources"])
                sources.focus()
                expect(sources).to_be_focused()
                assert sources.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'"), "Keyboard focus ring is missing"
                sources.evaluate("el => el.scrollTo(el.scrollWidth, 0)")
                assert sources.locator(".proof-panes").nth(0).locator("li").last.evaluate(
                    "el => { const a = el.getBoundingClientRect(), b = el.closest('.proof-rail').getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; }"
                ), "The last source cannot be fully reached"
                last = page.locator(f"{RAILS['apps']} .proof-panes").nth(0).locator("a").last
                last.focus()
                expect(last).to_be_in_viewport()
        finally:
            context.close()
        if failures:
            raise AssertionError("\n".join(failures))
        print(f"PASS still strip {width}px: no overflow, nothing rolls, every source and app reachable")


def check_rolling_strip(browser, origin, make_page, touch):
    width = 390 if touch else 1440
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  has_touch=touch, is_mobile=touch,
                                  reduced_motion="no-preference", service_workers="block")
    failures = []
    page = make_page(context, origin, failures)
    try:
        show_strip(page, origin)
        assert_layout(page, width)
        if touch:
            assert page.evaluate("matchMedia('(pointer: coarse)').matches"), "Touch test did not enable coarse input"

        # Both rows roll, the same way and in step, and the loop has no seam: the track is exactly two lists long.
        before = rolling(page)
        after = shifts(page)
        assert all(after[i] < before[i] for i in (0, 1)), "Both rows should roll leftwards"
        assert abs(after[0] - after[1]) <= 1, "The two rows should stay in step"
        for row in RAILS:
            sizes = page.locator(RAILS[row]).evaluate(
                "el => { const t = el.firstElementChild, l = t.firstElementChild; return [t.getBoundingClientRect().width, l.getBoundingClientRect().width, el.clientWidth, l.firstElementChild.getBoundingClientRect().width]; }")
            assert abs(sizes[0] - 2 * sizes[1]) <= 1, f"The {row} track is not two lists long"
            assert sizes[1] >= sizes[2] + sizes[3] - 1, f"The {row} list is too short: the same pane would show twice"

        # A mouse or a finger on a row does not stop it.
        box = page.locator(RAILS["apps"]).bounding_box()
        x, y = box["x"] + box["width"] * .6, box["y"] + box["height"] / 2
        if touch:
            # Use the source row: lifting a finger from an app tile is a tap, which would open its setup panel.
            box = page.locator(RAILS["sources"]).bounding_box()
            x, y = box["x"] + box["width"] * .6, box["y"] + box["height"] / 2
            session = context.new_cdp_session(page)
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            rolling(page)
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            # A drag that starts on the strip still scrolls the page.
            before_y = page.evaluate("scrollY")
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            for step in range(1, 11):
                session.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y - 12 * step}]})
                page.wait_for_timeout(25)
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            page.wait_for_function("before => scrollY > before + 20", arg=before_y)
            session.detach()
            page.locator(".proof").scroll_into_view_if_needed()
        else:
            page.mouse.move(x, y)
            rolling(page)
            # The moving tile under the pointer is the one a click opens.
            href = page.evaluate("([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href')", [x, y])
            assert href in [h for _, h in APPS], "No app tile under the pointer"
            page.mouse.click(x, y)
            expect(page).to_have_url(origin + "/" + href)
            page.go_back()
            page.locator(".proof").scroll_into_view_if_needed()
            page.mouse.move(0, 0)
            rolling(page)

            # The keyboard is the one way to stop a row without a pointer. Focus rests it; the arrow keys step one pane.
            sources = page.locator(RAILS["sources"])
            sources.focus()
            page.keyboard.press("Shift+Tab")
            page.keyboard.press("Tab")
            expect(sources).to_be_focused()
            still(page, rows=(0,))
            assert sources.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'"), "Keyboard focus ring is missing"
            assert abs(shifts(page)[0] - round(shifts(page)[0])) < 0.01, "A resting row should sit on a whole pixel"
            pane = sources.locator("li").first.evaluate("el => el.getBoundingClientRect().width")
            at = shifts(page)[0]
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(500)
            assert abs((at - shifts(page)[0]) % (pane * len(SOURCES)) - pane) <= 2, "ArrowRight should bring the next source in"
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(500)
            assert abs(shifts(page)[0] - at) <= 2, "ArrowLeft should step back"
            # Tab reaches each app once, in order, and brings it to the front edge of its row.
            for name, _ in APPS:
                page.keyboard.press("Tab")
                link = page.locator(f"{RAILS['apps']} .proof-panes").nth(0).get_by_role("link", name=name, exact=False)
                expect(link).to_be_focused()
                still(page, rows=(1,), milliseconds=400)
                assert link.evaluate(
                    "el => { const a = el.getBoundingClientRect(), b = el.closest('.proof-rail').getBoundingClientRect(); return a.left >= b.left - 1 && a.left <= b.left + 4 && a.right <= b.right + 1; }"
                ), f"{name} is not at the front edge when focused"
                assert page.locator(RAILS["apps"]).evaluate("el => el.scrollLeft") == 0
            page.keyboard.press("Tab")  # focus moves on down the page, which may scroll the strip away
            page.locator(".proof").scroll_into_view_if_needed()
            page.mouse.move(0, 0)
            rolling(page)

        # A motion preference that changes while the page is open stops both rows, and lifting it starts them again.
        page.emulate_media(reduced_motion="reduce")
        still(page, milliseconds=1200)
        assert shifts(page) == [0, 0]
        page.emulate_media(reduced_motion="no-preference")
        rolling(page)

        # Off screen and in a hidden tab the rows rest.
        page.locator("#topic").scroll_into_view_if_needed()
        assert page.locator(".proof").evaluate("el => { const b = el.getBoundingClientRect(); return b.bottom <= 0 || b.top >= innerHeight; }")
        still(page)
        # Lifting a motion preference brings fresh animations. Off screen they must come to rest too.
        page.emulate_media(reduced_motion="reduce")
        page.emulate_media(reduced_motion="no-preference")
        still(page)
        page.locator(".proof").scroll_into_view_if_needed()
        page.mouse.move(0, 0)
        rolling(page)
        # Test the exact document lifecycle signal consumed by the shared motion hook.
        # Headless browsers do not reliably background a tab when another tab is selected.
        page.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
        still(page)
        page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
        rolling(page)
    finally:
        context.close()
    if failures:
        raise AssertionError("\n".join(failures))
    print(f"PASS {'touch' if touch else 'desktop'} rolling strip: both rows roll in step with no seam, a "
          f"{'finger' if touch else 'mouse'} does not stop them, reduced motion, off-screen and hidden-tab rest")
    if not touch:
        print("PASS keyboard on the strip: focus rests a row, arrows step sources, Tab reaches each app once at the front edge")


def check_sources(browser, origin, make_page):
    check_still_strip(browser, origin, make_page)
    for touch in (False, True):
        check_rolling_strip(browser, origin, make_page, touch)
