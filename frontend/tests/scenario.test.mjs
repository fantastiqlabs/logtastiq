import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,resetGap,raidRate} from '../src/scenario.ts'

const fight = {fight_id:1,friendly_players:[1],encounter_id:7,difficulty:3,kill:true,duration_ms:2000,start_time_ms:0,end_time_ms:2000}
const pull = {fight,events:{},tables:{damage:{data:{entries:[{id:1,total:100},{id:9,total:999}]}}}}

test('sample counts each other matched report once and only uses roster damage',()=>{
  const peer = {...pull,report_code:'peer'}
  assert.deepEqual(sample('self',pull,[peer,{...peer,fight:{...fight,fight_id:2}},
    {...peer,report_code:'self'}, {...peer,report_code:'wipe',fight:{...fight,kill:false}},
    {...peer,report_code:'other',fight:{...fight,difficulty:1}}]),{peer:50})
  assert.equal(raidRate({...pull,fight:{...fight,friendly_players:[1,1]}}),0)
  assert.equal(raidRate({...pull,tables:{damage:{data:{...pull.tables.damage.data,nextPageTimestamp:10}}}}),0)
  assert.equal(raidRate({...pull,tables:{damage:{data:{entries:Array(2).fill({id:1,total:100})}}}}),0)
})

test('only the adjacent retry counts, never an intervening fight or overlapping pull',()=>{
  const wipe = {...fight,kill:false}
  const next = {...fight,fight_id:2,start_time_ms:62000,end_time_ms:64000}
  assert.equal(resetGap(wipe,[next,wipe]),60)
  assert.equal(resetGap(fight,[next]),null)
  assert.equal(resetGap(wipe,[]),null)
  assert.equal(resetGap(wipe,[next,{...next,start_time_ms:3000,encounter_id:4}]),null)
  assert.equal(resetGap(wipe,[{...next,start_time_ms:1000}]),null)
})
