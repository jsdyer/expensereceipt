const currency = new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD'})
export const money = cents => cents == null ? 'Amount unreported' : currency.format(cents / 100)
const fold = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function search(rows, {query, org, sort}, orgs) {
  const words = fold(query.trim()).split(/\s+/).filter(Boolean)
  const matches = rows.filter(row => {
    if (org && row.org !== org) return false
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
