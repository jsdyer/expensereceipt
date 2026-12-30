import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stay} from '../web/hotel-model.mjs'
const book=JSON.parse(readFileSync('web/hotel-rates.json'))
test('Split a stay at a seasonal change or year end without carrying across editions',()=>{
  assert.equal(stay(book,'Halifax, NS','2026-06-30',3).total,667)
  assert.equal(stay(book,'Halifax, NS','2026-12-31',2).total,null)
  assert.equal(stay(book,'Halifax, NS','2026-02-29',1),null)
  assert.equal(stay(book,'Halifax, NS','2026-06-30',32),null)
  assert.equal(stay(book,'Unknown','2026-01-01',1).total,null)
})
test('Saint Paul uses the confirmed limit across both editions and keeps both CSV rows',()=>{
  const city='Saint Paul, AB'
  const trip=stay(book,city,'2020-12-31',3)
  assert.equal(trip.total,420)
  assert.deepEqual(trip.bands.map(b=>b.count),[1,2])
  for (const band of trip.bands) {
    assert.equal(band.amount,140)
    assert.deepEqual(band.rows,book[band.start.slice(0,4)][city][1])
    assert.match(band.clarification,/PSPC/)
  }
  assert.equal(stay(book,city,'2021-12-31',2).total,277)
})
test('Only the two confirmed Saint Paul entries qualify, regardless of CSV order',()=>{
  const city='Saint Paul, AB'
  const lookup=(values,place=city,date='2020-01-01')=>{
    const rows=values.map((n,i)=>[n,i+1])
    const sample={[date.slice(0,4)]:{[place]:{[+date.slice(5,7)]:rows}}}
    return stay(sample,place,date,1).total
  }
  assert.equal(lookup([137,140]),140)
  assert.equal(lookup([137,140],'Saint Paul, QC'),null)
  assert.equal(lookup([137,140],city,'2022-01-01'),null)
  assert.equal(lookup([137,140],city,'2020-07-01'),null)
  assert.equal(lookup([135,140]),null)
  assert.equal(lookup([137,140,142]),null)
  assert.equal(lookup([137]),137)
})
