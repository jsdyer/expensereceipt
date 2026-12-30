"""Generate the searchable disclosure tool and evergreen, source-backed answers offline."""
import gzip
from html import escape
import json
from pathlib import Path
import re
import shutil
from urllib.parse import quote, urlencode

from search_metadata import add_search_metadata

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://coolcode.ca/expensereceipt/"


def amount(cents):
    return "Unreported" if cents is None else f"${cents / 100:,.2f}"


def record_url(kind, row):
    return f'https://search.open.canada.ca/{kind}/record/{quote(row["org"], safe="")},{quote(row["ref"], safe="")}'


def link(href, title):
    return f'<a href="{escape(href, quote=True)}">{escape(title)}</a>'


def build(root=ROOT):
    cfg, tool = [json.loads((root / f).read_text()) for f in ("config.json", "tool.json")]
    data = root / "web/data"
    index, status = [json.loads((data / f).read_text()) for f in ("index.json", "status.json")]
    out = root / "dist"
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(root / "web", out)
    (out / ".nojekyll").touch()
    (out / "results").mkdir()
    pages = []
    datasets = []
    for source in index["sources"].values():
        datasets.append({"@type": "Dataset", "@id": source["url"] + "#dataset", "name": "Government of Canada " + source["label"].lower() + " expenses",
                         "url": source["url"], "description": "Federal institutions’ published individual " + source["label"].lower() + " expense disclosures.",
                         "creator": {"@type": "Organization", "name": "Treasury Board of Canada Secretariat"},
                         "license": source["license"], "dateModified": source["modified"].split("T")[0],
                         "distribution": {"@type": "DataDownload", "encodingFormat": "text/csv", "contentUrl": source["csv"]}})
    source_links = " and ".join(link(s["url"], s["label"].lower()) for s in index["sources"].values())
    dates = " · ".join(f'{s["label"]} file updated {s["modified"][:10]}' for s in index["sources"].values())
    source_note = (f'<p>Source files issued by the Treasury Board of Canada Secretariat: {source_links}. '
                   f'{dates}. Checked {status["checked_at"][:10]}. '
                   f'{link(next(iter(index["sources"].values()))["license"], "Open Government Licence – Canada")}.</p>')
    shell = (root / "web/index.html").read_text()

    # Put one year of hotel limits in the entry page so a quiz needs no
    # secondary data fetch. The full calendar keeps its independent lazy load.
    game = cfg['challenge']
    year = str(game['year'])
    rates = json.loads((root / 'web/hotel-rates.json').read_text())[year]
    cases = [(game['city'], game['month']), *(tuple(pair) for pair in game['more'])]
    if (not re.fullmatch(r'[a-z]+', game['id']) or len(cases) != len(set(cases))
            or any(city not in rates or not isinstance(month, int) or not 2 <= month <= 12
                   for city, month in cases)):
        raise ValueError('Check the hotel challenge presets')
    book = json.dumps(dict(game, book={year: rates}), ensure_ascii=False, separators=(',', ':'))
    challenge = (root / 'scripts/nights.html').read_text().replace(
        '{{nights_data}}', book.replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026'))

    def save(path, title, description, body, app=False):
        depth = len([p for p in path.split("/") if p])
        prefix = "../" * depth or "./"
        html = shell.replace("{{title}}", escape(title)).replace("{{description}}", escape(description, quote=True))
        html = html.replace("{{prefix}}", prefix).replace("{{body}}", body).replace("{{sources}}", source_note)
        scripts = ('<link rel="stylesheet" href="./nights.css"><link rel="modulepreload" href="./nights-model.mjs">'
                   '<link rel="modulepreload" href="./hotel-model.mjs"><script type="module" src="./nights.mjs"></script>'
                   '<script type="module" src="./app.mjs?v=nights1"></script>')
        html = html.replace("{{script}}", scripts if app else "")
        html = html.replace("{{challenge}}", challenge if app else "")
        page_tool = dict(tool, url=tool["url"] + path, title=title, description=description)
        html = add_search_metadata(html, page_tool, category="ReferenceApplication", datasets=datasets if app else ())
        dest = out / path
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "index.html").write_text(html)
        pages.append(BASE + path)

    cards = []
    examples = []
    presets = {(p["org"],p["year"],p["kind"]):p for p in cfg["presets"]}
    seen = set()
    for p in cfg["presets"]:
        slug, kind, year, org = (p[k] for k in ("slug", "kind", "year", "org"))
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug) or slug in seen:
            raise ValueError(f"Invalid or duplicate result slug: {slug}")
        seen.add(slug)
        rows = json.loads(gzip.decompress((data / f"{kind}-{year}.json.gz").read_bytes()))
        group = [r for r in rows if r["org"] == org]
        if not group:
            raise ValueError(f"No records for {slug}")
        priced = sorted((r for r in group if r["cents"] is not None), key=lambda r: -r["cents"])
        institution = index["orgs"][org]
        total = sum(r["cents"] for r in priced)
        desc = f'{institution} disclosed {len(group):,} {kind} records with start dates in {year}. The {len(priced):,} records with a reported total add up to {amount(total)} CAD.'
        largest = ''.join(f'<tr><td>{escape(r["start"])}</td><td>{link(record_url(kind,r), r["purpose"] or r["ref"])}<small>{escape(r["name"])} · {escape(r["place"])}</small></td><td class="money">{amount(r["cents"])}</td></tr>' for r in priced[:5])
        href = "../../?" + urlencode({"kind": kind, "year": year, "org": org})
        other = presets.get((org,year,"hospitality" if kind == "travel" else "travel"))
        related = '<p>Also explore ' + link("../" + other["slug"] + "/",other["title"]) + '.</p>' if other else ""
        ranked = href + "&sort=amount&open=first#records"
        if p.get("featured") and priced:
            row = priced[0]
            place = row["place"] or row["purpose"] or row["ref"]
            # Correct the province spelling on the card only. The disclosure preserves the source.
            place = place.replace("British Coumbia","British Columbia")
            prompt = "See the trip costs" if kind == "travel" else "See event details"
            examples.append(
                f'<article><a class="example" href="{escape(ranked.replace("../../?", "./?"))}">'
                f'<small>{year} · {escape(kind.title())}</small><strong>{escape(place)}</strong>'
                f'<span>{escape(institution)}</span><b>{amount(row["cents"])}</b>{prompt} →</a>'
                f'<div>{link("./results/"+slug+"/", "Annual summary")} · {link(record_url(kind,row), "Source →")}</div></article>'
            )
        body = (f'<a class="back" href="../">← All expense summaries</a><h1>{escape(p["title"])}</h1><p class="intro">{escape(desc)}</p>'
                f'<p>These figures cover individual disclosures dated by the start of the trip or event. Institutions can revise their records. Amounts are in Canadian dollars.</p>'
                f'<p>{link(ranked, "Open the largest disclosure and its details →")}</p>{related}'
                f'<h2>Largest reported totals</h2><table><thead><tr><th>Start date</th><th>Official disclosure</th><th>Reported total</th></tr></thead><tbody>{largest}</tbody></table>'
                f'<p class="action">{link(href,"Search all matching records →")}</p>')
        save("results/" + slug + "/", p["title"], desc, body)
        cards.append(f'<article>{link("./" + slug + "/",p["title"])}<p>{escape(desc)}</p></article>')
    cards_html = '<div class="cards">' + "".join(cards) + "</div>"
    save("results/", "Federal travel and hospitality spending by institution", "Explore federal expense summaries with reported amounts and links to the original disclosures.",
         '<a class="back" href="../">← Expense Receipt</a><h1>Federal expense summaries</h1><p class="intro">See how an institution’s reported expenses add up, then open the disclosures behind the figures.</p>' + cards_html)
    form = (root / "scripts/explorer.html").read_text()
    form = form.replace("{{nights_id}}", game["id"])
    form = form.replace("{{editions}}", escape(dates))
    form = form.replace("{{examples}}", "".join(examples) or link("./results/", "Browse annual summaries"))
    form = form.replace("{{count}}", f'{status["count"]:,}').replace("{{first_year}}", str(index["first_year"]))
    save("", "Search Canadian federal travel and hospitality expenses", tool["description"], form + '<section><h2>From the disclosures</h2>' + cards_html.replace('href="./', 'href="./results/') + '</section>', app=True)
    (out / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
                                    "".join(f"<url><loc>{escape(url)}</loc></url>" for url in pages) + "</urlset>\n")
    print(f"Built {len(pages)} canonical pages.")


if __name__ == "__main__":
    build()
