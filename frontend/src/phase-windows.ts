import type {Review} from './coverage'
import type {Attempt} from './progression'

type Marker = {phase:number|string; at:number}
export type Window = {key:string; start:number; end:number}
export type Gap = {start:number; end:number; dead:boolean}
export function phaseWindows(markers:Marker[],duration:number):Window[] {
  if(!Number.isFinite(duration)||duration<=0)return []
  const full=[{key:'pull',start:0,end:duration}]
  const ordered=markers.filter(m=>m.at>=0&&m.at<duration&&Number.isFinite(m.at)&&/^\d+$/.test(String(m.phase)))
    .sort((a,b)=>a.at-b.at)
  if(!ordered.length)return full
  const starts=new Map<number,string>()
  const occurrences=new Map<string,number>()
  if(ordered[0].at>0)starts.set(0,'opening')
  for(const {at,phase} of ordered){
    const id=String(phase)
    if(starts.has(at)){
      if(starts.get(at)!.split('.')[0]!==id)return full
      continue
    }
    const n=(occurrences.get(id)??0)+1
    occurrences.set(id,n)
    starts.set(at,id+'.'+n)
  }
  const points=[...starts]
  return points.map(([start,key],i)=>({key,start,end:points[i+1]?.[0]??duration}))
}

export function elapsedWindows(duration:number,step:number):Window[]{
  if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(step)||step<1000)return []
  const rows=Array.from({length:Math.ceil(duration/step)},(_,i)=>({
    key:'time'+i,start:i*step,end:Math.min(duration,(i+1)*step)
  }))
  const tail=rows[rows.length-1]
  if(rows.length>1&&tail.end-tail.start<Math.min(5000,step)){
    rows.pop()
    rows[rows.length-1].end=duration
  }
  return rows
}

export function castTimes(data:Review,id:string,duration:number){
  if(data.incomplete.includes('casts')||!data.players.some(p=>p.id===id))return null
  return data.events.filter(([at,kind,source,,,name])=>kind==='cast'&&source===id&&at>=0&&at<duration&&
    !/^(attack|melee|auto shot|shoot|auto attack)$/i.test(name)).map(e=>e[0]).sort((a,b)=>a-b)
}

export function castRate(times:number[],w:Window) {
  const count=times.filter(t=>t>=w.start&&t<w.end).length
  return {count,rate:w.end-w.start>=5000?count*60000/(w.end-w.start):null}
}

export function referenceWindow(w:Window,duration:number,markers:Marker[]){
  if(w.key.startsWith('time'))return w.end<=duration?w:null
  if(w.key==='pull')return {key:'pull',start:0,end:duration}
  return phaseWindows(markers,duration).find(p=>p.key===w.key)??null
}

// A resurrection stream is required to bound death time. A later cast proves a
// missing resurrection, so leave that interval unclassified.
export function castGaps(times:number[],duration:number,attempt:Attempt|undefined,id:string,threshold:number){
  const dead:Gap[]=[]
  let since:number|undefined
  if(attempt?.revives){
    for(const e of attempt.events){
      if(e.id!==id||e.at<0||e.at>duration)continue
      if(e.kind==='death')since=e.at
      if(e.kind==='revive'&&since!==undefined){
        dead.push({start:since,end:e.at,dead:true})
        since=undefined
      }
    }
    if(since!==undefined)dead.push({start:since,end:duration,dead:true})
  }
  const verified=dead.filter(d=>d.end>d.start&&!times.some(t=>t>d.start&&t<d.end))
  const gaps:Gap[]=[]
  const edges=[0,...times,duration]
  for(let i=1;i<edges.length;i++){
    const start=edges[i-1],end=edges[i]
    if(end-start<threshold)continue
    let cursor=start
    for(const d of verified){
      if(d.start>=end||d.end<=cursor)continue
      if(cursor<d.start)gaps.push({start:cursor,end:d.start,dead:false})
      cursor=Math.min(d.end,end)
      gaps.push({start:Math.max(start,d.start),end:cursor,dead:true})
    }
    if(cursor<end)gaps.push({start:cursor,end,dead:false})
  }
  return gaps
}

export function clipGaps(gaps:Gap[],window:Window){
  return gaps.map(g=>({...g,start:Math.max(g.start,window.start),end:Math.min(g.end,window.end)}))
    .filter(g=>g.start<g.end)
}
