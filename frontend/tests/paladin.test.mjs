import test from 'node:test'
import assert from 'node:assert/strict'
import { paladin } from '../src/paladin.ts'

const row = (at,kind,spell='Judgement of Light',source='1',target='9') =>
  [at,kind,source,target,'Boss',spell]
const players = [{id:'1',name:'A',className:'Paladin'},{id:'2',name:'B',className:'Priest'}]
const run = (events,incomplete=[],id='1') => paladin({players,events,incomplete},id,10000)

test('Paladin scopes casts and blessing buffs to the player and pull',()=>{
  const events = [row(10000,'cast','Divine Shield'),row(0,'cast','Blessing of Protection'),
    row(45,'gain','Greater Blessing of Might'),row(50,'renew','Greater Blessing of Might'),
    row(55,'lose','Greater Blessing of Might'),row(50,'cast','Judgement'),
    row(10001,'cast','Lay on Hands'),row(-1,'cast','Holy Shield'),row(NaN,'cast','Holy Shield'),
    row(2,'cast','Divine Shield','2'),row(1,'cast','Swift Judgement'),null,[0,'cast','1']]
  const result = run(events)
  assert.deepEqual(result.cooldowns,[events[1],events[0]])
  assert.deepEqual(result.blessings,events.slice(1,5))
  assert.deepEqual(result.judgements,[events[5]])
  assert.deepEqual(result.targets,[])
  for (const id of ['2','3']) assert.deepEqual(run(events,[],id),run([]))
})

test('Judgement pairs by spell and target instance across refreshes',()=>{
  const result = run([row(6000,'remove'),row(2000,'apply'),row(3500,'refresh'),
    row(0,'apply','Judgement of Wisdom'),row(10000,'remove','Judgement of Wisdom'),
    row(300,'apply',undefined,'1','9.2')])
  assert.deepEqual(result.targets.map(t=>t.covered),[10000,null,4000])
})

test('Partial, shared and ambiguous Judgements withhold coverage',()=>{
  const pair = [row(1,'apply'),row(3,'remove')]
  assert.equal(run(pair,['effects']).targets[0].covered,null)
  for (const extra of [row(2,'apply'),row(2,'refresh',undefined,'4'),row(4,'remove')])
    assert.equal(run([...pair,extra]).targets[0].covered,null)
  assert.equal(run([pair[1]]).targets[0].covered,null)
  assert.deepEqual(run([row(2,'apply',undefined,'1','')]).targets,[])
})
