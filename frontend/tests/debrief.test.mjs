import test from 'node:test'
import assert from 'node:assert/strict'
import {localNotes,snapshot} from '../src/debrief.ts'
import {summarize,defaults} from '../src/recap.ts'
import {blank} from '../src/planner.ts'

const pulls = Array.from({length:50},(_,i)=>({
  id:i+1,boss:'Boss '+i,difficulty:3,duration:5000,kill:i===49,
  roster:[{id:'1',name:'Alice'}],
  events:[{kind:'death',id:'1',ability:'Fire',at:3000},{kind:'death',id:'1',ability:'Ice',at:1000}],
}))
const data = summarize(pulls,{...defaults,result:'wipes'})

test('send only selected counts, recent pulls and top evidence without the roster',()=>{
  const body = snapshot(data,'abc','fresh')
  assert.equal(body.pulls,49)
  assert.equal(body.kills,0)
  assert.equal(body.bosses.length,5)
  assert.equal(body.bosses.at(-1),'Boss 48 wipe')
  assert.equal(body.priorities[0].count,49)
  assert.ok(!JSON.stringify(body).includes('Alice'))
})

test('scope assignments by site and difficulty and hide free text by default',()=>{
  const read = key => key==='["logtastiq-plan-v1","fresh","Boss 0",3]'?
    JSON.stringify([{...blank,primary:'@Ben',spell:'Alice secret'}]):null
  const hidden = localNotes(data,'fresh',false,read)
  assert.match(hidden,/Debuff from 0s/)
  assert.match(hidden,/first recorded death at 1.0s/i)
  assert.doesNotMatch(hidden,/Alice|Ben|secret/)
  const visible = localNotes(data,'fresh',true,read)
  assert.match(visible,/Ben/)
  assert.match(visible,/Alice/)
  assert.doesNotMatch(visible,/@/)
  assert.match(localNotes(data,'forever',true,read),/Assignments unavailable/)
  assert.match(localNotes(data,'fresh',false,()=>'{'),/Assignments unavailable/)
})

test('reserve enough room for named local notes even with long Unicode names',()=>{
  const name = '𐐀'.repeat(100)
  const selection = summarize(pulls.map(p=>({...p,roster:[{id:'1',name}],
    events:[...p.events,{...p.events[0],ability:'Cold'}]})),defaults)
  const notes = localNotes(selection,'forever',true,()=>JSON.stringify(
    Array(3).fill({...blank,job:'Party buff',spell:name,primary:name,from:Number.MAX_VALUE})))
  assert.ok(notes.length<=700)
})
