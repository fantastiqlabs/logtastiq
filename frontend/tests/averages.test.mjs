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
test('only confirmed kills of the same encounter and difficulty qualify',()=>{
  const altered=change=>({...pull,fight:{...fight,...change}})
  assert.equal(matches(pull,pull),true)
  for(const kill of [null,undefined,false,1,'true']){
    const unknown=altered({kill})
    assert.equal(matches(unknown,unknown),false)
    assert.equal(matches(pull,unknown),false)
    assert.equal(matches(unknown,pull),false)
  }
  for(const change of [{duration_ms:0},{encounter_id:2},{difficulty:4}]){
    assert.equal(matches(pull,altered(change)),false)
  }
})
import {requiredDps,spread} from '../src/averages.ts'
import {positions,locationAt} from '../src/practice.ts'
import {splits} from '../src/efficiency.ts'
test('P80 uses interpolated fifths, with shorter kill times ranked higher',()=>{
  const values=[120,110,90,100,null,130]
  assert.deepEqual(spread(values,80),{min:90,q1:100,median:110,q3:120,max:130,goal:122})
  assert.equal(spread(values,80,true).goal,98)
  assert.equal(spread([100,null,160],80,true),null)
  assert.equal(requiredDps(5000,120,100),6000)
  assert.equal(requiredDps(5000,120,0),null)
})
test('position review refuses stale, future and missing samples',()=>{
  const point={x:-123,y:456,map:0,id:'a',at:1000}
  const samples=positions([point,{...point,at:2000,x:0,y:0},{...point,map:null}])
  assert.equal(samples.length,1)
  assert.equal(locationAt(samples,'a',500),undefined)
  assert.equal(locationAt(samples,'a',4001),undefined)
  assert.equal(locationAt(samples,'a',4000),point)
})
test('boss splits count interleaved wipes and trash separately',()=>{
  const row=(id,start,end,kill)=>({encounter_id:id,start_time_ms:start,end_time_ms:end,kill})
  const r=splits({fights:[row(1,0,20,true),row(0,20,30,null),row(2,30,50,false),row(2,60,85,true)]})
  assert.deepEqual(r.map(x=>[x.kill,x.wipes,x.trash,x.downtime,x.total]),[[20,0,0,0,20],[25,20,10,10,65]])
})
