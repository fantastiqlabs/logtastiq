import {test} from 'node:test'
import assert from 'node:assert/strict'
import {priest} from '../src/priest.ts'

const player = {id:1, subType:'Priest', specName:'Holy'}
function kill(id, role='healers', spec='Holy') {
  return {
    report_code:'sample', actors:[player], player_specs:{1:spec}, builds:{1:{role}},
    fight:{fight_id:id, friendly_players:[1], encounter_id:2, difficulty:3,
      start_time_ms:5000, duration_ms:4000, kill:true},
    tables:{healing:{data:{entries:[{id:1,total:300,overheal:100}]}}}, events:{},
  }
}
const shield = (at,kind) => [at,kind,'1','1','Sample','Power Word: Shield']
const data = {players:[{id:'1',className:'Priest'}], incomplete:[], events:[
  shield(3000,'lose'), shield(100,'gain'), shield(500,'renew'),
  [10,'cast','1','1','Sample','Renew'], [20,'cast','2','1','Sample','Renew'],
  shield(5000,'gain'), shield(-1,'gain'),
]}

test('Priest effective share compares only unique matching healer kills',()=>{
  const refs = [kill(1),kill(1),kill(2),kill(3),kill(4,'dps'),kill(5,'healers','Discipline')]
  const review = priest(data,player,'healers',kill(6),refs)
  assert.equal(review.efficiency,75)
  assert.equal(review.mean,75)
  assert.equal(review.samples,3)
  assert.equal(priest(data,player,'dps',kill(6),refs).samples,0)
  const partial = kill(6)
  delete partial.tables.healing.data.entries[0].overheal
  assert.equal(priest(data,player,'healers',partial,refs.slice(0,3)).efficiency,null)
  assert.equal(priest(data,player,'healers',partial,refs.slice(0,3)).mean,null)
})

test('Priest shields need complete paired events and a roster match',()=>{
  const inspect = review => priest(review,player,'healers',kill(1),[])
  assert.equal(inspect(data).casts.length,1)
  assert.equal(inspect(data).shields[0].covered,2900)
  const tied = [shield(100,'gain'),shield(100,'lose')]
  assert.equal(inspect({...data,events:tied}).shields[0].covered,null)
  assert.equal(inspect({...data,events:tied.reverse()}).shields[0].covered,null)
  assert.equal(inspect({...data,incomplete:['buffs']}).shields[0].covered,null)
  assert.equal(inspect({...data,events:data.events.slice(1)}).shields[0].covered,null)
  assert.equal(inspect({...data,players:[]}),null)
  const pull = kill(1)
  pull.fight.friendly_players = []
  assert.equal(priest(data,player,'healers',pull,[]),null)
})

test('Priest dispels use report timestamps and preserve missing or partial history',()=>{
  const pull = kill(1)
  assert.equal(priest(data,player,'healers',pull,[]).dispels,null)
  const event = {sourceID:1,timestamp:5001,type:'dispel'}
  pull.events.dispels = {nextPageTimestamp:7000,data:[event,{...event,type:'cast'},
    {...event,sourceID:2},{...event,timestamp:4999},{...event,timestamp:9001}]}
  const review = priest(data,player,'healers',pull,[])
  assert.deepEqual(review.dispels,[event])
  assert.equal(review.partial,true)
  pull.events.dispels = {data:[null,event]}
  assert.equal(priest(data,player,'healers',pull,[]).partial,true)
})
