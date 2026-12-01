import test from 'node:test'
import assert from 'node:assert/strict'
import {recordURL, search, totals} from '../web/model.mjs'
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
