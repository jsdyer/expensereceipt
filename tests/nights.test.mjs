import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {monthPair,roundLink,roundState,nextRound,season} from '../web/nights-model.mjs'

const book = JSON.parse(readFileSync('web/hotel-rates.json'))
const data = {...JSON.parse(readFileSync('config.json')).challenge,book}
const play = '#nights=invermere&view=play'

test('Invermere straddles the June 1 increase and preserves the PSPC source rows',()=>{
  const {answer,pair} = roundState(data,play)
  assert.equal(answer,false)
  assert.equal(pair.answer,0)
  assert.equal(pair.gap,33)
  assert.deepEqual(pair.trips.map(t=>[t.date,t.label,t.nights,t.total,t.bands[0].rows]),[
    ['2026-06-01','Jun 1–2',2,408,[[204,34881]]],
    ['2026-05-29','May 29–31',3,375,[[125,34880]]]
  ])
  assert.equal(roundLink(data,true,pair),'#nights=invermere&view=answer')
  assert.equal(monthPair(book,2026,pair.city,7).gap,-204)
})

test('The 2026 table has only four reversals out of 3,135 valid comparisons',()=>{
  const {cities,count,upsets} = season(book,2026)
  assert.equal(cities.length,285)
  assert.equal(count,3135)
  assert.deepEqual(upsets.map(p=>[p.city,p.month,p.gap]),[
    ['Blairmore, AB',6,12],['Calabogie, ON',6,12],['Invermere, BC',6,33],['Sooke, BC',4,3]
  ])
})

test('Leap days, ties, conflicts and unsupported locations do not distort the denominator',()=>{
  const sample = {2024:{Lodge:{2:[[100,1]],3:[[150,2]],4:[[120,3],[170,4]]}}}
  const tied = monthPair(sample,2024,'Lodge',3)
  assert.equal(tied.answer,2)
  assert.equal(tied.trips[1].date,'2024-02-27')
  assert.equal(season(sample,2024).count,1)
  for (const n of [0,1,2,3.5,4,13]) assert.equal(monthPair(sample,2024,'Lodge',n),null)
  assert.equal(monthPair(sample,2024,'Bogus',3),null)
  assert.equal(roundState(data,'#hotels'),null)
  assert.equal(roundState(data,play+'&city=constructor&month=2').pair.city,data.city)
})

test('Both game modes restore any preset and the next button wraps after a new one',()=>{
  const extended = {...data,more:[...data.more,['Halifax, NS',7]]}
  let pair = roundState(data,play).pair
  const seen = new Set()
  for(let n=0;n<=extended.more.length;n++){
    for(const answer of [true,false]){
      const link = roundLink(extended,answer,pair)
      assert.deepEqual(roundState(extended,link),{answer,pair})
      seen.add(link)
    }
    const next = nextRound(extended,pair)
    pair = monthPair(book,data.year,next.city,next.month)
  }
  assert.equal(seen.size,(1+extended.more.length)*2)
  assert.equal(roundLink(extended,false,pair),play)
})
