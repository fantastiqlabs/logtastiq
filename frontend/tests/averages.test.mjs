import test from 'node:test'
import assert from 'node:assert/strict'
import {measures,average,matches} from '../src/averages.ts'
const fight={duration_ms:10000,kill:true,difficulty:3,encounter_id:1}
const table={data:{entries:[{id:1,total:150,overheal:50},{id:2,total:300,overheal:0}]}}
const pull={fight,tables:{damage:table,healing:table},events:{deaths:{data:[]},dispels:{data:[{sourceID:2}]}}}
test('weighted overhealing, event attribution and missing values',()=>{
  assert.deepEqual(measures(pull,[1,2],false),{dps:45,hps:45,taken:null,overheal:10,speed:10,deaths:0,interrupts:null,dispels:1})
  assert.equal(measures(pull,[1],true).overheal,25)
  assert.equal(measures(pull,[1],true).dispels,0)
  assert.equal(measures(pull,[1,2],true).dps,22.5)
  assert.deepEqual(average([0,null,10]),{value:5,n:2})
})
test('skip partial events and separate wipes and difficulties',()=>{
  const wipe={...pull,fight:{...fight,kill:false},events:{deaths:{data:[],nextPageTimestamp:50}}}
  assert.equal(measures(wipe,[1],true).speed,null)
  assert.equal(measures(wipe,[1],true).deaths,null)
  assert.equal(matches(wipe,pull),false)
  assert.equal(matches(pull,{fight:{...fight,difficulty:4}}),false)
})
import {ammunition} from '../src/coaching.ts'
test('ammo requires an explicit equipment field',()=>{
  assert.equal(ammunition({gear:[{slot:18,name:'Tabard'}],abilities:[{name:'Time-Lost Arrow'}]}),null)
  assert.equal(ammunition(undefined,{ammo:{name:'Test arrow'}}),'Test arrow')
  assert.equal(ammunition({ammoItemID:123}),'Item #123')
})
test('partial overhealing records neither erase nor dilute known values',()=>{
  const healing={data:{entries:[{id:1,total:150,overheal:50},{id:2,total:500}]}}
  const report={...pull,tables:{healing}}
  assert.equal(measures(report,[1,2],false).overheal,25)
  assert.equal(measures(report,[2],true).overheal,null)
})
