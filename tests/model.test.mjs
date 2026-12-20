import test from 'node:test'
import assert from 'node:assert/strict'
import {endBeforeStart, recordURL, search, totals} from '../web/model.mjs'
const rows = [
  {org:'df',ref:'V/99',start:'2025-02-02',name:'René Dufour',purpose:'Meeting',place:'Québec',role:'Minister',cents:-250},
  {org:'ag',ref:'N-1',start:'2025-01-15',name:'Emily Wu',purpose:'Inspection',place:'Halifax',cents:null},
  {org:'ag',ref:'N-2',start:'2025-01-10',name:'Émilie Lu',purpose:'Site visit',place:'Halifax',cents:0}
]
const orgs = {ag:'New department',df:'Federal affairs'}
test('search handles accents, multi-word input, institution restrictions and new departments', () => {
  assert.deepEqual(search(rows,{query:'quebec Rene',org:'df',sort:'date'},orgs),[rows[0]])
  assert.deepEqual(search(rows,{query:'department Halifax',org:'ag',sort:'amount'},orgs),[rows[2],rows[1]])
  assert.equal(search(rows,{query:'Federal',org:'ag',sort:'date'},orgs).length,0)
})
test('null is excluded, zeros and negative credits contribute, official reference encoded', () => {
  assert.deepEqual(totals(rows),{cents:-250,priced:2})
  assert.equal(recordURL('travel',rows[0]),'https://search.open.canada.ca/travel/record/df,V%2F99')
})

test('flag reversed calendar dates without reordering or inferring missing dates', () => {
  const dates = Object.freeze({start:'2025-01-02', end:'2024-12-31'})
  assert.equal(endBeforeStart(dates), true)
  assert.equal(endBeforeStart({start:'2024-03-01', end:'2024-02-29'}), true)
  for (const end of [undefined, null, '', '2023-02-29', '2024-2-1', '2025-01-02', '2026-01-02']) {
    assert.equal(endBeforeStart({...dates, end}), false)
  }
  assert.equal(endBeforeStart({...dates, start:'2025-13-01'}), false)
})

test('reported amount choices respect whole-dollar boundaries, blanks and credits', () => {
  const under = {...rows[0], cents:99999}
  const match = {...rows[1], cents:100000}
  const above = {...rows[0], cents:125000}
  const sample = [...rows,under,match,above]
  const byAmount = (amount,query='')=>search(sample,{query,amount,sort:'amount'},orgs)
  assert.deepEqual(byAmount('1000'),[above,match])
  assert.deepEqual(byAmount('1000','Halifax'),[match])
  assert.deepEqual(byAmount('zero'),[rows[2]])
  assert.deepEqual(byAmount('credit'),[rows[0]])
  assert.deepEqual(byAmount('blank'),[rows[1]])
  assert.deepEqual(totals(byAmount('blank')),{cents:0,priced:0})
  assert.equal(byAmount('').length,sample.length)
})
