import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewPulls } from '../src/survival.ts'

test('wipe openings are chronological and exclude kills, trash, and unfinished attempts', () => {
  const pulls = [false,true,null].map((kill,id) => ({id,kill,roster:[{id:1,name:'Sam'}]}))
  const rows = [0,1,2,3].flatMap(pull => [3000,1000,2000].map(time =>
    ({ pull, time, id:2, player:'Lin', ability:time===1000?'Fire':'Ice' })))
  const review = reviewPulls(pulls,rows)
  assert.deepEqual(review.openings,[['Fire',1]])
  assert.equal(review.players[0].survived,3)
  assert.deepEqual(review.players[1],{name:'Lin',pulls:3,survived:0,first:3,early:3,deaths:9})
})

import { orderDeaths } from '../src/survival.ts'
test('report sorting uses elapsed time across pulls and breaks ability ties chronologically', () => {
  const rows = [{ability:'Zap',elapsed:40,time:40},{ability:'Arc',elapsed:61,time:1},{ability:'Zap',elapsed:81,time:21}]
  for (const [order, expected] of Object.entries({first:[40,61,81],last:[81,61,40],az:[61,40,81],za:[40,81,61]})) {
    assert.deepEqual(orderDeaths(rows,order).map(d => d.elapsed),expected)
  }
})
