import {average,matches,measures,spread,type Member} from './averages.ts'
import {deficits,type ProfilePull,type Reference} from './deficits.ts'
import {groundDamage} from './mechanics.ts'

export function firstDeathReview(seconds:number, who='First recorded death', cause?:string) {
  return who+' at '+seconds.toFixed(1)+'s'+(cause?' · '+cause:'')+'. Check the preceding damage and healing.'
}

export function diagnose(code:string,p:ProfilePull,players:Member[],refs:Reference[],pct:number) {
  const {fight}=p
  const seen=new Set([code+'-'+fight.fight_id])
  const kills=refs.filter(r=>{
    const key=r.report_code+'-'+r.fight.fight_id
    if(!r.report_code||seen.has(key)||!matches(p,r))return false
    seen.add(key)
    return true
  })
  const times=kills.map(k=>k.fight.duration_ms/1000)
  const stats=measures(p,fight.friendly_players,false)
  const rows=deficits(p,players,kills,pct).filter(r=>r.build?.role==='dps')
  const priorities:{title:string;detail:string;view:'practice'|'rotations'|'compare'|'readiness';id?:number}[]=[]
  const events=p.events.deaths as {data?:{timestamp:number;targetID:number;killingAbilityGameID?:number}[]}
  const death=stats.deaths?events.data?.filter(e=>fight.friendly_players.includes(e.targetID)&&
    e.timestamp>=fight.start_time_ms&&e.timestamp<=fight.end_time_ms).sort((a,b)=>a.timestamp-b.timestamp)[0]:null
  if(death){
    const who=players.find(m=>m.id===death.targetID)?.name??'Raider'
    const cause=p.abilities?.find(a=>Number(a.gameID)===death.killingAbilityGameID)?.name
    priorities.push({title:'Review the first death',view:'practice',
      detail:firstDeathReview((death.timestamp-fight.start_time_ms)/1000,who,cause??'Unknown killing blow')})
  }
  const danger=players.flatMap(m=>{
    const entries=(p.tables.damage_taken as {data?:{entries?:{id:number;abilities?:{name:string;total:number}[]}[]}})?.data?.entries
    return (entries?.find(e=>e.id===m.id)?.abilities??[]).filter(a=>a.name).map(a=>({
      ability:a.name,amount:a.total,playerId:m.id,player:m.name,school:'',hits:0
    }))
  })
  const hit=groundDamage(fight.name,danger).sort((a,b)=>b.amount-a.amount)[0]
  if(hit)priorities.push({title:'Check positioning',view:'practice',
    detail:hit.player+' took '+Math.round(hit.amount).toLocaleString()+' damage from '+hit.ability+'. Check assignments before treating it as avoidable.'})
  const gap=rows.find(r=>r.relative!==null&&r.relative<0)
  if(gap)priorities.push({title:'Inspect '+gap.player.name+'’s rotation',view:'rotations',id:gap.player.id,
    detail:Math.abs(gap.relative!).toFixed(1)+'% below the peer average. Check survival, target assignments and gaps between casts.'})
  if(stats.taken&&stats.hps!=null)priorities.push({title:'Review healing pressure',view:'compare',
    detail:'Compare incoming damage and healing with similar kills. Check burst windows in Replay before changing healer assignments.'})
  const uses=players.map(m=>(m as Member&{potionUses?:number}).potionUses).filter((n):n is number=>n!=null&&Number.isInteger(n)&&n>=0)
  if(uses.includes(0))priorities.push({title:'Check supplies',view:'readiness',detail:uses.filter(n=>n===0).length+' of '+uses.length+' reported zero potion uses. Check fight length and opportunities.'})
  return {stats,rows,priorities:priorities.slice(0,3),n:kills.length,mean:average(times).value,goal:spread(times,pct,true)?.goal??null,uses}
}
