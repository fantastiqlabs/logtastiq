import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inspectorGroups} from '../src/class-inspector.ts'

test('every Forever class is selectable independent of role and spec',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../src/forever-talents.json',import.meta.url)))
  const jobs=Object.keys(catalog.classes)
  const players=jobs.map((subType,id)=>({id,subType,name:'Player '+id}))
  const groups=inspectorGroups(players,players.map(p=>p.id))
  assert.deepEqual(groups.map(([job])=>job),jobs.sort())
  assert.equal(groups.length,9)
})

test('scope by roster ID, preserve same-name players and allow unknown classes',()=>{
  const one={id:1,name:'A',subType:'Mage'}
  const two={...one,id:2}
  const unknown={id:3,name:'B',subType:null}
  const players=[two,one,one,unknown,{...one,id:4}]
  assert.deepEqual(inspectorGroups(players,[1,2,3]),[['Mage',[one,two]],['Unknown class',[unknown]]])
  assert.deepEqual(inspectorGroups(players,[]),[])
})
