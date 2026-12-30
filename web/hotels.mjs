import {months,reference,stay} from './hotel-model.mjs'
const node = id => document.getElementById('h-'+id)
const panel = document.getElementById('hotels')
const day=node('day'),city=node('city'),year=node('year'),nights=node('nights')
const format = n => '$'+n.toLocaleString('en-CA')
const pad = n => String(n).padStart(2,'0')
const date = (y,m,d=1) => y+'-'+pad(m)+'-'+pad(d)
let book, loading

function populate(preferred) {
  const names = Object.keys(book[year.value]).sort((a,b)=>a.localeCompare(b,'en-CA'))
  city.replaceChildren(...names.map(k => new Option(k,k)))
  city.value = names.includes(preferred)?preferred:''
}
function update() {
  const iso=day.value
  const trip=city.value && year.value===iso.slice(0,4) && day.validity.valid && stay(book,city.value,iso,nights.valueAsNumber)
  const ticket=node('bands'),sum=node('sum'),grid=node('calendar'),share=node('link')
  share.hidden=!trip
  grid.replaceChildren()
  node('range').textContent=''
  sum.textContent='—'
  if(!trip) {
    ticket.textContent=city.value?'Choose a date in the selected year and enter 1 to 31 nights.':'Choose a city listed for this year.'
    return
  }
  const start=+iso.slice(5,7)
  const rates=months.map((_,i)=>reference(book,city.value,date(year.value,i+1)).amount)
  const high=Math.max(...rates),low=Math.min(...rates.filter(x=>x!==null))
  months.forEach((m,i)=>{
    const button=document.createElement('button')
    button.type='button'
    const amount=rates[i]
    button.setAttribute('aria-pressed',String(i===start-1))
    for(const v of [amount===null?'See rows':format(amount),m]){
      const label=document.createElement('span')
      label.textContent=v
      button.append(label)
    }
    button.style.setProperty('--rise',amount===null?'0%':amount/high*100+'%')
    button.onclick=()=>{
      day.value=date(year.value,i+1)
      update()
      grid.children[i].focus({preventScroll:true})
    }
    grid.append(button)
  })
  ticket.replaceChildren()
  sum.textContent=trip.total===null?'—':format(trip.total)
  for(const band of trip.bands){
    const p=document.createElement('p')
    const source=document.createElement('a')
    source.href='https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/limitestarifhebergeville-accommratelimitcity/limitestarifhebergeville-accommratelimitcity.csv'
    source.textContent='CSV '+(band.rows.length>1?'rows ':'row ')+band.rows.map(r=>r[1]).join(' and ')
    p.textContent=band.first+' · '+(band.amount!==null?band.count+' × '+format(band.amount)+' = '+format(band.count*band.amount):band.rows.length?'Conflicting guides of '+band.rows.map(r=>format(r[0])).join(' and '):'No published rate in this edition.')
    if(band.start) p.append(' · From '+band.start+' · ',source)
    ticket.append(p)
  }
  for (const note of new Set(trip.bands.map(b=>b.clarification).filter(Boolean))) {
    const p=document.createElement('p')
    p.textContent=note
    ticket.append(p)
  }
  node('range').textContent=city.value+' · '+year.value+' · '+(rates.includes(null)?'Some months have no single rate.':high===low?'Same rate all year.':format(high-low)+' between the lowest and highest nightly guides.')+' Local taxes and service charges excluded. A trip disclosure alone cannot show compliance.'
  share.href='./?'+new URLSearchParams({city:city.value,arrival:iso,nights:nights.value})+'#hotels'
}
function choose(place,iso,count) {
  if (!(iso?.slice(0,4) in book) || !stay({},'',iso,1)) iso='2026-06-30'
  year.value=iso.slice(0,4)
  day.value=iso
  nights.value=count>=1 && count<=31 && Number.isInteger(+count)?count:3
  populate(place)
  update()
}
async function init() {
  if(!book){
    const reply=await fetch('./hotel-rates.json')
    if(!reply.ok) throw Error()
    book=await reply.json()
    const years=Object.keys(book).sort()
    day.min=years[0]+'-01-01'
    day.max=years.at(-1)+'-12-31'
    for(const y of years.reverse()) year.add(new Option(y,y))
    year.onchange=()=>{
      const md=day.value.slice(5)||'01-01'
      day.value=year.value+'-'+md
      if(!day.value) day.value=year.value+'-02-28'
      populate(city.value)
      update()
    }
    day.onchange=()=>{
      if (book[day.value.slice(0,4)] && year.value!==day.value.slice(0,4)) {
        year.value=day.value.slice(0,4)
        populate(city.value)
      }
      update()
    }
    city.onchange=nights.oninput=update
    panel.querySelectorAll('[data-example]').forEach((b,i)=>b.onclick=()=>choose(b.dataset.example,['2026-06-30','2026-07-01','2026-01-01'][i],3))
    const q=new URLSearchParams(location.search)
    choose(q.get('city')||'Halifax, NS',q.get('arrival'),q.get('nights'))
  }
}
function ensure(){
  return loading??=init().catch(()=>{loading=null;node('bands').textContent='Unable to load rates. Reopen to retry or use the official lookup below.'})
}
panel.ontoggle=()=>{if(panel.open)ensure()}
function jump(){
  if(location.hash==='#hotels'){
    panel.open=true
    panel.scrollIntoView()
  }
}
window.addEventListener('hashchange',jump)
jump()
export function checkTrip(row){
  const button=document.createElement('button')
  button.type='button'
  button.textContent='Check the hotel guide for this date ↑'
  button.onclick=async()=>{
    panel.open=true
    await ensure()
    if(book){
      const names=Object.keys(book[row.start.slice(0,4)]||{})
      const name=names.find(k=>k.toLowerCase()===row.place?.trim().toLowerCase())
      choose(name,row.start,1)
      panel.scrollIntoView()
      city.focus({preventScroll:true})
    }
  }
  return button
}
