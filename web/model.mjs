const currency = new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD'})
export const money = cents => cents == null ? 'Amount unreported' : currency.format(cents / 100)
const fold = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function endBeforeStart({start, end}) {
  return validDate(start) && validDate(end) && end < start
}

export function search(rows, {query, org, sort, amount = ''}, orgs) {
  const minimum = Number(amount) * 100
  const words = fold(query.trim()).split(/\s+/).filter(Boolean)
  const matches = rows.filter(row => {
    if (org && row.org !== org) return false
    if (amount === 'credit' && !(row.cents < 0)) return false
    if (amount === 'zero' && row.cents !== 0) return false
    if (amount === 'blank' && row.cents !== null) return false
    if (minimum > 0 && (row.cents === null || row.cents < minimum)) return false
    if (!words.length) return true
    const text = fold([row.ref, orgs[row.org], row.name, row.role, row.purpose, row.place, row.vendors || ''].join(' '))
    return words.every(word => text.includes(word))
  })
  if (sort === 'amount') {
    matches.sort((a, b) => (b.cents ?? -Infinity) - (a.cents ?? -Infinity))
  }
  return matches
}

export function totals(rows) {
  return rows.reduce((sum, row) => {
    if (row.cents !== null) {
      sum.cents += row.cents
      sum.priced += 1
    }
    return sum
  }, {cents: 0, priced: 0})
}

export function recordURL(kind, row) {
  return 'https://search.open.canada.ca/' + kind + '/record/' + encodeURIComponent(row.org) + ',' + encodeURIComponent(row.ref)
}
