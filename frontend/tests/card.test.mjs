import test from 'node:test'
import assert from 'node:assert/strict'
import {activity,avoidance,cooldownScore,rate,similarPlayers,survivalTrend} from '../src/card.ts'

test('activity bins do not double count casts or include auto attacks',()=>{
  const events=[[0,'cast','1','','','Heal'],[400,'cast','1','','','Heal'],[5200,'cast','1','','','Auto Shot'],[6300,'cast','2','','','Heal']]
  assert.deepEqual(activity(events,'1',10000),{active:1,total:2,empty:[{at:5000,casts:0}]})
  assert.equal(rate(0,0),null)
  assert.equal(rate(4,2),100)
})
test('cooldowns exclude resets, conflicts and unobserved casts',()=>{
  assert.equal(cooldownScore([],10000,10,false),null)
  assert.equal(cooldownScore([0,1000],20000,10,false),null)
  assert.equal(cooldownScore([0],20000,10,true),null)
  assert.equal(cooldownScore([2000],22000,10,false).possible,2)
})
test('mechanics match the ability and bucket raid hits once',()=>{
  const hits=[[0,'a','Fire',1],[2,'b','Fire',3],[3,'b','Fire',1],[4,'a','Ice',9]]
  assert.deepEqual(avoidance(hits,'Fire','a'),{total:2,clean:1,taken:[0]})
})
test('same-class and role peers require gear and streaks exclude partial attempts',()=>{
  const a={id:'1',job:'Priest',role:'Healer'},b={...a,id:'2'}
  const p={boss:'A',difficulty:1,roster:[a,b],events:[],id:1,kill:true}
  assert.deepEqual(similarPlayers(p,a,[]),[])
  const gear=[{id:1,averageItemLevel:65},{id:2,averageItemLevel:70}]
  assert.deepEqual(similarPlayers(p,a,gear),[b])
  assert.deepEqual(similarPlayers({...p,roster:[a,{...b,role:'DPS'}]},a,gear),[])
  const trend=survivalTrend([p,p,{...p,kill:null},{...p,events:[{kind:'death',id:'1'}]},p],1,'1')
  assert.deepEqual([trend.clean,trend.best,trend.streak],[3,2,1])
})

import {measuredUptime} from '../src/card.ts'
test('measured buff duration uses pull milliseconds and rejects ambiguous or impossible values',()=>{
  assert.equal(measuredUptime({totalUptime:120187},120187),100)
  assert.equal(measuredUptime({totalUptime:50},100000),.05)
  assert.equal(measuredUptime({totalUptime:90000,totalTime:90000},120000),75)
  assert.equal(measuredUptime({uptime:'51.5%'},60000),51.5)
  for(const row of [{totalUptime:60100},{activeTime:-1},{uptime:90},{percent:102},{percent:NaN},{}])
    assert.equal(measuredUptime(row,60000),null)
})
test('only full five-second cast windows count, including exact start boundaries',()=>{
  const events=[0,1000,2000,3000,4000,5000,120000].map(at=>[at,'cast','1','','','Heal'])
  const result=activity(events,'1',120187)
  assert.equal(result.active,2)
  assert.equal(result.total,24)
  assert.equal(result.empty.length,22)
  assert.deepEqual(activity(events,'1',4999),{active:0,total:0,empty:[]})
})
