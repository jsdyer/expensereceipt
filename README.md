# Expense Receipt

Search Canadian federal travel and hospitality disclosures by person, role, department, destination, purpose, vendor or reference. Expand a row for its original record, expense breakdown or attendees. All amounts are CAD.

<!-- coolcode:guide -->
Open the Canadian Space Agency example to see the largest travel disclosure for a trip starting in 2025. Compare airfare with lodging, then follow the official reference. Switch to Global Affairs hospitality to see vendors and attendance. Annual totals add individual disclosures, so one trip can appear more than once.

Try two nights against three in Invermere. Change the month or city to see when the shorter stay has a higher federal hotel limit. Check three nights in Halifax. June 30, 2026 uses $217 and the next two nights use $225 each. Choose another city, year or start date to see how the federal guide changes. For Saint Paul, Alberta, PSPC confirmed the $140 limit for both 2020 and 2021.
<!-- /coolcode:guide -->

[Play the hotel challenge](https://coolcode.ca/expensereceipt/#nights=invermere&view=play) · [Check three nights in Halifax](https://coolcode.ca/expensereceipt/#hotels)

Choose **Total (CAD)** to set an inclusive dollar threshold, isolate credits (negative totals) or distinguish zero from an unreported amount. The receipt shows the count and total of all matching rows, including those beyond the first page. Press Enter in the search box or choose **View records** to jump to the list. Reset search clears all filters.

## Start with a disclosure

The four starting points use 2025 start dates. Each opens the highest reported total in its institution, year and expense type. The cards and annual pages are regenerated from the same files as the explorer. A revised disclosure can change which record appears first. The Haida Gwaii card corrects the spelling of British Columbia. The expanded disclosure retains the published wording.

- [Canadian Space Agency travel](https://coolcode.ca/expensereceipt/?kind=travel&year=2025&org=csa-asc&sort=amount&open=first#records) shows the reported components. Bars compare each positive item with the largest positive item in that disclosure. Missing values and credits remain labelled and have no bar.
- [Global Affairs hospitality](https://coolcode.ca/expensereceipt/?kind=hospitality&year=2025&org=dfatd-maecd&sort=amount&open=first#records) shows the vendor and the separate employee and guest counts when supplied.
- [Annual summaries](https://coolcode.ca/expensereceipt/results/) pair travel with hospitality for four institutions. Use the official reference to check each record. An expense total alone does not establish whether a cost was appropriate.

## Sources and coverage

The Treasury Board of Canada Secretariat publishes the combined [travel CSV](https://open.canada.ca/data/en/dataset/009f9a49-c2d9-4d29-a6d4-1a228da335ce) and [hospitality CSV](https://open.canada.ca/data/en/dataset/b9f51ef4-4605-4ef2-8231-62a2edda1b54) under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under that licence. This independent publication has no government endorsement.

The explorer covers records starting in 2003 or later. Some published dates precede the coverage window. Excluded counts appear in `web/data/index.json`. Years refer to each trip or event’s start. A row is identified by its dataset, institution and source reference. A refresh replaces the previous snapshot to reflect revisions and removals. An extra source row with a whitespace-padded reference and the same name, dates and total is counted once. The index reports how many were consolidated. Other conflicting identifiers fail collection for review. Summaries sum reported totals once per disclosure, rounded to the nearest cent, and include credits. They exclude blank amounts, nil reports and separate annual institution-wide totals. The current year can be incomplete.

If the reported end date comes before the start date, the result shows a warning. Expand it to see the two original dates and check the official disclosure before drawing conclusions about duration. The record stays in its reported start year and still counts toward totals.

The browser loads only the selected annual file. Searches, including names, run locally. Query text typed into the form is never transmitted or saved. Opening an official disclosure visits the government website. Each expanded row also offers a link back to that exact disclosure. Opening it sends the public type, year, institution and reference in the URL. Typed searches are not added to that link.

## Two nights or three?

In [Invermere in 2026](https://coolcode.ca/expensereceipt/#nights=invermere&view=answer), June 1 and 2 total $408 at $204 per night. The previous three nights, May 29–31, total $375 at $125 per night. The $33 difference comes from the June 1 increase. See PSPC CSV rows 34881 and 34880 respectively in the December 24 snapshot, counting the header. These federal guides exclude local taxes and service charges. Actual room prices may differ.

Choose **Next puzzle** for eight comparisons. Once you reveal a result, choose a different city and month pair, or tap either total to adjust the stay in the full calendar. The 2026 challenge compares the first two nights of each month with the last three nights of the previous month. It covers 285 cities and 11 boundaries per city, all within the year. Only four of the 3,135 comparisons give the shorter stay a higher total. **Next 2-night win** cycles through them. A missing or conflicting guide prevents comparison unless the conflict was resolved under the Saint Paul rule below.

**Copy puzzle** and **Copy result** use the selected city and month in a URL fragment and leave out expense search text. Opening a full calendar link puts the city, dates and length in the query string. The challenge uses a single year embedded at build time. On a direct challenge visit, the annual expense data loads only as the search form approaches the screen or receives focus in browsers with Intersection Observer.

## Expand or customize

Edit `challenge.more` in `config.json` to add another pair such as `["Halifax, NS", 7]` (June to July). Use a unique pair, the exact name from the selected year of `web/hotel-rates.json` and a month from 2 to 12. Keep the original `id`, opening place, month and year to preserve published links. The presets only choose the order of the puzzles. All available cities and boundaries remain selectable after a guess. After updating the rate file under **Federal hotel guide**, rebuild, check the comparisons and the number of reversals, then update the tests, example totals and credit date together.

Edit `config.json` to change the inclusive start year or add a saved summary under `presets`. Choose a source kind, year and institution code from `web/data/index.json`, plus a unique lowercase slug and descriptive title. Set `featured` to `true` to show the largest priced disclosure for that selection on the first screen. Add a second preset with the same institution and year but the other expense type to cross-link the summaries. Each nonempty selection produces a permanent result, a link from the directory, and a sitemap entry. All institutions and years remain available in the explorer.

Run `python3 scripts/refresh.py` to download both official files. This needs no credentials. The collector stages the complete validated snapshots, checks identifiers and verifies every saved summary has matching records. Each dataset’s modified date comes from its CSV response, with its catalogue edition as a fallback. The smaller `data/status.json` reports the actual successful check time and included record count. The weekly **Refresh Expense Receipt** Action also accepts manual dispatch. Its separate allowlisted guard tracks the collector.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. The build uses the checked-in snapshot without network access. Run `python3 -m http.server 8000 --directory dist` to preview. Install `tests/browser-requirements.txt` and Chromium via Playwright, then run `python3 tests/browser_smoke.py` for mobile and desktop coverage. Push to main with GitHub Pages set to GitHub Actions to deploy.

## Federal hotel guide

[Three nights in Saint Paul, Alberta](https://coolcode.ca/expensereceipt/?city=Saint+Paul%2C+AB&arrival=2020-12-31&nights=3#hotels) total $420 starting December 31, 2020. The CSV has both $140 and $137 effective January 1 of 2020 and again in 2021. On December 29, 2026 PSPC confirmed that $140 applied and that the 2020 rates carried over into 2021. The importer preserves both rows. `web/hotel-model.mjs` resolves only those two dates with that pair of rates. Check the source rows before changing this rule on a new import.

The [PSPC rate file](https://open.canada.ca/data/en/dataset/7f5b2c8f-f3e8-47b2-a5b6-0f736f3613eb) supplies a separate, fixed 2011–2026 calendar. Run `python3 scripts/hotels.py path/to/limitestarifhebergeville-accommratelimitcity.csv` with the original CSV. Review changed city spellings, new years and conflicts, adjust the displayed coverage and validation before publishing. This December 24, 2026 snapshot contains named Canadian destinations, CAD only. Records with no city are excluded. An effective rate lasts until the next change in its city and calendar year. Unresolved conflicts, missing rates or out-of-range nights suppress a full stay total. No assumption about guest counts, taxes or the actual length of a hotel stay is derived from a disclosure. Opening the guide from a disclosure starts at one night and only preselects an exact location. Inputs stay local until you follow or share a link.
