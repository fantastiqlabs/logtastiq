import {useMemo,useState} from 'react'
import {positions,locationAt,type Position} from './practice'
import {type Attempt,stamp} from './progression'
import type {Playback} from './support'

export function FightMap({data,pull,id,at,seek}:{data:Playback;pull:Attempt;id:string;at:number;seek:(t:number)=>void}){
  const [selected,set]=useState<number|null>(null)
  const points=useMemo(()=>positions(data.samples??[]),[data])
  const events=useMemo(()=>[
    ...data.events.filter(e=>e[1]==='dispel'||e[1]==='interrupt').map(e=>({t:e[0],kind:e[1],source:e[2],target:e[3],spell:e[5]})),
    ...pull.events.filter(e=>e.kind==='death').map(e=>({t:e.at,kind:'death',source:'',target:e.id,spell:e.ability}))
  ].sort((a,b)=>a.t-b.t),[pull,data])
  const event=selected!==null&&events[selected]?.t===at?events[selected]:null
  const focus=event?.kind==='interrupt'?event.source:event?.target||id
  const position=locationAt(points,focus,at)
  const sameMap=useMemo(()=>points.filter(s=>s.map===position?.map),[points,position?.map])
  const name=(key:string)=>data.players.find(p=>p.id===key)?.name??'Unknown'
  const distance=data.distance
  const estimate=distance?.players[focus]
  const coords=(s?:Position)=>s?'X '+s.x+' · Y '+s.y+' · '+((at-s.at)/1000).toFixed(2)+'s earlier':'No recent coordinates'
  const last=sameMap.filter(s=>s.id===focus&&s.at<=at&&at-s.at<=10000)
  const xs=sameMap.map(p=>p.x),ys=sameMap.map(p=>p.y)
  const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
  const scale=Math.min(450/Math.max(1,right-left),260/Math.max(1,top-bottom))
  const x=(p:Position)=>250+(p.x-(left+right)/2)*scale
  const y=(p:Position)=>150-(p.y-(top+bottom)/2)*scale
  return <details className="fight-map"><summary>Fight map · movement, dispels and deaths</summary>
    <p>Relative positions from cast samples, in raw log coordinates. Dots expire after 3 seconds. Trails connect verified samples only.</p>
    <p><strong>Distance · {name(focus)}</strong> · {estimate?.yards==null
      ? <small>Unreliable</small> : <>≈ {estimate.yards} yd observed</>}
      {distance && estimate ? <>
        {' · '}{estimate.positions} positions · {estimate.calibrated} with verified map, floor and scale
        {' · '}{(estimate.coveredMs/1000).toFixed(1)} of {(distance.durationMs/1000).toFixed(1)} s covered
        {!distance.complete && ' · Cast or death stream incomplete'}
      </> : ' · Coverage unavailable'}
    </p>
    <p>{distance?.winners.length
      ? <>Longest observed path · {distance.winners.map(name).join(', ')}</>
      : 'Distance award skipped. Requires at least two players, verified movement and 90% time coverage for every player.'}</p>
    <div className="map-columns"><div>
      {position?<svg viewBox="0 0 500 300" role="img" aria-label={'Position samples for '+name(focus)}>
        {last.map((s,i)=>i>0&&s.linkedFrom===last[i-1].at?<line key={i} stroke="#ffda8b" strokeWidth={2} x1={x(last[i-1])} y1={y(last[i-1])} x2={x(s)} y2={y(s)}/>:null)}
        {data.players.map(p=>{
          const s=locationAt(points,p.id,at)
          return s&&s.map===position.map?<circle key={p.id} cx={x(s)} cy={y(s)} r={5} fill={event?.source===p.id?'#fb91aa':'#90dac9'}><title>{p.name} · {coords(s)}</title></circle>:null
        })}
        <circle cx={x(position)} cy={y(position)} r={9} fill="none" stroke="#ffda8b" strokeWidth={3}/>
      </svg>:<p>{points.length?'No recent sample here. Select an event or advance the replay.':'This pull has no usable position samples.'}</p>}
      <strong>{name(focus)} · {coords(position)}</strong>
      {event?.kind==='dispel'&&<p>Dispelled by {name(event.source)} · {coords(locationAt(points,event.source,at))}</p>}
      <p>Gold ring · focused player. Pink · event source. Mint · raid.</p>
    </div><div className="review-scroll">
      {!events.length&&<p>No dispels, interrupts or deaths recorded.</p>}
      {events.map((e,i)=><button key={i} aria-pressed={event===e} onClick={()=>{set(i);seek(e.t)}}>{stamp(e.t)} · {e.kind} · {e.spell} · {name(e.kind==='interrupt'?e.source:e.target)}</button>)}
    </div></div>
  </details>
}
