"""Build the reviewed federal Canadian city rate table from the original PSPC CSV."""
import csv
import json
from pathlib import Path
import sys
from datetime import date

URL = 'https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/limitestarifhebergeville-accommratelimitcity/limitestarifhebergeville-accommratelimitcity.csv'


def parse(source):
    table = {}
    reader = csv.reader(source)
    assert next(reader)[:3] == ['Year_Annee','Start-date_Date-debut','City_Ville']
    for year, start, city, province, _, _, country, amount, currency in reader:
        if country != 'CA' or not city.strip():
            continue
        day = date.fromisoformat(start)
        assert day.day == 1 and str(day.year) == year and currency == 'CAD' and int(amount) > 0
        name = city.strip() + ', ' + province.strip()
        table.setdefault(year, {}).setdefault(name, {}).setdefault(day.month, []).append([int(amount),reader.line_num])
    return table


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig',newline='') as f:
        table = parse(f)
    assert len(table['2026']) == 285 and table['2026']['Halifax, NS'][7][0][0] == 225
    assert all(str(y) in table for y in range(2011, 2027))
    out = Path(__file__).resolve().parents[1] / 'web/hotel-rates.json'
    out.write_text(json.dumps(table,ensure_ascii=False,separators=(',',':'))+'\n')
    print(len(table), 'editions', sum(len(t) for t in table.values()), 'city-years')
