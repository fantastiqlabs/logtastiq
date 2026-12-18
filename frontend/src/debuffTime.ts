export function debuffTime(
  events: { timestamp: number; type: string; sourceID: number; targetID: number; abilityGameID: number; targetInstance?: number }[],
  player: number,
  start: number,
  duration: number
): { ability: number; target: number; instance: number; percent: number }[] {
  if(!(duration>0)||!Number.isFinite(start))return []
  const end=start+duration
  const active=new Map<string,number>()
  const totals=new Map<string,{ability:number;target:number;instance:number;percent:number}>()
  for(const e of events.filter(e=>Number.isFinite(e.timestamp)&&e.sourceID===player&&e.abilityGameID>0&&e.targetID>0&&
      ['applydebuff','refreshdebuff','removedebuff'].includes(e.type)).sort((a,b)=>a.timestamp-b.timestamp)){
    if(e.timestamp>end)break
    const instance=e.targetInstance??0
    const key=[e.abilityGameID,e.targetID,instance].join(':')
    const at=Math.max(start,e.timestamp)
    if(e.type!=='removedebuff'){
      if(!active.has(key))active.set(key,at)
      if(!totals.has(key))totals.set(key,{ability:e.abilityGameID,target:e.targetID,instance,percent:0})
    }else if(active.has(key)){
      totals.get(key)!.percent+=100*(at-active.get(key)!)/duration
      active.delete(key)
    }
  }
  for(const [key,from] of active)totals.get(key)!.percent+=100*(end-from)/duration
  return [...totals.values()].filter(x=>x.percent>0).sort((a,b)=>b.percent-a.percent)
}
