import test from 'node:test'
import assert from 'node:assert/strict'
import {pressure,dispelSummary} from '../src/support.ts'

test('dispels use timed matches only and sort slowest first by spell ID',()=>{
  const rows=[1000,3000,2000,6000].map(end=>({name:'Roots',spell:1,start:500,end,outcome:'dispel'}))
  const groups=dispelSummary([...rows,{...rows[0],start:null},{...rows[0],spell:2,outcome:'removed'}])
  assert.equal(groups[0].matches.length,4)
  assert.equal(groups[0].median,2000)
  assert.equal(groups[0].matches[0].delay,5500)
  assert.equal(groups[1].median,null)
})

test('mana is scoped to the selected source and never carried across windows',()=>{
  const data={events:[[0,'heal','2','','','',9],[0,'heal','1','','','',5],[15000,'damage','','','','',8],
    [20,'cast','1','','','Innervate']],samples:[{id:'1',at:300,mana:0},{id:'1',at:10,mana:95},{id:'2',at:16000,mana:70}]}
  const rows=pressure(data,'1',30000)
  assert.deepEqual(rows.map(r=>[r.mana,r.damage,r.heal]),[[0,0,5],[null,8,0]])
  assert.ok(rows[0].casts.has('Innervate'))
})
