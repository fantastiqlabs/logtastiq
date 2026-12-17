import test from 'node:test'
import assert from 'node:assert/strict'
import {reconstruct,windowStats,pullAwards,nightAwards} from '../src/investigation.ts'
const event=(at,id='1',kind='death')=>({at,id,kind})
const pull={boss:'A',difficulty:1,duration:30000,kill:false,revives:true,roster:[{id:'1',name:'Sol',job:'Mage'}],events:[]}

test('cluster requires three distinct targets in five seconds, preserving opening death',()=>{
  const r=reconstruct({...pull,events:[event(25000,'3'),event(1000),event(20000),event(21000,'2')]})
  assert.equal(r.first.at,1000)
  assert.equal(r.cluster.at,20000)
  assert.equal(r.start,10000)
  assert.equal(r.chain.length,3)
  assert.equal(reconstruct({...pull,events:[event(1),event(2),event(3)]}).cluster,undefined)
  assert.equal(reconstruct(pull).start,15000)
})
test('damage and healing windows are half open and count gaps without inventing missing buffs',()=>{
  const r=windowStats({evidence:{hits:[[1,'1','A',30],[2,'1','B',20],[3,'1','C',500]],healing:[[2,'1',40]]}},1,3)
  assert.deepEqual([r.damage,r.healing,r.quiet,r.guards.length],[50,40,1,0])
})
test('floor time respects revives, tie handling and partial rosters',()=>{
  const p={...pull,events:[event(100),event(1100,'1','revive'),event(28000)]}
  const a=nightAwards([p],[])
  assert.equal(a[1].value,'3 seconds')
  assert.deepEqual(a[0].ids,[])
  assert.deepEqual(nightAwards([{...p,revives:false}],[])[1].ids,[])
  const clean=nightAwards([pull,pull,pull],[p,p,p])
  assert.equal(clean[2].value,'100 percentage points')
  assert.deepEqual(nightAwards([pull,pull,pull],[p,p,p].map(x=>({...x,boss:'Other'})))[2].ids,[])
})
test('pull awards keep ties and withhold potion and fire awards without evidence',()=>{
  const d={events:[[1,'output','1','','','',50],[1,'output','2','','','',50],[1,'cast','2','','','Mana Potion']],
    samples:[{id:'2',mana:2},{id:'1',mana:null}],evidence:{hits:[[2,'1','Heat',23],[3,'1','Heat',24]],first:{},urgent:{},curses:{}}}
  const awards=pullAwards(d,'')
  assert.deepEqual(awards[0].ids,['1','2'])
  assert.deepEqual(awards[5].ids,[])
  assert.deepEqual(awards[6].ids,[])
  assert.deepEqual(pullAwards(d,'Heat')[6].ids,['1'])
})
