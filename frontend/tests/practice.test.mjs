import assert from 'node:assert/strict'
import test from 'node:test'
import { windows, movement, practiceNotes, targetSwaps } from '../src/practice.ts'

test('three second bins isolate recipients and output targets',()=>{
  const events=[[0,'damage','','1','A','Damage',4],[3000,'output','1','2','Boss','Cast',8],[3000,'output','1','3','Add','Cast',6]]
  assert.deepEqual(windows(events,'damage','1',6000),[4,0])
  assert.deepEqual(windows(events,'output','1',6000,'3'),[0,6])
})
test('only distinct comparable wipes contribute to practice goals',()=>{
  const p={id:1,boss:'A',difficulty:3,kill:false,events:Array(2).fill({at:3,kind:'death',ability:'Fire'})}
  assert.deepEqual(practiceNotes([p,{...p,id:2,kill:true},{...p,id:3,difficulty:5}],p),[])
  assert.equal(practiceNotes([p,{...p,id:2}],p)[0][1].length,2)
})
test('movement needs two positions on one map and cannot predict future casts',()=>{
  const a={at:2,x:1,y:2,map:4},b={at:5,x:2,y:3,map:4}
  assert.equal(movement([a,b],4),null)
  assert.equal(movement([a,b],5).changed,true)
  assert.equal(movement([a,{...b,map:3}],6),null)
})
test('self casts and unknown targets never create a swap',()=>{
  const swaps=targetSwaps(['a','Unknown','me','a','b'].map(t=>[0,'cast','me',t,t,'ability']))
  assert.deepEqual(swaps.map(e=>e[3]),['b'])
})
