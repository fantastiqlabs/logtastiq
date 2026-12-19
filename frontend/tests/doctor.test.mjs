import assert from 'node:assert/strict'
import test from 'node:test'
import {diagnose} from '../src/doctor.ts'

const fight={friendly_players:[1],kill:true,encounter_id:9,difficulty:3,name:'Azgalor',fight_id:1,
  start_time_ms:1000,end_time_ms:101000,duration_ms:100000}
const player={id:1,name:'One',subType:'Hunter',specName:'Marksman',potionUses:0}
const damage=total=>({data:{entries:[{id:1,type:'Hunter',total}]}})
const pull={fight,tables:{damage:damage(5000),damage_taken:{data:{entries:[{id:1,total:700,abilities:[{name:'Rain of Fire',total:700}]}]}}},
  events:{deaths:{data:[{targetID:1,timestamp:2000,killingAbilityGameID:42}]}},abilities:[{gameID:42,name:'Fire'}],
  player_details:{data:{playerDetails:{dps:[player]}}}}
const refs=[60,80,100].map(t=>({fight:{...fight,duration_ms:t*1000},tables:{damage:damage(100*t)},report_code:String(t),
  builds:{1:{role:'dps'}},player_specs:{1:'Marksman'}}))
test('only unique confirmed kills count and faster time is better',()=>{
  const r=diagnose('mine',pull,[player],[...refs,refs[0],{...refs[0],report_code:'mine'},
    {...refs[1],report_code:'wipe',fight:{...fight,kill:false}}],80)
  assert.equal(r.n,3)
  assert.equal(r.mean,80)
  assert.equal(r.goal,68)
  assert.equal(r.rows[0].relative,-50)
  assert.deepEqual(r.priorities.map(x=>x.view),['practice','practice','rotations'])
  assert.match(r.priorities[0].detail,/1.0s · Fire/)
  assert.equal(r.priorities[2].id,1)
})
test('wipes and partial event histories do not produce kill targets or first deaths',()=>{
  const r=diagnose('mine',{...pull,fight:{...fight,kill:false},events:{deaths:{...pull.events.deaths,nextPageTimestamp:9000}}},[player],refs,80)
  assert.equal(r.n,0)
  assert.equal(r.goal,null)
  assert.equal(r.stats.deaths,null)
  assert.equal(r.rows[0].goal,null)
  assert.equal(r.priorities[0].title,'Check positioning')
})
