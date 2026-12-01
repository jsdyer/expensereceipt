"""Refresh two federal expense disclosures. Only validated snapshots are installed."""
import csv
from collections import defaultdict
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from email.utils import parsedate_to_datetime
import gzip
import json
from pathlib import Path
import shutil
import tempfile
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
COMPONENTS = ["airfare", "other_transport", "lodging", "meals", "other_expenses"]


def download(url):
    return urlopen(Request(url, headers={"User-Agent": "CoolCode-ExpenseReceipt/1.0 (https://coolcode.ca/expensereceipt/)"}), timeout=120)


def cents(text):
    return int((Decimal(text) * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)) if text.strip() else None


def translated(r, key):
    return r[key + "_en"].strip() or r[key + "_fr"].strip()


def convert(r, kind):
    travel = kind == "travel"
    places = ["destination", "destination_2", "destination_other"] if travel else ["location"]
    record = {
        "ref": r["ref_number"].strip(), "org": r["owner_org"].strip(), "start": r["start_date"].strip(),
        "end": r["end_date"].strip(), "name": r["name"].strip(), "role": translated(r, "title"),
        "purpose": translated(r, "purpose" if travel else "description"),
        "place": " · ".join(filter(None, (translated(r, k) for k in places))),
        "cents": cents(r["total"]), "note": translated(r, "additional_comments"),
    }
    if travel:
        record["components"] = [cents(r[k]) for k in COMPONENTS]
    else:
        record["vendors"] = " · ".join(filter(None, (translated(r, k) for k in ["vendor", "vendor_2", "vendor_other"])))
        record["attendees"] = [r["employee_attendees"], r["guest_attendees"]]
    return record


def dump(path, obj):
    encoded = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    path.write_bytes(gzip.compress(encoded, compresslevel=7, mtime=0) if path.suffix == ".gz" else encoded + b"\n")


def collect(path, kind, first_year, stage, orgs):
    groups = defaultdict(list)
    seen = {}
    omitted = 0
    consolidated = 0
    with path.open(encoding="utf-8-sig", newline="") as source:
        for r in csv.DictReader(source):
            year = date.fromisoformat(r["start_date"]).year
            if year < first_year:
                omitted += 1
                continue
            row = convert(r, kind)
            key = (row["org"], row["ref"])
            if not all(key):
                raise ValueError(f"Missing source identifier in {kind}")
            if key in seen:
                previous_ref, previous = seen[key]
                same_event = all(row[k] == previous[k] for k in ("name", "start", "end", "cents"))
                if previous_ref == r["ref_number"] or not same_event:
                    raise ValueError(f"Conflicting source identifier in {kind}: {key}")
                # CBSA published both padded and unpadded references for two events.
                # Use the unpadded record, which is the official detail URL.
                if r["ref_number"] == row["ref"]:
                    previous.update(row)
                    seen[key] = (r["ref_number"], previous)
                consolidated += 1
                continue
            seen[key] = (r["ref_number"], row)
            orgs[row["org"]] = r["owner_org_title"].split("|")[0].strip() or row["org"]
            groups[year].append(row)
    if not groups or not seen:
        raise ValueError(f"No records in {path}")
    years = {}
    for year, rows in sorted(groups.items()):
        rows.sort(key=lambda r: (r["start"], r["org"], r["ref"]), reverse=True)
        dump(stage / f"{kind}-{year}.json.gz", rows)
        years[str(year)] = len(rows)
    return years, omitted, consolidated


def refresh():
    config = json.loads((ROOT / "config.json").read_text())
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        stage = tmp / "data"
        stage.mkdir()
        orgs, sources = {}, {}
        count = 0
        for kind, source in config["sources"].items():
            url = "https://open.canada.ca/data/api/3/action/package_show?id=" + source["package"]
            with download(url) as fd:
                pkg = json.load(fd)["result"]
            resource, = [r for r in pkg["resources"] if r["url"].split("/")[-1] == source["filename"]]
            path = tmp / source["filename"]
            with download(resource["url"]) as inp, path.open("wb") as out:
                # The catalogue can lag an updated file. Use headers from the actual response.
                size = inp.headers.get("Content-Length")
                stamp = inp.headers.get("Last-Modified")
                modified = parsedate_to_datetime(stamp).date().isoformat() if stamp else resource["last_modified"][:10]
                shutil.copyfileobj(inp, out)
            if size and path.stat().st_size != int(size):
                raise ValueError(f"Incomplete download of {path.name}")
            years, omitted, consolidated = collect(path, kind, config["first_year"], stage, orgs)
            sources[kind] = {"label": source["label"], "years": years, "omitted_before_start": omitted,
                             "consolidated_padded_refs": consolidated,
                             "url": "https://open.canada.ca/data/en/dataset/" + source["package"],
                             "csv": resource["url"], "modified": modified,
                             "license": pkg["license_url"]}
            count += sum(years.values())
        for preset in config["presets"]:
            rows = json.loads(gzip.decompress((stage / f'{preset["kind"]}-{preset["year"]}.json.gz').read_bytes()))
            if not any(r["org"] == preset["org"] for r in rows):
                raise ValueError(f'Empty saved result: {preset["slug"]}')
        dump(stage / "index.json", {"sources": sources, "orgs": dict(sorted(orgs.items())), "first_year": config["first_year"]})
        stamp = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        dump(stage / "status.json", {"checked_at": stamp, "count": count})
        target = ROOT / "web/data"
        target.mkdir(exist_ok=True)
        # A local build/deployment only runs after this process succeeds. Install the index last.
        for file in sorted(stage.iterdir(), key=lambda p: p.name in ("index.json", "status.json")):
            shutil.copyfile(file, target / file.name)
        for old in target.glob("*.json.gz"):
            if not (stage / old.name).exists():
                old.unlink()
        print(f"Checked {count:,} disclosures across {len(orgs)} institutions")


if __name__ == "__main__":
    refresh()
