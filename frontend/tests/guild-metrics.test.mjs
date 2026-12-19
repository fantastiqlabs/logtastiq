import test from 'node:test'
import assert from 'node:assert/strict'
import {guildMetrics} from '../src/guild-metrics.ts'
import {trends} from '../src/history.ts'

function night(day,dps,extra={}){
  const members=['A','B'].map(identity=>({name:identity+day,job:'Mage',causes:['Fire','Fire'],
    metric:{identity,spec:'Fire',role:'DPS',dps,hps:null,potion:day===1?true:null,...extra}}))
  return {date:'2026-01-0'+day,code:'report'+day,complete:true,
    pulls:[{members,id:1,boss:'Dragon',difficulty:3,kill:true,duration:1000}]}
}
const rows=nights=>guildMetrics(nights,'Dragon · 3',true,'dps')
test('stable identities survive renames, tied leaders and records remain visible',()=>{
  const data=rows([night(2,120),night(1,100)])
  assert.equal(data.length,2)
  assert.equal(data[0].name,'A2')
  for(const r of data){
    assert.ok(r.leader&&r.record)
    assert.equal(r.gain,20)
    assert.equal(r.deaths,4)
    assert.deepEqual(r.repeat,[['Fire',2]])
    assert.equal(r.potions.length,1)
  }
})
test('ignore incomplete nights for records, split outcomes and incompatible matches',()=>{
  const partial={...night(2,200),complete:false}
  const wipe=night(3,300)
  wipe.pulls[0].kill=false
  const list=[night(1,100),partial,wipe,night(4,500,{role:'Tank'}),night(5,600,{spec:'Frost'})]
  assert.equal(rows(list).length,6)
  assert.equal(rows(list)[0].best,100)
  assert.equal(rows(list)[0].samples.length,2)
  assert.equal(trends([partial],'Dragon · 3').rows[0].best,null)
  assert.equal(guildMetrics(list,'Dragon · 3',false,'dps')[0].best,300)
  assert.deepEqual(guildMetrics(list,'Dragon · 2',true,'dps'),[])
})
test('missing output and zero baseline do not imply improvement',()=>{
  assert.equal(rows([night(1,0),night(2,1)])[0].gain,null)
  assert.equal(rows([night(1,null)])[0].best,null)
  assert.deepEqual(rows([night(1,10,{identity:'collision'})]),[])
})
