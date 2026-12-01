# Expense Receipt

Search Canadian federal travel and hospitality disclosures by person, role, department, destination, purpose, vendor or reference. Expand a row for its original record, expense breakdown or attendees. All amounts are CAD.

<!-- coolcode:guide -->
Select travel or hospitality and the trip or event’s start year. Search a name, destination or disclosure reference, or choose an institution to see its records and their reported total. Open a row to verify the costs in the federal disclosure. A single trip can generate multiple disclosures for different officials.
<!-- /coolcode:guide -->

## Sources and coverage

The Treasury Board of Canada Secretariat publishes the combined [travel CSV](https://open.canada.ca/data/en/dataset/009f9a49-c2d9-4d29-a6d4-1a228da335ce) and [hospitality CSV](https://open.canada.ca/data/en/dataset/b9f51ef4-4605-4ef2-8231-62a2edda1b54) under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under that licence. This independent publication has no government endorsement.

The explorer covers records starting in 2003 or later. Some published dates precede the coverage window. Excluded counts appear in `web/data/index.json`. Years refer to each trip or event’s start. A row is identified by its dataset, institution and source reference. A refresh replaces the previous snapshot to reflect revisions and removals. An extra source row with a whitespace-padded reference and the same name, dates and total is counted once. The index reports how many were consolidated. Other conflicting identifiers fail collection for review. Summaries sum reported totals once per disclosure, rounded to the nearest cent, and include credits. They exclude blank amounts, nil reports and separate annual institution-wide totals. The current year can be incomplete.

The browser loads only the selected annual file. Searches, including names, run locally. Query text typed into the form is never transmitted or saved. Opening an official disclosure visits the government website.

## Expand or customize

Edit `config.json` to change the inclusive start year or add a saved summary under `presets`. Choose a source kind, year and institution code from `web/data/index.json`, plus a unique lowercase slug and descriptive title. Each nonempty selection produces a permanent result, a link from the directory, and a sitemap entry. All institutions and years remain available in the explorer.

Run `python3 scripts/refresh.py` to download both official files. This needs no credentials. The collector stages the complete validated snapshots, checks identifiers and verifies every saved summary has matching records. Each dataset’s modified date comes from its CSV response, with its catalogue edition as a fallback. The smaller `data/status.json` reports the actual successful check time and included record count. The weekly **Refresh Expense Receipt** Action also accepts manual dispatch. Its separate allowlisted guard tracks the collector.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. The build uses the checked-in snapshot without network access. Run `python3 -m http.server 8000 --directory dist` to preview. Install `tests/browser-requirements.txt` and Chromium via Playwright, then run `python3 tests/browser_smoke.py` for mobile and desktop coverage. Push to main with GitHub Pages set to GitHub Actions to deploy.
