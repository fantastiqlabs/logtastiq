import assert from 'node:assert/strict'
import test from 'node:test'
import {opportunities, medianRate, sameSpec} from '../src/rotation.ts'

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

test('only confirmed matching specs contribute to cast rates', () => {
  const peers = [
    {spec:' Marksmanship ', duration:60000, casts:[[0,'Shot']]},
    {spec:'Survival', duration:60000, casts:[[0,'Shot'],[1,'Shot'],[2,'Shot']]},
    {spec:null, duration:60000, casts:[]},
  ]
  const rate = spec => medianRate(peers.filter(p => sameSpec(spec,p.spec)), 'Shot')
  assert.equal(rate('marksmanship'),1)
  assert.equal(rate('Survival'),3)
  assert.equal(rate('Beast Mastery'),null)
  for (const spec of [null, undefined, 'unknown', ' ', 'N/A', 'Unspecified']) {
    assert.equal(sameSpec(spec,spec),false)
    assert.equal(rate(spec),null)
  }
})
