import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roleReview} from '../src/role-review.ts'

const player={id:1,subType:'Priest',specName:'Holy'}
function kill(id,total=2000){
  const row={id:1,total,overheal:1000}
  return {report_code:'abc',fight:{fight_id:id,encounter_id:3,difficulty:2,kill:true,duration_ms:10000,friendly_players:[1]},
    actors:[player],player_specs:{1:'Holy'},builds:{1:{role:'healers'}},
    tables:{healing:{data:{entries:[row]}}},events:{dispels:{data:[]}}}
}
test('healing uses effective output, raw healing denominator and independent kill means',()=>{
  const first=kill(1)
  first.fight.friendly_players.push(2)
  first.builds[2]={role:'healers'}
  first.actors.push({...player,id:2})
  first.player_specs[2]='Holy'
  first.tables.healing.data.entries.push({id:2,total:4000})
  const refs=[first,first,kill(2,1000),kill(3,5000)]
  const [hps,overheal,dispels,deaths]=roleReview(kill(4),player,'healers',refs,false)
  assert.deepEqual(hps,{metric:'hps',current:200,mean:300,kills:3})
  assert.equal(overheal.current,100*1000/3000)
  assert.equal(dispels.mean,0)
  assert.equal(deaths.current,null)
  assert.equal(deaths.mean,null)
})
test('rejects wipes, other roles and incomplete streams even in broader mode',()=>{
  const wipe=kill(2),other=kill(3),partial=kill(4)
  wipe.fight.kill=false
  other.builds[1].role='tanks'
  partial.events.dispels.nextPageTimestamp=50
  const [hps,,dispels]=roleReview(kill(5),player,'healers',[kill(1),wipe,other,partial],true)
  assert.equal(hps.kills,2)
  assert.equal(hps.mean,null)
  assert.equal(dispels.kills,1)
  assert.equal(roleReview(wipe,player,'healers',[kill(1),kill(3),kill(4)],false)[0].kills,0)
})
import {defensiveTime,incomingAtDeaths} from '../src/role-review.ts'
test('defensive intervals merge overlaps, exclude other players, and require evidence',()=>{
  const intervals=[[0,500],[300,700],[350,400],[900,1000]].map(([start,end])=>({target:'1',start,end,name:'Shield'}))
  const data={support:{intervals},incomplete:[]}
  assert.deepEqual(defensiveTime(data,'1',1000),{percent:80,spells:['Shield']})
  assert.equal(defensiveTime(data,'2',1000),null)
  assert.equal(defensiveTime({...data,incomplete:['buffs']},'1',1000),null)
})
test('only the victim and five second buckets through the death count',()=>{
  const data={events:[[6200,'death','0','1','Priest']],evidence:{
    hits:[[1,'1','Fire',99],[2,'1','Fire',4],[6,'1','Fire',7],[7,'1','Fire',99]],
    healing:[[3,'2',55],[5,'1',9]]},incomplete:[]}
  assert.deepEqual(incomingAtDeaths(data),[{at:6200,name:'Priest',start:2,end:6,damage:11,healing:9}])
  assert.equal(incomingAtDeaths({...data,incomplete:['heals']}),null)
})
