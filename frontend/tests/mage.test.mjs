import test from 'node:test'
import assert from 'node:assert/strict'
import { mage } from '../src/mage.ts'

const cast = (at,spell) => [at,'cast','1','3','Boss',spell]
const review = {
  players:[{id:'1',name:'A',className:'Mage'}], incomplete:[],
  events:[cast(3000,'Fireball'),cast(2000,'Arcane Power'),cast(1000,'Fireball'),cast(2400,'Evocation'),
    [0,'gain','2','1','A','Heroism'],[2000,'gain','2','4','B','Bloodlust'],
    [500,'gain','2','1','A','Bloodlust'],[2500,'gain','2','1','A','Heroism'],
    [2000,'cast','4','3','Boss','Fireball'],cast(-1,'Fireball'),cast(4000,'Fireball')]
}

test('Mage counts only own casts, with ordered evidence and nearest targeted gain', () => {
  const result = mage(review,'1',3000)
  assert.equal(result.count,4)
  assert.deepEqual(result.mix[0],{spell:'Fireball',times:[1000,3000]})
  assert.equal(result.cooldowns[0].offset,-500)
  assert.equal(result.restores[0][0],2400)
})

test('Mana retains zero and excludes missing, invalid, foreign and out-of-pull samples', () => {
  const replay = {samples:[0,null,101,-1,70].map((mana,at) => ({mana,at,id:'1'}))
    .concat([{id:'2',at:1,mana:20},{id:'1',at:3100,mana:5}])}
  assert.deepEqual(mage(review,'1',3000,replay).mana.map(s => s.mana),[0,70])
  assert.equal(mage(review,'2',3000,replay).mana.length,0)
  assert.equal(mage(review,'1',3000).mana.length,0)
})

test('Partial streams preserve observations without claiming cooldown alignment', () => {
  for (const stream of ['casts','buffs']) {
    const result = mage({...review,incomplete:[stream]},'1',3000)
    assert.equal(result.cooldowns[0].offset,null)
    assert.equal(result.partial,stream === 'casts')
  }
})

test('Snapshot alone gives no alignment and simultaneous gains have zero offset', () => {
  const events = [cast(2000,'Combustion'),[0,'gain','2','1','A','Bloodlust']]
  assert.equal(mage({...review,events},'1',3000).cooldowns[0].offset,null)
  events.push([2000,'gain','2','1','A','Bloodlust'])
  assert.equal(mage({...review,events},'1',3000).cooldowns[0].offset,0)
  assert.equal(mage({...review,events:[]},'1',3000).count,0)
})
