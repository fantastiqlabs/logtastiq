import test from 'node:test'
import assert from 'node:assert/strict'
import {overlaps, coordination} from '../src/cooldowns.ts'

const buff = (spell,start,end,target='1')=>({spell,name:'Shield '+spell,start,end,target,source:'3'})
const review = intervals=>({support:{intervals,incompleteBuffs:false,spikes:[{at:0}]},incomplete:[]})

test('adjacent intervals, repeated ranks, duplicates and separate recipients never overlap alone',()=>{
  const a = buff(1,0,10)
  assert.deepEqual(overlaps([a,a,{...a,spell:2},buff(3,10,20),buff(4,0,9,'2')],20),[])
})

test('triple overlap merges once and concurrent recipients share elapsed time',()=>{
  const a = buff(1,0,20)
  const {rows,total} = coordination(review([a,a,buff(2,2,10),buff(3,7,13),
    buff(1,5,15,'2'),buff(2,5,18,'2'),buff(4,17,19)]),20)
  assert.deepEqual(rows.map(r=>[r.target,r.start,r.end,r.buffs.length]),[['1',2,13,3],['2',5,15,2],['1',17,19,2]])
  assert.equal(total,15)
})

test('malformed, zero and out-of-pull intervals cannot establish coverage',()=>{
  assert.deepEqual(overlaps([null,buff(1,0,20),buff(2,-1,1),buff(3,3,21),buff(4,4,4),buff(5,1,NaN)],20),[])
})

test('legacy, missing and incomplete streams remain distinct from complete empty pairs',()=>{
  const data = review([])
  assert.equal(coordination(data,20).unknownBuffs,false)
  assert.equal(coordination(data,20).unknownDamage,false)
  assert.ok(coordination({...data,incomplete:['hits']},20).unknownDamage)
  assert.ok(coordination({...data,incomplete:['buffs']},20).unknownBuffs)
  data.support.incompleteBuffs = true
  assert.ok(coordination(data,20).unknownBuffs)
  delete data.support.incompleteBuffs
  assert.ok(coordination(data,20).unknownBuffs)
  assert.ok(coordination({incomplete:[]},20).unknownDamage)
})
