import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cursePlans, warlock} from '../src/warlock.ts'
import {blank} from '../src/planner.ts'

const players = [{id:'1',name:'One'}, {id:'2',name:'Two'}]
const agony = 'Curse of Agony'
const event = (at,kind,spell='Corruption',source='1',target='9') => [at,kind,source,target,'Enemy',spell]
const inspect = (events,incomplete=[]) => warlock({players,events,incomplete},'1',1000)

test('Life Tap timing is scoped to this player and pull, even with partial casts', () => {
  const result = inspect([event(100,'cast','Life Tap'),event(150,'cast','Life Tap','2'),
    event(200,'gain','Life Tap'),event(1200,'cast','Life Tap'),event(300,'cast',agony)],['casts'])
  assert.deepEqual(result.taps,[100])
  assert.equal(result.casts.length,1)
  assert.deepEqual(result.curses,[])
  assert.deepEqual(inspect([]).dots,[])
})

test('refresh preserves a single interval and same-name instances stay separate', () => {
  const result = inspect([event(600,'remove'),event(100,'apply'),event(200,'refresh'),
    event(250,'apply','Corruption','1','9.2'),event(300,'apply','Corruption','2')])
  assert.deepEqual(result.dots.map(r=>[r.target,r.percent]),[['9',50],['9.2',75]])
})

test('partial effects and unmatched transitions suppress uptime', () => {
  assert.equal(inspect([event(50,'apply')],['effects']).dots[0].percent,null)
  for (const kind of ['remove','refresh']) {
    assert.equal(inspect([event(50,kind)]).dots[0].percent,null)
  }
})

test('a second provider is a possible overwrite only on the same active curse and target', () => {
  const other = event(250,'apply',agony,'2')
  const open = event(100,'apply',agony)
  const result = inspect([open,other])
  assert.match(result.curses[0].evidence[1],/Two · apply · possible overwrite/)
  assert.equal(result.dots[0].percent,null)
  assert.equal(inspect([open,event(200,'remove',agony),other]).dots[0].percent,10)
  assert.equal(inspect([open,event(250,'apply',agony,'2','9.2')]).dots[0].percent,90)
})

test('curse assignments include backups and exclude ambiguous names and unrelated jobs', () => {
  const plan = {...blank,spell:'Corruption | '+agony,primary:'Two',backup:'One'}
  assert.deepEqual(cursePlans([plan,{...plan,job:'Healing'},{...plan,spell:'Fear'}],{players},'1'),[plan])
  assert.deepEqual(cursePlans([plan],{players:[...players,{id:'3',name:'One'}]},'1'),[])
})

test('switching curses while active flags possible replacement by the same player', () => {
  const result = inspect([event(100,'apply',agony),event(300,'apply','Curse of Doom')])
  assert.match(result.curses[0].evidence[1],/Curse of Doom · possible overwrite/)
  assert.equal(result.dots[0].percent,null)
})
