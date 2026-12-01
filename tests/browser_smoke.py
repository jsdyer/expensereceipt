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
                page.locator("#more").click()
                expect(page.locator("details")).to_have_count(60)
                page.screenshot(path=str(shots / "desktop.png"))
                page.goto(url + "results/global-affairs-hospitality-2025/")
                page.get_by_text("Search all matching records").click()
                expect(page.locator("#kind")).to_have_value("hospitality")
                expect(page.locator("#year")).to_have_value("2025")
                expect(page.locator("#org")).to_have_value("dfatd-maecd")
                expect(page.locator("details").first).to_be_visible()
                page.locator("summary").first.click()
                assert "/hospitality/record/" in page.locator("details a").first.get_attribute("href")
                page.locator("#query").fill("zzzzzz-no-matching-record")
                expect(page.locator("#status")).to_contain_text("No matching")
                page.set_viewport_size({"width":390,"height":844})
                page.goto(url + "?kind=travel&year=2025&org=acoa-apeca&q=Halifax")
                expect(page.locator("#status")).to_contain_text("matching records")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(shots / "mobile.png"))
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
