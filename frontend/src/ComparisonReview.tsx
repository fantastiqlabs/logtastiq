import {useMemo,useState} from 'react'
import {alignments,comparisonRows,partners} from './comparison'
import {locationAt,positions,windows} from './practice'
import {stamp,type Attempt} from './progression'
import {useReplay} from './replay'
import type {Playback} from './support'
import {Track,Transport,useClock} from './Transport'

type Props={pulls:Attempt[];initial:number;code:string;site?:string}
const label=(p:Attempt)=>p.boss+' #'+p.id+' · '+(p.kill?'Kill':'Wipe')+' · '+stamp(p.duration)+' · difficulty '+p.difficulty

export function ComparisonReview({pulls,initial,code,site}:Props){
  const [first,setFirst]=useState(initial)
  const [second,setSecond]=useState<number>()
  const choices=useMemo(()=>pulls.filter(p=>partners(pulls,p).length),[pulls])
  const a=choices.find(p=>p.id===first)??choices[0]
  const matches=a?partners(choices,a):[]
  const b=matches.find(p=>p.id===second)??matches[0]
  const left=useReplay(site,code,a,true)
  const right=useReplay(site,code,b,true)
  if(!a||!b) return <p>Comparison needs two completed pulls with the same boss and known difficulty in this report.</p>
  return <>
    <div className="review-controls">
      <label>Left pull <select value={a.id} onChange={e=>{setFirst(+e.target.value);setSecond(undefined)}}>
        {choices.map(p=><option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>
      <label>Right pull <select value={b.id} onChange={e=>setSecond(+e.target.value)}>
        {matches.map(p=><option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>
    </div>
    {left.isError||right.isError?<p role="alert">Replay unavailable for #{left.isError?a.id:b.id}.
      <button onClick={()=>{if(left.isError) left.refetch();if(right.isError) right.refetch()}}>Retry</button></p>:
      left.data&&right.data?<Pair key={a.id+'-'+b.id} a={a} b={b} left={left.data} right={right.data}
        report={'https://'+site+'.warcraftlogs.com/reports/'+code}/>:
      <p role="status">Loading both replays…</p>}
  </>
}

type PairProps={a:Attempt;b:Attempt;left:Playback;right:Playback;report:string}
function Pair(props:PairProps){
  const {a,b,left,right}=props
  const modes=alignments(a,b)
  const [mode,setMode]=useState('')
  const [selected,setSelected]=useState('')
  const sync=modes.find(m=>m.label===mode)??modes[0]
  const common=left.players.filter(p=>right.players.some(q=>q.id===p.id))
  const id=common.find(p=>p.id===selected)?.id??common[0]?.id??''
  return <>
    <div className="review-controls">
      <label>Align by <select value={sync.label} onChange={e=>setMode(e.target.value)}>
        {modes.map(m=><option key={m.label}>{m.label}</option>)}</select></label>
      {id?<label>Compare player <select value={id} onChange={e=>setSelected(e.target.value)}>
        {common.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>:
        <p>No shared player for casts or positions.</p>}
    </div>
    <p>{modes.length===1?'No matching phase visits. ':''}Both clocks stop at the first pull end. Bars show raid damage taken in three-second windows, scaled to each pull’s peak.</p>
    <Synced key={JSON.stringify(sync)} {...props} sync={sync} id={id}/>
  </>
}

type Sync=ReturnType<typeof alignments>[number]
function Synced({a,b,left,right,report,sync,id}:PairProps & {sync:Sync;id:string}){
  const clock=useClock(0,sync.duration)
  const shared={report,id,at:clock.at,seek:clock.seek,duration:sync.duration}
  return <div>
    <div className="playback"><Transport {...clock}/>
      {clock.at===sync.duration&&<strong>End of shared playback</strong>}
    </div>
    <div className="practice-grid comparison">
      <Timeline {...shared} pull={a} data={left} start={sync.left}/>
      <Timeline {...shared} pull={b} data={right} start={sync.right}/>
    </div>
  </div>
}

type Side={report:string;id:string;at:number;seek:(ms:number)=>void;duration:number;pull:Attempt;data:Playback;start:number}
function Timeline({report,id,at,seek,duration,pull,data,start}:Side){
  const now=start+at
  const bins=useMemo(()=>windows(data.events.map(([t,...rest])=>[t-start,...rest]),'damage','',duration),[data,start,duration])
  const bucket=Math.min(bins.length-1,Math.floor(at/3000))
  const points=useMemo(()=>positions(data.samples??[]),[data])
  const point=locationAt(points,id,now)
  const rows=useMemo(()=>comparisonRows(pull,data,id,start,duration),[pull,data,id,start,duration])
  const next=rows.findIndex(r=>r.at>now)
  const focus=(next===-1?rows.length:next)-1
  const gaps=[...data.incomplete]
  if(!pull.rosterComplete) gaps.push('unconfirmed roster')
  if(!data.support) gaps.push('spike analysis unavailable')
  if(id&&!rows.some(r=>r.kind==='Cast')) gaps.push('no player casts in range')
  return <section>
    <h4><a href={report+'#fight='+pull.id} target="_blank" rel="noreferrer">Pull #{pull.id} ↗</a> · {stamp(now)} / {stamp(pull.duration)}</h4>
    {!!gaps.length&&<p>Coverage gaps · {gaps.join(', ')}. Counts may be partial.</p>}
    <Track bins={bins} label="Damage taken" {...{bucket,seek}}/>
    <p>{point?'Map '+point.map+' · X '+point.x+' · Y '+point.y+' · '+((now-point.at)/1000).toFixed(1)+'s ago':'No position sample in the last 3s'}</p>
    {!rows.length&&<p>No recorded events in this interval.</p>}
    {rows.slice(Math.max(0,focus-2),focus+6).map((r,i)=>
      <button className="practice-event" data-kind={r.kind} key={i} onClick={()=>seek(r.at-start)}
        aria-current={r===rows[focus]||undefined}>{stamp(r.at)} · {r.kind} · {r.text}</button>)}
  </section>
}
