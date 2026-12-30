import {months,stay} from './hotel-model.mjs'

// Two nights starting on the first of the month versus the preceding three.
// Keep both stays inside the same annual file. Use UTC for calendar arithmetic.
export function monthPair(book, year, city, month) {
  if (!Number.isInteger(month) || month < 2 || month > 12 || !Object.hasOwn(book[year] || {},city)) return null
  const first = Date.UTC(year, month-1, 1)
  const trips = [2,3].map(nights=>{
    const start = new Date(first - (nights === 3 ? 3 : 0)*86400000)
    const date = start.toISOString().slice(0,10)
    const {total,bands} = stay(book,city,date,nights)
    const label = months[start.getUTCMonth()] + ' ' + start.getUTCDate() + '–' + (start.getUTCDate()+nights-1)
    return {nights,date,label,total,bands}
  })
  if (trips.some(t=>t.total === null)) return null
  const gap = trips[0].total - trips[1].total
  return {city,month,trips,gap,answer:gap>0?0:gap<0?1:2}
}

export function season(book, year) {
  const cities = Object.keys(book[year]).sort((a,b)=>a.localeCompare(b,'en-CA'))
  const upsets = []
  let count = 0
  for (const city of cities) {
    for (let month=2;month<=12;month++){
      const pair = monthPair(book,year,city,month)
      if (!pair) continue
      count++
      if (pair.gap>0) upsets.push(pair)
    }
  }
  return {cities,count,upsets}
}

export function nextRound(data,pair) {
  const rounds = [[data.city,data.month],...data.more]
  const index = rounds.findIndex(([city,month])=>pair.city===city && pair.month===month)
  const [city,month] = rounds[(index+1)%rounds.length]
  return {city,month}
}

export function roundState(data,hash) {
  const q = new URLSearchParams(hash.replace(/^#/,''))
  if (q.get('nights')!==data.id) return null
  const {book,year,city,month} = data
  const answer = q.get('view')==='answer'
  const pair = monthPair(book,year,q.get('city'),Number(q.get('month')))
  return {answer,pair:pair || monthPair(book,year,city,month)}
}

export function roundLink(data,answer,pair) {
  const q = new URLSearchParams({nights:data.id,view:answer?'answer':'play'})
  if (pair.city!==data.city || pair.month!==data.month) {
    q.set('city',pair.city)
    q.set('month',pair.month)
  }
  return '#'+q
}
