import assert from 'node:assert/strict'
import test from 'node:test'
import { druid } from '../src/druid.ts'
import { logLink } from '../src/log-link.ts'

const event = (at,kind,spell='Rejuvenation',source='1',target='2') => [at,kind,source,target,'Recipient',spell]
const inspect = (events,incomplete=[]) => druid({players:[{id:'1'},{id:'2'}],events,incomplete},'1',10000)

test('HoTs are paired by provider, recipient and spell without double counting refreshes',()=>{
  const events = [event(0,'gain'),event(1000,'renew'),event(3000,'lose'),event(4000,'gain'),
    event(5000,'lose'),event(2000,'lose','Rejuvenation',''),event(100,'gain','Lifebloom'),
    event(200,'gain','Rejuvenation','1','1'),event(1000,'gain','Wild Growth','1','3')]
  const {hots} = inspect(events)
  assert.deepEqual(hots.map(h=>h.covered),[4000,null,null])
  assert.equal(hots[0].applications,1)
  assert.equal(hots[0].refreshes,1)
  assert.equal(inspect(events,['buffs']).hots[0].covered,null)
  assert.equal(inspect([event(0,'gain'),event(50,'gain'),event(100,'lose')]).hots[0].covered,null)
})

test('only personal form and utility casts and received Mana Tide are included',()=>{
  assert.deepEqual(inspect([]),{forms:[],hots:[],utility:[],tide:[]})
  const {forms,utility,tide} = inspect([event(1,'cast','Cat Form'),event(2,'cast','Moonfire'),
    event(3,'cast','Bear Form','2'),event(4,'cast','Tranquility'),event(5,'cast','Innervate'),
    event(6,'gain','Mana Tide Totem','2','1'),event(7,'gain','Mana Tide'),event(10001,'cast','Bear Form')])
  assert.deepEqual(forms.map(e=>e[5]),['Cat Form'])
  assert.deepEqual(utility.map(e=>e[5]),['Tranquility','Innervate'])
  assert.equal(tide.length,1)
  assert.match(logLink({site:'forever',code:'abc',fight:2,source:'2',tab:'buffs',atMs:1500}),/type=buffs&source=2&start=500&end=2500/)
})
