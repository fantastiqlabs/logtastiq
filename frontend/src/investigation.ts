import type { Attempt } from './progression'
import type { Playback } from './support'

type Stats=Record<string,number>
export type Evidence=Playback & {evidence:{
  hits:[number,string,string,number][]; healing:[number,string,number][]
  first:Stats;urgent:Stats;curses:Stats
}}
export const deaths=(p:Attempt)=>p.events.filter(e=>e.kind==='death').sort((a,b)=>a.at-b.at)
export function reconstruct(p:Attempt) {
  const all=deaths(p)
  const cluster=all.find((e,i)=>new Set(all.slice(i).filter(x=>x.at<=e.at+5000).map(x=>x.id)).size>=3)
  const anchor=cluster??all[0]
  const end=Math.min(p.duration,anchor?anchor.at+5000:p.duration)
  return {first:all[0],cluster,anchor,end,start:Math.max(0,end-15000),chain:all.filter(e=>e.at>=end-15000 && e.at<=end)}
}
export function windowStats(data:Evidence,start:number,end:number) {
  const spells=new Map<string,number>()
  const bins=Array.from({length:Math.max(0,end-start)},(_,i)=>({second:start+i,damage:0,healing:0}))
  for(const [s,,name,n] of data.evidence.hits){
    if(!bins[s-start])continue
    bins[s-start].damage+=n
    spells.set(name,(spells.get(name)??0)+n)
  }
  for(const [s,,n] of data.evidence.healing) if(bins[s-start]) bins[s-start].healing+=n
  const guards=data.support?.intervals.filter(b=>b.start<end*1000 && b.end>start*1000)??[]
  return {bins,guards,spells:[...spells].sort((a,b)=>b[1]-a[1]),damage:bins.reduce((n,b)=>n+b.damage,0),
    healing:bins.reduce((n,b)=>n+b.healing,0),quiet:bins.filter(b=>b.damage>0 && !b.healing).length}
}

export type Award={title:string;criteria:string;ids:string[];value:string}
function best(title:string,criteria:string,stats:Stats,unit:string,scale=1):Award {
  const top=Math.max(0,...Object.values(stats))
  return {title,criteria,ids:Object.keys(stats).filter(id=>top>0 && stats[id]===top),
    value:top>0?Number((top/scale).toFixed(2)).toLocaleString()+' '+unit:'No qualifying result'}
}
const completed=(p:Attempt)=>p.kill!=null && p.roster.length>0
export function nightAwards(attempts:Attempt[],prior:Attempt[]) {
  const pulls=attempts.filter(completed)
  const floor:Stats={},alive:Stats={},gain:Stats={}
  const survival=(p:Attempt,id:string)=>Number(!deaths(p).some(d=>d.id===id))
  const roster=new Map(pulls.flatMap(p=>p.roster.map(m=>[m.id,m] as const)))
  for(const [id,m] of roster){
    if(pulls.every(p=>p.roster.some(x=>x.id===id)&&survival(p,id))) alive[id]=pulls.length
    for(const p of pulls){
      if(!p.revives || !p.roster.some(x=>x.id===id))continue
      let down:number|undefined
      for(const e of p.events.filter(x=>x.id===id).sort((a,b)=>a.at-b.at)){
        if(e.kind==='death')down??=e.at
        if(e.kind==='revive' && down!==undefined){floor[id]=(floor[id]??0)+e.at-down;down=undefined}
      }
      if(down!==undefined)floor[id]=(floor[id]??0)+p.duration-down
    }
    if(!prior.length || !m.job || m.job==='Unknown')continue
    const match=(p:Attempt)=>p.roster.filter(x=>x.name===m.name && x.job===m.job)
    const ids=new Set(prior.flatMap(p=>match(p).map(x=>x.id)))
    if(ids.size!==1 || [...roster.values()].filter(x=>x.name===m.name&&x.job===m.job).length!==1)continue
    const oldId=[...ids][0]
    const same=(p:Attempt,q:Attempt)=>p.boss===q.boss&&p.difficulty===q.difficulty
    const before=prior.filter(p=>completed(p)&&match(p).length===1)
    const now=pulls.filter(p=>p.roster.some(x=>x.id===id)&&before.some(q=>same(p,q)))
    const old=before.filter(p=>now.some(q=>same(p,q)))
    if(old.length>=3&&now.length>=3)gain[id]=Math.round(10000*(now.reduce((n,p)=>n+survival(p,id),0)/now.length-old.reduce((n,p)=>n+survival(p,oldId),0)/old.length))
  }
  return [best('The Immortal','Present on every completed boss pull with no recorded death.',alive,'pulls'),
    best('Floor Inspector','Longest combined time from death until revive or pull end. Only pulls with revive data count.',floor,'seconds',1000),
    best('Most Improved','Largest increase in death-free pull rate across shared bosses and difficulties. Requires three pulls per night and a unique name and class match.',gain,'percentage points',100)]
}

export function pullAwards(data:Evidence,fire:string) {
  const damage:Stats={},utility:Stats={},late:Stats={},low:Stats={},burns:Stats={}
  const potions=new Set<string>()
  for(const [,kind,id,,,spell,n] of data.events){
    if(kind==='output') damage[id]=(damage[id]??0)+(n??0)
    if(kind==='dispel'||kind==='interrupt')utility[id]=(utility[id]??0)+1
    if(kind==='cast' && /potion/i.test(spell))potions.add(id)
  }
  for(const s of data.samples??[]) if(s.mana!=null&&s.mana<=25&&!potions.has(s.id)) low[s.id]=1
  for(const [id,t] of Object.entries(data.evidence.first)) if(damage[id]>0)late[id]=t
  for(const [,id,name] of data.evidence.hits)if(fire && name===fire)burns[id]=(burns[id]??0)+1
  for(const id in burns)if(burns[id]<2)delete burns[id]
  return [
    best('The Carry','Highest recorded player damage to non-player targets. Pets are separate.',damage,'damage'),
    best('Emergency Services','Effective heals on other players with a target health sample at or below 25%. No claim of a certain save.',data.evidence.urgent,'heals'),
    best('Curse Collector','Most new Curse of… applications on enemies. Refreshes excluded.',data.evidence.curses,'applications'),
    best('Unsung Hero','Most recorded interrupts and dispels combined.',utility,'actions'),
    best('The Slow Cooker','Latest first positive outgoing damage among damage contributors. Roles and assignments vary.',late,'seconds',1000),
    best('Potion Hoarder','Sampled at or below 25% mana without a named potion cast. Availability and cooldowns are unknown.',low,'low-mana flag'),
    best('Fire Enthusiast',fire?'Most seconds hit by the selected ability, minimum two. Avoidability is user-selected.':'Choose an avoidable fire ability to score this award.',burns,'seconds hit')
  ]
}
