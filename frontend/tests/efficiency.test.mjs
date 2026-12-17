import test from 'node:test'
import assert from 'node:assert/strict'
import {efficiency, potential, clock} from '../src/efficiency.ts'

const fight = (start,end,id=1,kill=false) => ({start_time_ms:start*1000,end_time_ms:end*1000,encounter_id:id,kill,name:'Boss'})
const night = (...fights) => efficiency({duration_ms:600000,fights})

test('unions overlaps, clips records and preserves the full report clock', () => {
  const r = night(fight(100,200),fight(-10,160,0),fight(190,250),fight(500,700,0),fight(80,20))
  assert.deepEqual([r.boss,r.trash,r.downtime],[150000,200000,250000])
  assert.equal(r.average,null)
  assert.ok(r.overlap)
})
test('only consecutive same-boss wipe retries qualify, including a final kill', () => {
  const r = night(fight(300,330,1,true),fight(0,30),fight(150,180),fight(350,390),fight(400,420,0),fight(440,450),fight(490,500,2))
  assert.deepEqual(r.gaps,[120000,120000])
  assert.equal(r.rows[0].wipes,4)
  assert.equal(r.wipes,120000)
  assert.equal(r.average,120000)
  assert.equal(potential([10000,...r.gaps],90),60000)
})
test('distinguishes no retries from instant resets and unknown outcomes', () => {
  assert.equal(night().average,null)
  assert.equal(night(fight(0,20,1,null),fight(40,60)).average,null)
  assert.equal(night(fight(0,10),fight(10,40)).average,0)
  assert.equal(clock(3661000),'1h 1m')
})
