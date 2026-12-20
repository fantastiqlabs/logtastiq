import test from 'node:test'
import assert from 'node:assert/strict'
import {bingo} from '../src/bingo.ts'
const p={id:7421,kill:true,duration:90000,rosterComplete:true,roster:['a','b','c'].map(id=>({id,name:'Secret'})),events:[]}
test('stable board with evidence IDs only in private view',()=>{
  const q={...p,id:7430}
  const b=bingo([q,p])
  assert.deepEqual(b,bingo([p,q]))
  assert.equal(b.tiles[0].pull,p.id)
  assert.equal(b.tiles[6].pull,p.id)
  assert.doesNotMatch(b.preview,/Secret|7421|7430/)
})
test('unknown outcomes and missing roster evidence do not earn tiles',()=>{
  assert.deepEqual(bingo([{...p,kill:null}]),bingo([]))
  assert.equal(bingo([{...p,rosterComplete:false}]).tiles[6].pull,null)
})
test('distinct deaths and later resurrection earn a line',()=>{
  const deaths=p.roster.map(({id},i)=>({id,at:i*2500,kind:'death'}))
  const b=bingo([{...p,events:[...deaths,{id:'a',kind:'revive',at:7000}]}])
  assert.equal(b.lines,2)
  assert.equal(b.tiles[6].pull,null)
  assert.equal(bingo([{...p,events:Array(3).fill(deaths[0])}]).tiles[1].pull,null)
})
