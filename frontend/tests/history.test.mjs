import test from 'node:test'
import assert from 'node:assert/strict'
import {trends,validNight,compact} from '../src/history.ts'
const p={boss:'A',duration:3000,difficulty:1,kill:true,roster:[{name:'A',job:'Mage',id:'7'}],events:[]}
const n={complete:true,code:'abc',zone:'A',group:'B',date:'2026-01-01',combat:40,pulls:compact([p,{...p,kill:null}])}
test('saved summaries omit partial pulls and raw events',()=>{
 assert.ok(validNight(n));assert.equal(n.pulls.length,1)
 assert.ok(!('events' in n.pulls[0]))
 assert.ok(!validNight({...n,code:'../a'}))
})
test('history aligns difficulty and compares chronologically despite different player IDs',()=>{
 const prev={...n,date:'2025-12-25',pulls:compact([{...p,kill:false,events:[{kind:'death',id:'7'}]}])}
 const {rows,players}=trends([n,prev],'A · 1')
 assert.equal(rows[0].wipes,1)
 assert.equal(players[0].gain,100)
 assert.equal(players[0].best,3000)
 assert.equal(trends([n],'A · 2').rows.length,0)
})
