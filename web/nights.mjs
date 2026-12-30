import {months} from './hotel-model.mjs'
import {monthPair,roundState,roundLink,nextRound,season} from './nights-model.mjs'

const panel = document.getElementById('nights')
const get = id => document.getElementById('nights-'+id)
const data = JSON.parse(get('data').textContent)
const {book,year} = data
const cash = n => '$'+n.toLocaleString('en-CA')
const source = 'https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/limitestarifhebergeville-accommratelimitcity/limitestarifhebergeville-accommratelimitcity.csv'
const selectCity = get('city'), selectMonth = get('month')
let current, stats

function label(tag,text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}
function room(city,trip,answer,max) {
  const {nights,date,total,bands} = trip
  const card = document.createElement(answer?'a':'div')
  card.className = 'night-card'
  card.append(label('b',nights+' nights'),label('span',trip.label))
  if (answer) {
    const chart = document.createElement('div')
    chart.className = 'night-rail'
    const bar = document.createElement('div')
    bar.style.width = (total/max*100)+'%'
    chart.append(bar)
    card.href='./?'+new URLSearchParams({city,arrival:date,nights})+'#hotels'
    card.title = 'See this stay on the hotel calendar'
    card.append(label('small',bands.map(b=>b.count+' × '+cash(b.amount)).join(' + ')),label('strong',cash(total)),chart)
    for (const band of bands) {
      const row = label('p',band.first+' · '+band.count+' × '+cash(band.amount)+' · ')
      const link = label('a','CSV row '+band.rows.map(r=>r[1]).join(' and '))
      link.href=source
      row.append(link)
      if (band.clarification) row.append(' '+band.clarification)
      get('rows').append(row)
    }
  } else {
    const keys = document.createElement('div')
    keys.className = 'night-keys'
    keys.setAttribute('aria-hidden','true')
    for(let i=0;i<nights;i++) keys.append(document.createElement('i'))
    card.append(keys)
  }
  return card
}
function choices(){
  stats = season(book,year)
  selectCity.replaceChildren(...stats.cities.map(c=>new Option(c,c)))
  selectMonth.replaceChildren(...months.slice(1).map((m,i)=>new Option(months[i]+' / '+m,i+2)))
  get('rarity').textContent = 'Only '+stats.upsets.length+' of '+stats.count.toLocaleString('en-CA')+
    ' city and month pairs give two nights a higher limit than three.'
}
function show(pair,answer,pick=null) {
  current = pair
  const {trips,city,month,gap} = pair
  panel.hidden = false
  get('place').textContent = city+' · '+year
  get('title').textContent = answer
    ? (gap===0?'Equal limits':gap>0?'Higher limit for 2 nights':'Higher limit for 3 nights')
    : 'Which stay had the higher federal hotel limit?'
  const verdict = pick === null ? '' : pick===pair.answer ? 'Correct! ' : 'Good try. '
  get('result').textContent = answer
    ? verdict+(gap===0?'Both stays total '+cash(trips[0].total)+'.':cash(Math.abs(gap))+' more for the '+(gap>0?'shorter':'longer')+' stay.')
    : 'Compare the total for each stay.'
  get('again').href=roundLink(data,false,pair)
  get('next').href=roundLink(data,false,nextRound(data,pair))
  get('picks').hidden = answer
  get('controls').hidden = get('again').hidden = !answer
  get('copy').textContent = answer?'Copy result':'Copy puzzle'
  get('manual').hidden = true
  get('rows').replaceChildren()
  const max = Math.max(...trips.map(t=>t.total))
  get('stays').replaceChildren(...trips.map(t=>room(city,t,answer,max)))
  if(answer) {
    if(!stats) choices()
    selectCity.value = city
    selectMonth.value = month
    for (const option of selectMonth.options) option.disabled = !monthPair(book,year,city,Number(option.value))
    get('find').hidden = !stats.upsets.length
  }
}
function turn(pair,pick=null) {
  history.replaceState(null,'',roundLink(data,true,pair))
  show(pair,true,pick)
  if(pick!==null){
    get('title').focus({preventScroll:true})
    window.scrollTo(0,0)
  }
}
function init(event){
  const state = roundState(data,location.hash)
  panel.hidden = !state
  if (!state) return
  get('notes').open = false
  show(state.pair,state.answer)
  if (event) get('title').focus({preventScroll:true})
  window.scrollTo(0,0)
}
Array.from(get('picks').children).forEach((btn,i)=>btn.onclick=()=>turn(current,i))
selectMonth.onchange = ()=>turn(monthPair(book,year,current.city,Number(selectMonth.value)))
selectCity.onchange = ()=>{
  const pair = monthPair(book,year,selectCity.value,current.month)
  if (pair) turn(pair)
  else {
    selectCity.value=current.city
    get('result').textContent='Rates unavailable for those dates. Try another month.'
  }
}
get('shift').onclick = ()=>{
  const available = [...selectMonth.options].filter(o=>!o.disabled).map(o=>Number(o.value))
  const next = available[(available.indexOf(current.month)+1)%available.length]
  turn(monthPair(book,year,current.city,next))
}
get('find').onclick = ()=>{
  const {upsets} = stats
  const i = upsets.findIndex(p=>p.city===current.city && p.month===current.month)
  turn(upsets[(i+1)%upsets.length])
}
get('copy').onclick = async ()=>{
  const href = new URL(location.hash,new URL('./',location.href)).href
  try {
    await navigator.clipboard.writeText(href)
    get('copy').textContent='Copied!'
  } catch {
    get('manual').hidden=false
    const field=get('manual').querySelector('input')
    field.value=href
    field.select()
  }
}
window.addEventListener('hashchange',init)
init()
