import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shaman} from '../src/shaman.ts'

const player = {id:1, subType:'Shaman', specName:'Restoration'}
function kill(id, role='healers', spec='Restoration') {
  return {
    report_code:'sample', actors:[player], player_specs:{1:spec}, builds:{1:{role}},
    fight:{fight_id:id, friendly_players:[1], encounter_id:2, difficulty:3,
      start_time_ms:5000, duration_ms:4000, kill:true},
    tables:{healing:{data:{entries:[{id:1,total:300,overheal:100}]}}}, events:{},
  }
}
const totem = (at,kind) => [at,kind,'1','1','Sample','Mana Spring Totem']
const data = {players:[{id:'1',className:'Shaman'}], incomplete:[], events:[
  totem(3000,'lose'), totem(100,'gain'), totem(500,'renew'),
  [10,'cast','1','1','Sample','Chain Heal'], [20,'cast','2','1','Sample','Chain Heal'],
  totem(5000,'gain'), totem(-1,'gain'),
]}

test('Shaman effective share compares only unique matching healer kills',()=>{
  const refs = [kill(1),kill(1),kill(2),kill(3),kill(4,'dps'),kill(5,'healers','Elemental')]
  const review = shaman(data,player,'healers',kill(6),refs)
  assert.equal(review.efficiency,75)
  assert.equal(review.mean,75)
  assert.equal(review.samples,3)
  assert.equal(shaman(data,player,'dps',kill(6),refs).samples,0)
  const partial = kill(6)
  delete partial.tables.healing.data.entries[0].overheal
  assert.equal(shaman(data,player,'healers',partial,refs.slice(0,3)).efficiency,null)
  assert.equal(shaman(data,player,'healers',partial,refs.slice(0,3)).mean,null)
})

test('Shaman totems need complete paired events and a roster match',()=>{
  const inspect = review => shaman(review,player,'healers',kill(1),[])
  assert.equal(inspect(data).casts.length,1)
  assert.equal(inspect(data).totems[0].covered,2900)
  assert.equal(inspect({...data,incomplete:['buffs']}).totems[0].covered,null)
  assert.equal(inspect({...data,events:data.events.slice(1)}).totems[0].covered,null)
  assert.equal(inspect({...data,players:[]}),null)
  const pull = kill(1)
  pull.fight.friendly_players = []
  assert.equal(shaman(data,player,'healers',pull,[]),null)
})

test('Shaman interrupts use report timestamps and preserve missing or partial history',()=>{
  const pull = kill(1)
  assert.equal(shaman(data,player,'healers',pull,[]).interrupts,null)
  const event = {sourceID:1,timestamp:5001,type:'interrupt'}
  pull.events.interrupts = {nextPageTimestamp:7000,data:[event,{...event,type:'cast'},
    {...event,sourceID:2},{...event,timestamp:4999},{...event,timestamp:9001}]}
  const review = shaman(data,player,'healers',pull,[])
  assert.deepEqual(review.interrupts,[event])
  assert.equal(review.partial,true)
  pull.events.interrupts = {data:[null,event]}
  assert.equal(shaman(data,player,'healers',pull,[]).partial,true)
})

test('Totem casts and other sources cannot complete gaps across recipients or spells',()=>{
  const events = [null,totem(0,'cast'),totem(0,'gain'),[300,'lose','2','1','Sample','Mana Spring Totem'],
    [400,'lose','1','2','Other','Mana Spring Totem'],[500,'lose','1','1','Sample','Windfury Totem'],
    [600,'cast','1','1','Sample','Earth Shock'],totem(600,'renew')]
  const players = [...data.players,{id:'2',className:'Shaman'}]
  const review = shaman({...data,players,events},player,'healers',kill(1),[])
  assert.deepEqual(review.drops,[events[1]])
  assert.deepEqual(review.totems.map(t=>t.covered),[null,null,null])
  assert.equal(review.interrupts,null)
  const tied = [totem(100,'gain'),totem(100,'lose')]
  assert.equal(shaman({...data,events:tied},player,'healers',kill(1),[]).totems[0].covered,null)
})
