import test from 'node:test'
import assert from 'node:assert/strict'
import {deficits,castShare,band} from '../src/deficits.ts'
import {debuffTime} from '../src/debuffTime.ts'
import {timingRows,timingRow} from '../src/raidTiming.ts'
const fight=(encounter_id,start_time_ms,end_time_ms,kill=true,difficulty=3)=>({encounter_id,start_time_ms,end_time_ms,kill,difficulty})
const night={code:'A',zone:'Hyjal',duration_ms:120,fights:[fight(1,10,20,false),fight(1,30,50),fight(0,55,60,null),fight(2,65,100)]}
test('compare separate confirmed reports, deduplicate, retain trash and gaps',()=>{
 const peer={...night,code:'B'},none={...night,code:'C',fights:night.fights.filter(f=>f.encounter_id)}
 const cases=[night,peer,peer,none,{...peer,code:'D',zone:null},{...peer,code:'E',fights:[fight(3,0,10),fight(1,12,30)]},{...peer,code:'F',fights:[fight(2,0,10,true,4),fight(1,12,30)]}]
 assert.deepEqual(timingRows(night,cases,false).map(x=>x.code),['B','C'])
 assert.deepEqual(timingRows(night,cases,true),[{code:'B',kills:55,wipes:10,trash:5,gaps:50,complete:true,total:120}])
 for(const f of [fight(3,101,110,false),fight(2,101,110,null),fight(1,110,125),fight(2,70,90),fight(2,0,NaN)])assert.equal(timingRow({...night,fights:[...night.fights,f]}),null)
})
test('refresh extends uptime, sources, target and instances stay separate',()=>{
 const event=(type,timestamp,sourceID=1,targetID=4,targetInstance=0)=>({timestamp,type,sourceID,targetID,targetInstance,abilityGameID:5})
 const events=[event('removedebuff',170),event('applydebuff',90),event('refreshdebuff',150),event('applydebuff',180),event('applydebuff',130,2),event('refreshdebuff',140,1,7),event('applydebuff',190,1,4,1),event('applydebuff',220),event('removedebuff',110,2)]
 assert.deepEqual(debuffTime(events,1,100,100).map(r=>[r.target,r.instance,r.percent]),[[4,0,90],[7,0,60],[4,1,10]])
})
const player=id=>({id,name:'Hunter '+id,specName:'Marks',subType:'Hunter'})
const damage=(id,total)=>({id,type:'Hunter',total})
const ref=i=>({fight:{duration_ms:1000,friendly_players:[1],fight_id:i},report_code:'other',player_specs:{1:'Marks'},builds:{1:{role:'dps'}},tables:{damage:{data:{entries:[damage(1,100*i)]}}}})
test('rank shortfall to surplus and leave missing specs and unmatched roles unranked',()=>{
 const p={fight:{duration_ms:1000},tables:{damage:{data:{entries:[damage(1,500),damage(2,200),damage(3,10)]}}},player_details:{data:{playerDetails:{dps:[{id:1},{id:2}],tanks:[{id:3}]}}}}
 const rows=deficits(p,[player(1),player(2),player(3)],[1,2,3,4,5].map(ref),80)
 assert.deepEqual(rows.map(r=>[r.player.id,r.goal,r.relative]),[[2,400,-50],[1,400,25],[3,null,null]])
 assert.deepEqual(band([1,1,1].map(i=>({dps:2,ref:ref(i)})),80),[])
})
test('cast shares count recorded abilities and merge ranks',()=>{
 const abilities=[{name:'Shot',total:2},{name:'Shot',total:1},{name:'Trap',total:1}]
 const p={tables:{casts:{data:{entries:[{id:1,abilities}]}}}}
 assert.equal(castShare(p,1).get('Shot'),75)
 assert.equal(castShare(p,2),null)
})
test('cross-spec samples require explicit selection and preserve class and role',()=>{
 const p={fight:{duration_ms:1000},tables:{damage:{data:{entries:[damage(1,100)]}}},player_details:{data:{playerDetails:{dps:[{id:1}]}}}}
 const hunter={...player(1),specName:'Survival'}
 const peers=[1,2,3,4,5].map(ref)
 assert.equal(deficits(p,[hunter],peers,80)[0].goal,null)
 assert.equal(deficits(p,[hunter],peers,80,true)[0].goal,400)
 assert.equal(deficits(p,[{...hunter,subType:'Warlock'}],peers,80,true)[0].goal,null)
 for(const r of peers)r.builds[1].role='tanks'
 assert.equal(deficits(p,[hunter],peers,80,true)[0].goal,null)
})
