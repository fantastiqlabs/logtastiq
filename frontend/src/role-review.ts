import type {Evidence} from './investigation'
import {average, matches, measures, type Member, type Pull} from './averages.ts'
import type {Reference} from './deficits'

type RoleReference = Reference & {actors?: Pick<Member,'id'|'subType'>[]}
export type SupportRole = 'healers'|'tanks'
export const roleMetrics = {
  healers:['hps','overheal','dispels','deaths'],
  tanks:['taken','interrupts','deaths']
} as const
export type Metric = typeof roleMetrics[SupportRole][number]

// Support players are matched independently of damage rankings. Weight each kill once.
export function roleReview(pull:Pull, player:Member, role:SupportRole, refs:RoleReference[], broader:boolean) {
  const current=measures(pull,[player.id],true)
  const seen=new Set<string>()
  const samples=refs.flatMap(ref=>{
    const key=ref.report_code+'-'+ref.fight.fight_id
    if(!matches(pull,ref)||seen.has(key)||!player.subType)return []
    seen.add(key)
    const players=ref.fight.friendly_players.filter(id=>
      ref.builds?.[id]?.role===role &&
      ref.actors?.some(a=>a.id===id&&a.subType===player.subType) &&
      (broader||!!player.specName&&ref.player_specs?.[id]===player.specName))
    return players.length?[players.map(id=>measures(ref,[id],true))]:[]
  })
  return roleMetrics[role].map(metric=>{
    const avg=average(samples.map(group=>average(group.map(m=>m[metric])).value))
    return {metric,current:current[metric],mean:avg.n>=3?avg.value:null,kills:avg.n}
  })
}


export function incomingAtDeaths(data:Evidence){
  if(!data.evidence||data.incomplete.some(k=>['deaths','hits','heals'].includes(k)))return null
  return data.events.filter(e=>e[1]==='death').map(([at,,,id,name])=>{
    const end=Math.floor(at/1000),start=Math.max(0,end-4)
    const includes=(sec:number,target:string)=>target===id&&sec>=start&&sec<=end
    return {at,name,start,end,
      damage:data.evidence.hits.reduce((n,[sec,target,,value])=>n+(includes(sec,target)?value:0),0),
      healing:data.evidence.healing.reduce((n,[sec,target,value])=>n+(includes(sec,target)?value:0),0)}
  })
}

export function defensiveTime(data:Evidence,id:string,duration:number){
  if(!data.support?.intervals||data.incomplete.includes('buffs')||!(duration>0))return null
  const intervals=data.support.intervals.filter(b=>b.target===id&&b.start>=0&&b.end>b.start&&b.end<=duration)
    .sort((a,b)=>a.start-b.start)
  if(!intervals.length)return null
  let covered=0,end=0
  for(const b of intervals){
    covered+=Math.max(0,b.end-Math.max(b.start,end))
    end=Math.max(end,b.end)
  }
  return {percent:100*covered/duration,spells:[...new Set(intervals.map(b=>b.name))]}
}
