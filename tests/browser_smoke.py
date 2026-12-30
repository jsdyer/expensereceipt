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
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
