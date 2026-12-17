import test from 'node:test'
import assert from 'node:assert/strict'
import {blank, inspectPlan, overlaps, provider, readPlans} from '../src/planner.ts'

const roster=[{id:'a',name:'Moon'},{id:'b',name:'Sun'}]
const plan={...blank,primary:'Moon',backup:'Sun',job:'Interrupt',spell:'Fire',targets:['Boss'],until:10}
test('count only assigned targets and windows, show completed casts separately',()=>{
  const [result]=inspectPlan(plan,[
    [500,'interrupt','b','x','Boss','Fire'],[1000,'interrupt','a','y','Add','Fire'],
    [1500,'completed','x','x','Boss','Fire'],[10000,'interrupt','a','x','Boss','Fire']
  ],roster,20000)
  assert.equal(result.assigned,0)
  assert.equal(result.backup,1)
  assert.match(result.notes.join(),/completed/)
  assert.deepEqual(readPlans(JSON.stringify([plan])),[plan])
  assert.throws(()=>readPlans('[{}]'))
  assert.equal(provider([...roster,roster[0]],'Moon'),undefined)
})
test('separate target eligibility, refresh gaps, immunity and stack evidence',()=>{
  const [x,y]=inspectPlan({...plan,job:'Debuff',targets:['Boss','Add'],interval:2},[
    [1000,'apply','a','x','Boss','Fire'],[3500,'stack','a','x','Boss','Fire',3],
    [4000,'remove','a','x','Boss','Fire'],[4100,'immune','a','y','Add','Fire']
  ],roster,20000)
  assert.equal(x.percent,30)
  assert.match(x.notes.join(),/refresh/)
  assert.equal(x.timeline[1][6],3)
  assert.equal(y.percent,null)
  assert.equal(y.timeline[0][1],'immune')
})
test('overlaps stop at removal and death',()=>{
  assert.equal(overlaps([[0,'gain','a','x','Tank','Wall'],[500,'gain','b','x','Tank','Shell'],
    [1000,'death','','x','Tank',''],[2000,'gain','a','x','Tank','Wall'],
    [3000,'lose','a','x','Tank','Wall'],[4000,'gain','b','x','Tank','Shell']],
    new Set(['Shell','Wall']),5000).length,1)
})
