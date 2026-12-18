import {test} from 'node:test'
import assert from 'node:assert/strict'
import {briefing,suggestPlans} from '../src/planner.ts'
const players=[{id:'1',name:'A'},{id:'2',name:'B'}]
test('suggests rotating stops and roster-based healing, ignores outsiders',()=>{
 const rows=suggestPlans(players,[[0,'interrupt','1','9','','Nova'],[1,'interrupt','2','9','','Nova'],[2,'heal','1','2','B','Heal',50],[3,'dispel','9','1','','Fire']])
 assert.deepEqual(rows.map(r=>r.phase),['Turn 1','Turn 2',''])
 assert.equal(rows[0].backup,'B')
 assert.deepEqual(rows[2].targets,['B'])
 assert.ok(!briefing('@everyone',rows).includes('@'))
})
test('unknown or ambiguous players never generate assignments',()=>{
 assert.equal(suggestPlans([...players,{id:'3',name:'A'}],[[1,'cast','1','','','Shield Wall']]).length,0)
 assert.equal(suggestPlans(players,[]).length,0)
})
