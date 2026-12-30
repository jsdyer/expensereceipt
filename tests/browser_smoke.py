from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_game(page, url, width, height, shots):
    page.set_viewport_size({"width": width, "height": height})
    q = page.locator
    page.goto(url + "#nights=invermere&view=play")
    expect(q("#nights-title")).to_contain_text("higher federal hotel limit")
    expect(q("#nights-picks button")).to_have_text(["2 nights", "3 nights", "A tie"])
    assert page.evaluate("scrollY === 0 && document.documentElement.scrollWidth <= innerWidth")
    assert q("#nights-picks").evaluate("el=>el.getBoundingClientRect().bottom <= innerHeight - 44")
    assert "$408" not in q("#nights").inner_text()
    page.screenshot(path=str(shots / f"nights-{width}.png"))
    q("#nights-picks button").nth(1).press("Enter")
    assert page.url == url + "#nights=invermere&view=answer"
    expect(q("#nights-result")).to_contain_text("Good try")
    q("#nights-again").click()
    q("#nights-picks button").first.click()
    expect(q("#nights-result")).to_contain_text("Correct! $33")
    assert q("#nights-shift").evaluate("el=>el.getBoundingClientRect().bottom <= innerHeight - 44")
    expect(q(".night-card strong")).to_have_text(["$408", "$375"])
    expect(q("#nights-city option")).to_have_count(285)
    expect(q("#nights-rows a")).to_have_text(["CSV row 34881", "CSV row 34880"])
    page.screenshot(path=str(shots / f"nights-reveal-{width}.png"))
    q("#nights-shift").click()
    expect(q("#nights-result")).to_contain_text("$204 more for the longer")
    q("#nights-month").select_option("6")
    q("#nights-find").click()
    expect(q("#nights-city")).to_have_value("Sooke, BC")
    expect(q("#nights-result")).to_contain_text("$3 more for the shorter")
    q("#nights-city").select_option("Blairmore, AB")
    q("#nights-month").select_option("6")
    page.reload()
    expect(q("#nights-result")).to_contain_text("$12 more for the shorter")
    q("#nights-again").click()
    expect(q("#nights-place")).to_contain_text("Blairmore")
    q("#nights-next").click()
    expect(q("#nights-place")).to_contain_text("Granby")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(url + "#nights=invermere&view=answer")
    q(".night-card").first.click()
    expect(q("#h-sum")).to_have_text("$408")
    expect(q("#h-city")).to_have_value("Invermere, BC")
    expect(q("#h-day")).to_have_value("2026-06-01")
    expect(q("#h-nights")).to_have_value("2")
    expect(q("#nights")).to_be_hidden()
    page.goto(url)
    q(".nights-open").click()
    expect(q("#nights-picks")).to_be_visible()
    q("#nights a[href='#filters']").click()
    expect(q("#status")).to_contain_text("matching records")


