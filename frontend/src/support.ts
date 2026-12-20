import type { Review } from './coverage'
import type { Snapshot } from './practice'

export type Outcome = {name:string;spell:number;target:string;by?:string;start:number|null;end:number|null;refreshes:number;outcome:string}
export type Buff = {name:string;spell:number;target:string;source:string;start:number;end:number}
type Hit = {at:number;target:string;damage:number;spell:number|null;name:string;caster:string}
type Spike = {hits?:Hit[];at:number;damage:number;targets:number;protected:number;buffs:Buff[]}
type Distance = {durationMs:number;complete:boolean;winners:string[];players:Record<string,{positions:number;calibrated:number;coveredMs:number;yards:number|null}>}
export type Playback = Review & {distance?:Distance;samples?:Snapshot[];support?:{incompleteBuffs?:boolean;outcomes:Outcome[];spikes:Spike[];intervals:Buff[]}}

export function dispelSummary(events:Outcome[]) {
  const grouped=new Map<number,Outcome[]>()
  for(const event of events) {
    if (!grouped.has(event.spell)) grouped.set(event.spell,[])
    grouped.get(event.spell)!.push(event)
  }
  return [...grouped.values()].map(rows=>{
    const matches=rows.flatMap(e=>e.outcome==='dispel' && e.end!==null && e.start!==null
      ? [{...e,delay:e.end-e.start,at:e.start}] : []).sort((a,b)=>b.delay-a.delay)
    const n=matches.length
    const median=n ? (matches[Math.floor(n/2)].delay+matches[Math.floor((n-1)/2)].delay)/2 : null
    return {name:rows[0].name,spell:rows[0].spell,rows,matches,median}
  }).sort((a,b)=>(b.median??-1)-(a.median??-1))
}

export function pressure(data:Playback,id:string,duration:number) {
  const bins=Array.from({length:Math.ceil(duration/15000)},(_,i)=>({
    at:i*15000,damage:0,heal:0,mana:null as number|null,sample:-1,casts:new Set<string>()
  }))
  const bin=(at:number)=>bins[Math.min(bins.length-1,Math.floor(at/15000))]
  for (const [at,kind,source,,,spell,amount] of data.events) {
    const r=bin(at)
    if (!r) continue
    if(kind==='damage') r.damage+=amount??0
    if(source!==id) continue
    if(kind==='heal') r.heal+=amount??0
    if(kind==='cast' && /mana tide|innervate|divine favor|tranquility|divine illumination|nature.s swiftness|mana potion|lay on hands|power infusion|divine hymn|divine plea|shadowfiend/i.test(spell)) r.casts.add(spell)
  }
  for(const s of data.samples??[]) {
    const r=bin(s.at)
    if (r && s.id===id && s.mana!=null && s.at>=r.sample) {
      r.sample=s.at
      r.mana=s.mana
    }
  }
  return bins
}
