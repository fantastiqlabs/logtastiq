import test from 'node:test'
import assert from 'node:assert/strict'
import { wipeLimit, viewPull, bestWipe, compareNights, rates } from '../src/progression.ts'
const player={id:'a',name:'Sol',job:'Warlock',role:'DPS'}
const filters={phase:'',job:'',role:''}
const pull = {id:1,kill:false,boss:'Test',duration:30000,roster:[player],hp:12,
  phases:[{at:0,phase:'1'},{at:10000,phase:'2'},{at:20000,phase:'1'}],
  events:[{at:8000,id:'a',kind:'death',ability:'Rain'},{at:9500,id:'a',kind:'revive'},
    {at:10000,id:'a',kind:'death',ability:'Rain'}]}
test('phase boundaries, revives and repeated phases',()=>{
  const first=viewPull(pull,{...filters,phase:'1.1'})
  assert.equal(first.deaths.length,1)
  assert.equal(first.alive(8500),0)
  assert.equal(first.alive(9500),1)
  assert.equal(viewPull(pull,{...filters,phase:'2.1'}).deaths.length,1)
  assert.equal(viewPull(pull,{...filters,phase:'1.2'}).start,20000)
  assert.equal(viewPull(pull,{...filters,phase:'2.1'},9000),null)
  assert.equal(viewPull(pull,filters,9000).excluded,1)
  assert.equal(bestWipe([viewPull(pull,filters,9000),viewPull({...pull,id:3},filters)]).p.id,1)
})
test('count once per eligible pull, exclude absences and partial attempts',()=>{
  const rows=[pull,{...pull,id:2,roster:[]},{...pull,id:3,kill:null},{...pull,id:4,events:[],hp:4}].map(p=>viewPull(p,filters))
  assert.equal(rates(rows)[0].hits.length,1)
  assert.equal(rates(rows)[0].eligible,2)
  assert.equal(bestWipe(rows).p.id,4)
  assert.equal(viewPull(pull,{...filters,role:'Tank'}).alive(0),null)
})
test('match different report ids only with unique name and class',()=>{
  const past=[viewPull(pull,filters)]
  const current=roster=>[viewPull({...pull,roster,events:[]},filters)]
  const other={...player,id:'b'}
  const [trend]=compareNights(current([other]),past)
  assert.equal(trend.after.fraction,0)
  assert.equal(trend.before.fraction,1)
  assert.deepEqual(compareNights(current([other,player]),past),[])
  assert.deepEqual(compareNights(current([{...other,job:'Priest'}]),past),[])
})

test('wipe calls retain ties, skip kills and allow manual overrides',()=>{
  const p={...pull,events:[900,100,100].map(at=>({kind:'death',at,id:'a',ability:'Fire'}))}
  const slice=viewPull(p,filters,wipeLimit(p,1))
  assert.equal(slice.deaths.length,2)
  assert.equal(slice.excluded,1)
  assert.equal(wipeLimit({...p,kill:true},1,200),undefined)
  assert.equal(wipeLimit(p,1,300),300)
  assert.equal(wipeLimit(p,5),undefined)
  assert.equal(wipeLimit(p,0),undefined)
})
