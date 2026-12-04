from datetime import date
import gzip
import json
from pathlib import Path
import sys
import unittest
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build import build, record_url
from refresh import cents


class DisclosureTests(unittest.TestCase):
    def test_missing_credit_and_rounding(self):
        self.assertIsNone(cents(""))
        self.assertEqual(cents("-2.5"), -250)
        self.assertEqual(cents("4510.695"), 451070)
        self.assertEqual(cents("0"), 0)
        self.assertTrue(record_url("travel", {"org": "tc", "ref": "A / 1"}).endswith("tc,A%20%2F%201"))

    def test_years_and_static_pages(self):
        build(ROOT)
        data = ROOT / "web/data"
        idx = json.loads((data / "index.json").read_text())
        count = 0
        for name, source in idx["sources"].items():
            date.fromisoformat(source["modified"])
            self.assertTrue(source["license"].startswith("https://"))
            self.assertIn("2025", source["years"])
            for year, expected in source["years"].items():
                with gzip.open(data / f"{name}-{year}.json.gz", "rt") as f:
                    rows = json.load(f)
                self.assertEqual(len(rows), expected)
                keys = {(row["org"],row["ref"]) for row in rows}
                self.assertEqual(len(keys), expected)
                self.assertTrue(all(row["start"].startswith(year) for row in rows))
                count += expected
        self.assertEqual(count, json.loads((data / "status.json").read_text())["count"])
        urls = [node.text for node in ET.parse(ROOT / "dist/sitemap.xml").findall(".//{*}loc")]
        presets = json.loads((ROOT / "config.json").read_text())["presets"]
        self.assertEqual(len(urls),2+len(presets))
        home = (ROOT / "dist/index.html").read_text()
        self.assertEqual(home.count('class="example"'),sum(bool(p.get("featured")) for p in presets))
        for preset in presets:
            page = (ROOT / "dist/results" / preset["slug"] / "index.html").read_text()
            for other in presets:
                if other["org"] == preset["org"] and other["year"] == preset["year"] and other["kind"] != preset["kind"]:
                    self.assertIn("../" + other["slug"] + "/",page)
        for url in urls:
            suffix = urlsplit(url).path.removeprefix("/expensereceipt/")
            html = (ROOT / "dist" / suffix / "index.html").read_text()
            self.assertIn(f'rel="canonical" href="{url}"', html)
            self.assertIn("memberledger/", html)
            self.assertIn("ask/#federal-travel", html)
            self.assertNotIn("{{", html)
            if suffix.startswith("results/") and suffix != "results/":
                self.assertIn("Largest reported totals",html)
                self.assertIn("/record/",html)
