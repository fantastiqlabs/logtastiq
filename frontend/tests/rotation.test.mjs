import assert from 'node:assert/strict'
import test from 'node:test'
import {opportunities, medianRate} from '../src/rotation.ts'

test('cooldown availability carries into a phase, with exclusive end', () => {
  assert.deepEqual(opportunities([2000,12000],5000,22000,10000), {uses:1,possible:1,conflicts:false,ready:null})
  assert.equal(opportunities([2000],5000,9000,10000).possible,0)
  assert.equal(opportunities([],0,60000,30000).possible,2)
  assert.equal(opportunities([0,4000],0,12000,5000).conflicts,true)
  assert.equal(opportunities([],8000,4000,1000),null)
})
test('ranked medians include zero casts and normalize per minute', () => {
  const peers = [{duration:30000,casts:[[2000,'A']]},{duration:60000,casts:[[4000,'B']]}]
  assert.equal(medianRate(peers,'A'),1)
  assert.equal(medianRate(peers,'B'),0.5)
  assert.equal(medianRate([],'B'),null)
})
