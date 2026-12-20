import {sameSpec} from './rotation.ts'
import type {Pull,Member} from './averages'
export type Build={role:string;ranks:Record<string,number>;stats:Record<string,{min:number;max:number}>}
export type Reference=Pull&{report_code:string;builds?:Record<string,Build>;player_specs:Record<string,string>}
export type ProfilePull=Pull&{fight:Pull["fight"]&{start_time_ms:number;end_time_ms:number};player_details:unknown;abilities?:{gameID?:number|string;name:string}[];enemy_actors?:{id:number;name:string}[]}
type Item={name:string;total:number;type?:string}
type Row={id:number;total:number;type:string;activeTime?:number;targets?:Item[];abilities?:Item[]}
export const table=(p:Pull,key:string,id:number)=>(p.tables[key] as {data?:{entries?:Row[]}})?.data?.entries?.find(r=>r.id===id)
export function builds(p:ProfilePull){
  type Person={id:number;combatantInfo?:{talentTree?:{id:number;rank:number}[];stats?:Build['stats']}}
  const groups=(p.player_details as {data?:{playerDetails?:Record<string,Person[]>}})?.data?.playerDetails??{}
  const out:Record<string,Build>={}
  for(const role of ['dps','healers','tanks'])for(const a of groups[role]??[]){
    const ranks=Object.fromEntries((a.combatantInfo?.talentTree??[]).map(t=>[t.id,t.rank]))
    out[a.id]={role,ranks,stats:a.combatantInfo?.stats??{}}
  }
  return out
}
export type Peer={dps:number;id:number;ref:Reference;build:Build}
export function band(peers:Peer[],pct:number){
  const byKill=new Set(peers.map(p=>p.ref.report_code+'-'+p.ref.fight.fight_id))
  if(byKill.size<3)return []
  const sorted=[...peers].sort((a,b)=>a.dps-b.dps)
  const center=(sorted.length-1)*pct/100
  const radius=Math.max((sorted.length-1)*.1,Math.abs(center-Math.round(center)))
  const values=new Set(sorted.filter((_,i)=>Math.abs(i-center)<=radius+1e-8).map(p=>p.dps))
  return sorted.filter(p=>values.has(p.dps))
}
export function deficits(pull:ProfilePull,roster:Member[],refs:Reference[],pct:number,broader=false){
  const mine=builds(pull)
  return roster.map(player=>{
    const damage=table(pull,'damage',player.id)
    const build=mine[player.id]
    const dps=damage&&Number.isFinite(damage.total)&&pull.fight.duration_ms>0?damage.total*1000/pull.fight.duration_ms:null
    const all=refs.flatMap(ref=>ref.fight.friendly_players.flatMap(id=>{
      const other=ref.builds?.[id],row=table(ref,'damage',id)
      if(!other||!player.subType||!row||row.type!==player.subType||!Number.isFinite(row.total)||
          (!broader&&!sameSpec(player.specName,ref.player_specs?.[id]))||build?.role!==other.role)return []
      return [{dps:row.total*1000/ref.fight.duration_ms,id,ref,build:other}]
    }))
    const peers=band(all,pct)
    const goal=peers.length?peers.reduce((v,p)=>v+p.dps,0)/peers.length:null
    const gap=dps!==null&&goal!==null?dps-goal:null
    const relative=gap!==null&&goal?100*gap/goal:null
    return {player,dps,goal,gap,relative,build,damage,peers,n:all.length}
  }).sort((a,b)=>(a.relative??Infinity)-(b.relative??Infinity)||a.player.name.localeCompare(b.player.name))
}
export function castShare(pull:Pull,id:number){
  const entries=table(pull,'casts',id)?.abilities
  if(!entries?.length)return null
  const amounts=new Map<string,number>()
  for(const a of entries)if(Number.isFinite(a.total)&&a.total>0)amounts.set(a.name,(amounts.get(a.name)??0)+a.total)
  const count=[...amounts.values()].reduce((a,b)=>a+b,0)
  if(!count)return null
  return new Map([...amounts].map(([k,v])=>[k,v*100/count]))
}