if __name__ == "__main__":
    shots = ROOT / "browser-checks"
    shots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        shutil.copytree(ROOT / "dist", Path(temp) / "expensereceipt")
        server = ThreadingHTTPServer(("127.0.0.1",0), partial(Handler,directory=temp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/expensereceipt/"
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
                page = browser.new_page(viewport={"width":1280,"height":900})
                errors=[]
                page.on("pageerror",lambda exc:errors.append(str(exc)))
                page.goto(url)
                expect(page.locator("#status")).to_contain_text("matching records")
                page.screenshot(path=str(shots / "first.png"))
                page.locator("#more").click()
                expect(page.locator("#list details")).to_have_count(60)
                page.screenshot(path=str(shots / "desktop.png"))
                examples = page.locator(".example")
                assert examples.count() >= 4
                for i in range(examples.count()):
                    page.goto(url)
                    advertised = examples.nth(i).locator("b").inner_text()
                    examples.nth(i).click()
                    opened = page.locator("#list details[open]")
                    expect(opened.locator("summary span")).to_have_text(advertised)
                    assert "search.open.canada.ca/" in opened.locator("a").first.get_attribute("href")
                    if page.locator("#kind").input_value() == "travel":
                        expect(opened.locator(".breakdown dd")).to_have_count(5)
                    else:
                        expect(opened).to_contain_text("Attendees")
                    opened.locator("a").last.click()
                    expect(page.locator("#status")).to_contain_text("1 matching record ·")
                    expect(page.locator("#list details[open] summary span")).to_have_text(advertised)
                page.locator("#reset").click()
                expect(page.locator("#query")).to_have_value("")
                expect(page.locator("#status")).to_contain_text("matching records")
                page.goto(url + "results/global-affairs-hospitality-2025/")
                page.get_by_text("Search all matching records").click()
                expect(page.locator("#kind")).to_have_value("hospitality")
                expect(page.locator("#year")).to_have_value("2025")
                expect(page.locator("#org")).to_have_value("dfatd-maecd")
                expect(page.locator("#list details").first).to_be_visible()
                page.locator("#list summary").first.click()
                assert "/hospitality/record/" in page.locator("#list details a").first.get_attribute("href")
                page.locator("#query").fill("zzzzzz-no-matching-record")
                expect(page.locator("#status")).to_contain_text("No matching")
                page.set_viewport_size({"width":390,"height":844})
                page.goto(url + "?kind=travel&year=2025&org=acoa-apeca&q=Halifax")
                expect(page.locator("#status")).to_contain_text("matching records")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(shots / "mobile.png"))
                assert page.locator("#query").bounding_box()["y"] < 450
                page.locator("#query").press("Enter")
                expect(page.locator("#records")).to_be_focused()
                page.locator(".directions a").first.click()
                page.fill("#query","private typed search")
                assert "private" not in page.url
                page.set_viewport_size({"width":320,"height":800})
                page.goto(url + "?city=Saint+Paul%2C+AB&arrival=2020-12-31&nights=3#hotels")
                expect(page.locator("#h-sum")).to_have_text("$420")
                expect(page.locator("#h-calendar button span:first-child")).to_have_text(["$140"] * 12)
                expect(page.locator("#h-bands a")).to_have_text(["CSV rows 20858 and 20859", "CSV rows 23448 and 23449"])
                assert page.locator("#h-bands").inner_text().count("$137") == 1
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.select_option("#h-year","2022")
                expect(page.locator("#h-bands")).not_to_contain_text("PSPC confirmed")
                page.goto(url)
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator(".example").first.click()
                expect(page.locator("#list details[open]")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(shots / "example.png"))
                page.goto(url + "results/space-agency-travel-2025/")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                # Exercise both date orders even if a later release corrects all reversed dates.
                trip = dict(org="acoa-apeca", start="2025-03-02", cents=100, components=[100,0,0,0,0])
                page.route("**/data/travel-2025.json.gz", lambda route: route.fulfill(json=[
                    dict(trip, ref="A", end="2025-03-01"), dict(trip, ref="B", end="2025-03-03")
                ]))
                page.goto(url + "?kind=travel&year=2025")
                expect(page.locator("#list details")).to_have_count(2)
                warning = page.locator("summary .date-warning")
                expect(warning).to_be_visible()
                expect(warning).to_contain_text("before the start date")
                warning.click()
                opened = page.locator("#list details[open]")
                expect(opened).to_contain_text("Reported start · 2025-03-02")
                expect(opened).to_contain_text("Reported end · 2025-03-01")
                assert opened.locator("a").first.get_attribute("href").endswith("/acoa-apeca,A")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                # A missing total, a zero and a credit are three different cases.
                page.route("**/data/travel-2024.json.gz", lambda route: route.fulfill(json=[
                    dict(trip, start="2024-01-01", ref=str(i), cents=value)
                    for i, value in enumerate([None, 0, -321, 99999, 100000])
                ]))
                page.goto(url + "?kind=travel&year=2024")
                expect(page.locator("#status")).to_contain_text("5 matching records")
                expect(page.locator("#status")).to_contain_text("1 without a reported total")
                for value, expected in [("blank","No amounts reported"),("zero","$0.00"),
                                        ("credit","-$3.21"),("1000","$1,000.00")]:
                    page.select_option("#amount",value)
                    expect(page.locator("#list details")).to_have_count(1)
                    expect(page.locator("#status")).to_contain_text(expected)
                    expect(page.locator("#result-total")).to_contain_text(expected)
                page.locator(".view").click()
                expect(page.locator("#records")).to_be_focused()
                page.click("#reset")
                expect(page.locator("#amount")).to_have_value("")
                expect(page.locator("#status")).to_contain_text("matching records")
                for width, height in [(320, 568), (390, 844), (1280, 900)]:
                    check_game(page, url, width, height, shots)
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
