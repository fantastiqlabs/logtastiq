import test from 'node:test'
import assert from 'node:assert/strict'
import {blank} from '../src/planner.ts'
import {trackerRequest} from '../src/tracker.ts'

const players = [{id:'abc',name:'Moon'},{id:'xyz',name:'Sun'},{id:'dup',name:'Sun'}]
const duty = {...blank,primary:'Moon',backup:'Sun',targets:['Boss','Add'],spell:'Curse | Hex',from:1,until:10}

test('encode each target without sending names, GUIDs or irrelevant events',()=>{
  const {payload,rows} = trackerRequest([duty,{...duty,job:'Healing'}],players,[
    [1500,'apply','abc','x','Boss','Hex'],[1900,'death','x','abc','Moon',''],
    [2000,'cast','abc','x','Boss','Hex'],[2200,'refresh','abc','x','Boss','Other'],
    [2300,'apply','abc','','Unknown','Hex'],
  ],5000)
  assert.doesNotMatch(JSON.stringify(payload),/Moon|abc|Sun|Boss|Add|Hex|Curse/)
  assert.equal(rows.length,2)
  const [first,second]=payload.duties
  assert.equal(payload.duties.length,2)
  assert.equal(first.primary,0)
  assert.equal(first.backup,null)
  assert.equal(first.unresolved_backup,true)
  assert.equal(first.start,1000)
  assert.equal(first.end,5000)
  assert.notEqual(first.target,second.target)
  assert.deepEqual(payload.events[0],[1500,'apply',0,first.target,first.spells[1]])
  assert.equal(payload.events[1][2],0)
})
