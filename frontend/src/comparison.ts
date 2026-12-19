import type { Attempt } from './progression'
import type { Playback } from './support'

export function partners(pulls:Attempt[], a:Attempt) {
  return pulls.filter(b=>a.id!==b.id && a.boss===b.boss && a.boss.trim() &&
    Number.isFinite(a.difficulty) && a.difficulty===b.difficulty &&
    typeof a.kill==='boolean' && typeof b.kill==='boolean' && a.duration>0 && b.duration>0)
}

function visits(pull:Attempt) {
  const counts=new Map<string,number>()
  return pull.phases.map(({phase,at})=>{
    const visit=(counts.get(phase)??0)+1
    counts.set(phase,visit)
    return {label:'Phase '+phase+' · visit '+visit,at}
  })
}

export function alignments(a:Attempt,b:Attempt) {
  const rightStarts=new Map(visits(b).map(v=>[v.label,v.at]))
  const modes=[{label:'Elapsed time',left:0,right:0,duration:Math.min(a.duration,b.duration)}]
  for(const {label,at:left} of visits(a)){
    const right=rightStarts.get(label)
    if(right===undefined || !Number.isFinite(left) || !Number.isFinite(right) || left<0 || right<0) continue
    const duration=Math.min(a.duration-left,b.duration-right)
    if(duration>0) modes.push({label,left,right,duration})
  }
  return modes
}

export function comparisonRows(pull:Attempt,data:Playback,id:string,start:number,duration:number) {
  const inside=(t:number)=>t>=start && t<=start+duration
  const names=new Map(pull.roster.map(p=>[p.id,p.name]))
  return [
    ...pull.events.filter(e=>e.kind==='death' && inside(e.at)).map(e=>({
      at:e.at,kind:'Death',text:(names.get(e.id)??'Unknown')+' · '+e.ability})),
    ...data.events.filter(e=>e[1]==='cast' && e[2]===id && inside(e[0])).map(e=>({
      at:e[0],kind:'Cast',text:e[5]})),
    ...(data.support?.spikes??[]).filter(s=>inside(s.at)).map(s=>({
      at:s.at,kind:'Spike',text:s.damage.toLocaleString()+' damage · '+s.targets+' targets'}))
  ].sort((a,b)=>a.at-b.at)
}
