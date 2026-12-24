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
  assert.equal(stay(book,'Saint Paul, AB','2020-01-01',1).total,null)
  assert.equal(stay(book,'Unknown','2026-01-01',1).total,null)
})
