import type { EventRow } from './coverage'
import type { Attempt } from './progression'

export type Snapshot={linkedFrom?:number;id:string;at:number;x?:number|null;y?:number|null;map?:number|null;mana?:number|null}
export function practiceNotes(pulls:Attempt[],current:Attempt) {
  const groups=new Map<string,{pull:number;at:number}[]>()
  for (const p of pulls) {
    if (p.kill!==false || p.boss!==current.boss || p.difficulty!==current.difficulty) continue
    const seen=new Set<string>()
    for (const e of p.events) {
      if (e.kind!=='death'||!e.ability||e.ability==='Unknown ability'||seen.has(e.ability)) continue
      seen.add(e.ability)
      const list=groups.get(e.ability)??[]
      list.push({pull:p.id,at:e.at})
      groups.set(e.ability,list)
    }
  }
  return [...groups].filter(([,list])=>list.length>=2).sort((a,b)=>b[1].length-a[1].length).slice(0,3)
}

export function windows(events:EventRow[],kind:string,id:string,duration:number,enemy='') {
  const bins=Array<number>(Math.max(1,Math.ceil(duration/3000))).fill(0)
  for(const [at,k,source,target,,,amount] of events) {
    if (k!==kind||at<0||at>duration||!amount) continue
    if (id && (kind==='damage'?target:source)!==id) continue
    if (enemy && target!==enemy) continue
    bins[Math.min(bins.length-1,Math.floor(at/3000))]+=amount
  }
  return bins
}

export function movement(rows:Snapshot[],at:number) {
  const seen=rows.filter(s=>s.at<=at && s.x!=null && s.y!=null && (s.x!==0||s.y!==0))
  const a=seen[seen.length-2],b=seen[seen.length-1]
  if(!a||!b||a.map!==b.map||a.at===b.at) return null
  return {start:a.at,end:b.at,changed:a.x!==b.x||a.y!==b.y}
}

export function targetSwaps(casts:EventRow[]) {
  let last=''
  return casts.filter(e=>{
    if (!e[3]||['0','-1','None'].includes(e[3])||e[4]==='Unknown'||e[3]===e[2]) return false
    const changed=!!last && last!==e[3]
    last=e[3]
    return changed
  })
}

export type Position=Snapshot&{x:number;y:number;map:number}
export function positions(samples:Snapshot[]){
  return samples.filter((s):s is Position=>Number.isFinite(s.map)&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&
    (s.x!==0||s.y!==0)&&Number.isFinite(s.at)).sort((a,b)=>a.at-b.at)
}
export function locationAt(rows:Position[],id:string,at:number){
  for(let i=rows.length-1;i>=0;i--){const s=rows[i];if(at-s.at>3000)break;if(s.id===id&&s.at<=at)return s}
}
