import test from 'node:test'
import assert from 'node:assert/strict'
import { hunter } from '../src/hunter.ts'

const cast = (ms,spell,id='1') => [ms,'cast',id,'9','Target',spell]
const review = {
  players:[{id:'1',name:'A',className:'Hunter'}],
  events:[cast(7000,'Auto Shot'),cast(2000,'Multi-Shot'),cast(0,'Auto Shot'),
    cast(1500,'Auto Shot','2'),cast(3000,'Explosive Trap'),cast(8000,'Auto Shot')],
  incomplete:[],
  pets:[{id:'3',owner:'1',name:'Cat',casts:[0,4200,10000,11000]},
    {id:'4',owner:'2',name:'Cat',casts:[100]}],
}

test('shot intervals and traps use only selected casts within the pull', () => {
  const result = hunter(review,'1',7000)
  assert.deepEqual(result.windows,[{start:0,end:7000,between:['2.0s Multi-Shot','3.0s Explosive Trap']}])
  assert.deepEqual(result.traps,[cast(3000,'Explosive Trap')])
  assert.equal(result.shots.length,3)
})

test('simultaneous casts cannot be placed between shots', () => {
  const events = [cast(10,'Auto Shot'),cast(20,'Aimed Shot'),cast(20,'Auto Shot'),cast(20,'Auto Shot')]
  assert.deepEqual(hunter({...review,events},'1',100).windows,[{start:10,end:20,between:[]}])
})

test('pet activity counts distinct windows and includes the pull endpoint once', () => {
  const {pets} = hunter(review,'1',11000)
  assert.equal(pets.length,1)
  assert.equal(pets[0].percent,200/3)
  assert.equal(hunter(review,'1',10000).pets[0].percent,100)
})

test('partial and missing evidence cannot establish intervals or activity', () => {
  const result = hunter({...review,incomplete:['casts']},'1',11000)
  assert.equal(result.pets[0].percent,null)
  assert.deepEqual(result.windows,[])
  assert.equal(result.traps.length,1)
  const empty = hunter({players:review.players,events:[],incomplete:[]},'1',0)
  assert.deepEqual(empty.pets,[])
  assert.deepEqual(empty.shots,[])
})
