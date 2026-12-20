import test from 'node:test'
import assert from 'node:assert/strict'
import { rogue } from '../src/rogue.ts'

const event = (at,kind,spell='Deadly Poison',target='9',source='1') => [at,kind,source,target,'Boss',spell]
const events = [event(100,'apply'),event(500,'refresh'),event(900,'remove')]
const data = {players:[{id:'1',className:'Rogue'}],events,incomplete:[]}

test('poison intervals separate instances and spells and include refresh time', () => {
  const rows = [...events,event(200,'apply','Wound Poison'),event(600,'remove','Wound Poison'),
    event(300,'apply','Deadly Poison','9.2')].reverse()
  const result = rogue({...data,events:rows},'1',1000)
  assert.deepEqual(result.poisons.map(p => p.covered),[800,400,null])
})

test('partial, ambiguous and shared poison events withhold coverage', () => {
  for (const rows of [events.slice(1),events.slice(0,2),[...events,events[0]],
    [...events,event(250,'refresh','Deadly Poison','9','2')]]) {
    assert.equal(rogue({...data,events:rows},'1',1000).poisons[0].covered,null)
  }
  assert.equal(rogue({...data,incomplete:['effects']},'1',1000).poisons[0].covered,null)
})

test('finishers and point snapshots stay independent within the pull and roster', () => {
  const cast = event(0,'cast','Eviscerate')
  const review = {...data,events:[cast,event(1,'cast','Eviscerate','9','2'),event(2,'cast','Kick'),
    event(3,'apply','Rupture'),event(1001,'cast','Envenom')]}
  const sample = {at:0,id:'1',amount:0,spell:'Eviscerate'}
  const replay = {combo:[sample,{...sample,at:-1},{...sample,id:'2'}]}
  assert.deepEqual(rogue(review,'1',1000,replay),{finishers:[cast],poisons:[],combo:[sample]})
  assert.deepEqual(rogue(review,'1',1000).combo,[])
  assert.deepEqual(rogue(review,'2',1000,replay),{finishers:[],poisons:[],combo:[]})
})
