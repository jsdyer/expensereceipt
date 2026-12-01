import {money, recordURL, search, totals} from './model.mjs'
const byId = id => document.getElementById(id)
const kind = byId('kind'), year = byId('year'), org = byId('org'), query = byId('query'), sort = byId('sort')
const list = byId('list'), more = byId('more'), status = byId('status')
const fmt = value => value.toLocaleString('en-CA')
const initial = new URLSearchParams(location.search)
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
    line('Dates', row.end && row.end !== row.start ? row.start + ' to ' + row.end : row.start)
    line('Role', row.role)
    line('Location', row.place)
    if (row.components) {
      const labels = ['Airfare', 'Other transport', 'Lodging', 'Meals', 'Other expenses']
      line('Reported breakdown', labels.map((label, i) => label + ' ' + money(row.components[i])).join(' · '))
    } else {
      line('Vendor', row.vendors)
      line('Attendees', 'Employees ' + (row.attendees[0] || 'unreported') + ' · guests ' + (row.attendees[1] || 'unreported'))
    }
    line('Publisher’s note', row.note)
    const source = el('a', 'Official disclosure · ' + row.ref)
    source.href = recordURL(kind.value, row)
    disclosure.append(source)
    list.append(disclosure)
  }
  shown += batch.length
  more.hidden = shown >= filtered.length
}

function render() {
  if (!loaded) return
  filtered = search(rows, {org: org.value, query: query.value, sort: sort.value}, index.orgs)
  list.replaceChildren()
  shown = 0
  if (!filtered.length) status.textContent = 'No matching disclosures. Try another name, year or institution.'
  else {
    const total = totals(filtered)
    status.textContent = fmt(filtered.length) + ' matching records · ' + (total.priced ? money(total.cents) + ' CAD in reported totals' : 'No amounts reported') +
      (total.priced !== filtered.length ? ' · ' + fmt(filtered.length - total.priced) + ' without a reported total' : '')
  }
  appendPage()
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
  query.value = initial.get('q') || ''
  kind.addEventListener('change', () => { years(year.value); load() })
  year.addEventListener('change', load)
  org.addEventListener('change', render)
  query.addEventListener('input', render)
  sort.addEventListener('change', render)
  more.addEventListener('click', appendPage)
  await load()
}
start().catch(() => { status.textContent = 'The disclosure index could not load. Reload to retry, or open a saved expense summary below.' })
