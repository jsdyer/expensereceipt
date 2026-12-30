import {checkTrip} from './hotels.mjs'
import {endBeforeStart, money, recordURL, search, totals} from './model.mjs?v=ticket'
const byId = id => document.getElementById(id)
const kind = byId('kind'), year = byId('year'), org = byId('org'), query = byId('query'), sort = byId('sort')
const amount = byId('amount')
const list = byId('list'), more = byId('more'), status = byId('status')
const fmt = value => value.toLocaleString('en-CA')
const initial = new URLSearchParams(location.search)
let openFirst = initial.get('open') === 'first'
let index, rows = [], filtered = [], loaded = false, version = 0, shown = 0

function el(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
async function get(path) {
  const response = await fetch(new URL('data/' + path, import.meta.url))
  if (!response.ok) throw new Error('Could not read disclosure file')
  return response
}
function appendPage() {
  const batch = filtered.slice(shown, shown + 30)
  for (const row of batch) {
    const disclosure = document.createElement('details')
    const summary = document.createElement('summary')
    summary.append(el('span', money(row.cents)), document.createTextNode(' · ' + (row.purpose || row.ref)),
      el('small', [row.start, row.name || 'Name unreported', index.orgs[row.org]].join(' · ')))
    disclosure.append(summary)
    const line = (label, value) => { if (value) disclosure.append(el('p', label + ' · ' + value)) }
    if (endBeforeStart(row)) {
      const warning = el('small', 'Check dates · The reported end date is before the start date.')
      warning.className = 'date-warning'
      summary.append(warning)
      line('Reported start', row.start)
      line('Reported end', row.end)
    } else {
      line('Dates', row.end && row.end !== row.start ? row.start + ' to ' + row.end : row.start)
    }
    line('Official', row.name)
    line('Role', row.role)
    line('Location', row.place)
    if (row.components) {
      const labels = ['Airfare', 'Other transport', 'Lodging', 'Meals', 'Other expenses']
      const breakdown = el('dl', '')
      breakdown.className = 'breakdown'
      const largest = Math.max(0, ...row.components)
      labels.forEach((label, i) => {
        const value = row.components[i]
        const cost = el('dd', money(value))
        if (value > 0) cost.style.setProperty('--share', (100 * value / largest) + '%')
        breakdown.append(el('dt', label), cost)
      })
      disclosure.append(el('strong','Reported trip costs (CAD)'), breakdown,
        el('small','Bars compare positive amounts with the largest item on this disclosure. The published total can differ from the sum of the items.'))
      if (+row.start?.slice(0,4)>=2011 && +row.start.slice(0,4)<=2026) disclosure.append(checkTrip(row))
    } else {
      line('Vendor', row.vendors)
      line('Attendees', 'Employees ' + (row.attendees[0] || 'unreported') + ' · guests ' + (row.attendees[1] || 'unreported'))
    }
    line('Publisher’s note', row.note)
    const source = el('a', 'Official disclosure · ' + row.ref)
    source.href = recordURL(kind.value, row)
    const permalink = el('a', 'Link to this disclosure in Expense Receipt')
    const params = new URLSearchParams({kind:kind.value, year:year.value, org:row.org, ref:row.ref, open:'first'})
    permalink.href = './?' + params + '#records'
    disclosure.append(source, el('br',''), permalink)
    list.append(disclosure)
  }
  shown += batch.length
  more.hidden = shown >= filtered.length
}

function render() {
  if (!loaded) return
  filtered = search(rows, {org: org.value, query: query.value, sort: sort.value, amount: amount.value}, index.orgs)
  if (openFirst && initial.has('ref')) filtered = filtered.filter(row => row.ref === initial.get('ref'))
  byId('records').textContent = [index.orgs[org.value] || 'All institutions', year.value, index.sources[kind.value].label].join(' · ')
  const file = index.sources[kind.value]
  const source = el('a', file.label + ' source file →')
  source.href = file.url
  byId('edition').replaceChildren(source, document.createTextNode(' · Updated ' + file.modified.slice(0,10) + '. Totals add the reported amounts for all matching disclosures, including credits. Several officials can report the same trip or event. Open a row for details.'))
  list.replaceChildren()
  shown = 0
  if (!filtered.length) status.textContent = 'No matching disclosures. Try a different search or reset the filters.'
  else {
    const total = totals(filtered)
    const count = fmt(filtered.length) + (filtered.length === 1 ? ' matching record' : ' matching records')
    const missing = filtered.length - total.priced
    const separator = el('span', ' · ')
    separator.className = 'separator'
    status.replaceChildren(el('span', count), separator,
      el('strong', total.priced ? money(total.cents) : 'No amounts reported'),
      el('span', (total.priced ? ' CAD in reported totals' : '') +
        (missing && total.priced ? ' · ' + fmt(missing) + ' without a reported total' : '')))
  }
  byId('result-total').textContent = status.textContent
  appendPage()
  if (openFirst) {
    const first = list.querySelector('details')
    if (first) first.open = true
    openFirst = false
    byId('records').focus({preventScroll:true})
    byId('records').scrollIntoView()
  }
}
function years(preferred) {
  const values = Object.keys(index.sources[kind.value].years).sort().reverse()
  year.replaceChildren(...values.map(y => new Option(y, y)))
  if (values.includes(preferred)) year.value = preferred
}
async function load() {
  const current = ++version
  loaded = false
  list.replaceChildren()
  more.hidden = true
  byId('records').textContent = 'Matching disclosures'
  byId('result-total').textContent = ''
  byId('edition').replaceChildren()
  status.textContent = 'Loading ' + year.value + ' ' + kind.value + ' disclosures…'
  try {
    const data = await get(kind.value + '-' + year.value + '.json.gz')
    const bytes = new Uint8Array(await data.arrayBuffer())
    const decoded = bytes[0] === 0x1f && bytes[1] === 0x8b
      ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
      : JSON.parse(new TextDecoder().decode(bytes))
    if (current !== version) return
    rows = decoded
    loaded = true
    render()
  } catch {
    if (current === version) status.textContent = 'This year could not be loaded. Reload to retry, or use the official source files below.'
  }
}
async function start() {
  index = await (await get('index.json')).json()
  if (Object.hasOwn(index.sources, initial.get('kind'))) kind.value = initial.get('kind')
  for (const [id, title] of Object.entries(index.orgs).sort((a, b) => a[1].localeCompare(b[1]))) org.add(new Option(title, id))
  if (Object.hasOwn(index.orgs, initial.get('org'))) org.value = initial.get('org')
  years(initial.get('year'))
  query.value = query.value || initial.get('ref') || initial.get('q') || ''
  if (initial.get('sort') === 'amount') sort.value = 'amount'
  function edited() {
    openFirst = false
    if (location.search) history.replaceState(null, '', location.pathname + location.hash)
  }
  for (const field of [kind, year, org, query, sort, amount]) field.addEventListener(field === query ? 'input' : 'change', edited)
  byId('reset').addEventListener('click', () => {
    edited()
    kind.value = 'travel'
    years()
    org.value = query.value = amount.value = ''
    sort.value = 'date'
    load()
    query.focus()
  })
  kind.addEventListener('change', () => { years(year.value); load() })
  year.addEventListener('change', load)
  org.addEventListener('change', render)
  query.addEventListener('input', render)
  sort.addEventListener('change', render)
  amount.addEventListener('change', render)
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && loaded) {
      event.preventDefault()
      byId('records').focus({preventScroll:true})
      byId('records').scrollIntoView()
    }
  })
  more.addEventListener('click', appendPage)
  await load()
}
function openExplorer() {
  start().catch(() => { status.textContent = 'The disclosure index could not load. Reload to retry, or open a saved expense summary below.' })
}
// Quiz visitors only need the small inline rate table. Hold off on the
// much larger annual archive until the search form is coming into view.
if (byId('nights')?.hidden === false && 'IntersectionObserver' in window && !openFirst) {
  const filters = byId('filters')
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) begin()
  }, {rootMargin:'120px'})
  function begin() {
    observer.disconnect()
    filters.removeEventListener('focusin', begin)
    openExplorer()
  }
  filters.addEventListener('focusin', begin)
  observer.observe(filters)
} else openExplorer()
