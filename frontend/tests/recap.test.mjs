import test from 'node:test'
import assert from 'node:assert/strict'
import {formatRaidDuration, summarize, discord, defaults, filters, sharePath} from '../src/recap.ts'

const roster = [{id:'privateId',name:'Ember',job:'Mage'}, {id:'second',name:'Lark',job:'Priest'}]
const pull = (id,at,opts={}) => ({id,boss:'Onyxia',duration:90000,kill:false,roster,
  events:[{kind:'death',id:'privateId',at,ability:'Fire & smoke'}],...opts})
const pulls = [pull(1,10000),pull(2,55000),pull(3,20000,{kill:true})]

test('recap uses actual roster, separates repeated deaths and ignores other actors',()=>{
  const p = pull(1,20000)
  p.events.push({...p.events[0]},{...p.events[0],id:'pet'},{...p.events[0],kind:'revive'})
  const data = summarize([p,pull(2,20000,{roster:[]})],defaults)
  assert.equal(data.missing,1)
  assert.equal(data.hits.length,2)
  assert.equal(data.players.length,2)
  assert.equal(data.priorities.length,1)
})
test('wipe gains require same difficulty, same boss and shared exposure',()=>{
  const first = pull(1,20000)
  for (const opts of [{difficulty:5},{boss:'Other'},{kill:null},{duration:15000},{roster:[roster[1]]}])
    assert.equal(summarize([first,pull(2,50000,opts)],defaults).improved.length,0)
  assert.equal(summarize([first,pull(2,50000,{duration:35000})],defaults).improved[0].gain,15000)
})
test('ability filter does not change awards or imply a death-free kill',()=>{
  const data=summarize(pulls,{...defaults,mechanic:'Other'})
  assert.equal(data.hits.length,0)
  assert.deepEqual(data.winners.map(s=>s.member.name),['Lark'])
  assert.equal(data.improved[0].gain,45000)
})
test('summary hides names until enabled and links restore scope without player IDs',()=>{
  const data=summarize(pulls,defaults)
  assert.doesNotMatch(discord(data,false),/Ember|Lark|privateId/)
  assert.match(discord(data,true),/Ember/)
  const scope={boss:'Onyxia',player:'privateId',pull:'3',result:'kills',job:'Mage',mechanic:'Fire & smoke'}
  const hash=sharePath(pulls,scope)
  assert.doesNotMatch(hash,/Ember|privateId/)
  assert.deepEqual(filters(pulls,hash),scope)
  assert.equal(summarize(pulls,scope).hits.length,1)
})
test('large reports keep tied winners and cap the priority list',()=>{
  const items = Array.from({length:300},(_,i)=>pull(i+1,1000,{events:[{kind:'death',at:1000,ability:'spell'+i,id:'second'}]}))
  const data=summarize([...items,pull(301,0,{kill:true,events:[]})],defaults)
  assert.equal(data.priorities.length,3)
  assert.equal(data.winners.length,2)
})
test('live reports retain player selection when new players join later',()=>{
  const hash=sharePath(pulls,{...defaults,player:'second'})
  const next=pull(4,3000,{roster:[{id:'001',name:'New',job:'Mage'}]})
  assert.equal(filters([...pulls,next],hash).player,'second')
})

test('raid duration shows elapsed hours and whole minutes', () => {
  assert.equal(formatRaidDuration(0), '0m')
  assert.equal(formatRaidDuration(30_000), '<1m')
  assert.equal(formatRaidDuration(3_599_999), '59m')
  assert.equal(formatRaidDuration(3_600_000), '1h 0m')
  assert.equal(formatRaidDuration(125 * 60_000 + 59_999), '2h 5m')
})
