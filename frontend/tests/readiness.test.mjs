import test from 'node:test'
import assert from 'node:assert/strict'
import {auditBuffs,supplies} from '../src/readiness.ts'
test('only calls for verification with provider, peer evidence and a snapshot',()=>{
 const p={id:'1'},others=[p,{id:'2',className:'Priest'}]
 const events=[[0,'gain','','2','','Power Word: Fortitude'],[0,'gain','','1','','Songflower Serenade'],[2500,'lose','','1','','Songflower Serenade']]
 assert.deepEqual(auditBuffs(p,others,events).check,['Fortitude'])
 assert.equal(auditBuffs(p,others,events).lost.length,1)
 assert.deepEqual(auditBuffs(p,others,events.slice(0,1)).check,[])
 assert.deepEqual(auditBuffs(p,[p],events).check,[])
})
test('stock counts one potion per pull and replacements capped at wipes',()=>{
 assert.deepEqual(supplies(7200001,10,4,8),{potions:10,long:3,short:7})
})
