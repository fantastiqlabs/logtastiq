import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import type {Review} from './coverage'
import type {Peer} from './deficits'
import {stamp,type Attempt} from './progression'
import {castGaps,castRate,castTimes,clipGaps,elapsedWindows,phaseWindows,referenceWindow} from './phase-windows'
import {LogLink} from './LogLink'

const colors={'Unclassified':'#8b99ae','Death':'#da786c','Forced downtime':'#aa91e5','Target unavailable':'#dfad58','Optional movement':'#58beba','Assignment':'#739feb'}
type Reason=keyof typeof colors
const editable=(Object.keys(colors) as Reason[]).filter(k=>k!=='Death')
const peerKey=(p:Peer)=>[p.ref.report_code,p.ref.fight.fight_id,p.id].join('-')
const clock=(ms:number)=>stamp(Math.round(ms/100)*100)+'.'+Math.round(ms/100)%10
const seconds=(ms:number)=>(ms/1000).toFixed(1)+'s'
const phaseLabel=(key:string)=>key==='opening'?'Opening':key==='pull'?'Full pull':
  key.startsWith('time')?'Window '+(Number(key.slice(4))+1):'Phase '+key.split('.')[0]+' · visit '+key.split('.')[1]

async function read<T>(path:string,site:string,signal:AbortSignal):Promise<T>{
  const res=await fetch('/api/reports/'+path+'?site='+site,{signal})
  if(!res.ok)throw Error('Report unavailable')
  return res.json()
}
function useHistory(code:string,site:string,enabled:boolean){
  return useQuery({queryKey:['phase-history',site,code],enabled,retry:false,staleTime:300000,
    queryFn:async({signal})=>(await read<{attempts:Attempt[]}>(code+'/progression',site,signal)).attempts})
}

type Props={replay?:(player:number,at:number)=>void;data:Review;code:string;site:string;id:number;fight:number;duration:number;peers:Peer[];pct:number}
export function PhaseReview({replay,data,code,site,id,fight,duration,peers,pct}:Props){
  const [mode,setMode]=useState('auto')
  const [threshold,setThreshold]=useState(5)
  const [reference,setReference]=useState('')
  const [labels,setLabels]=useState<Record<string,Reason>>({})
  const [selected,select]=useState('')
  const history=useHistory(code,site,true)
  const attempt=history.data?.find(p=>p.id===fight&&p.duration===duration)
  const phases=phaseWindows(attempt?.phases??[],duration)
  const recorded=phases.length>0&&phases[0].key!=='pull'
  const usePhases=mode==='auto'&&recorded
  const windows=usePhases?phases:mode==='pull'?phaseWindows([],duration):elapsedWindows(duration,mode==='auto'?30000:Number(mode))
  const peer=peers.find(p=>peerKey(p)===reference)
  const other=peer?.ref
  const peerHistory=useHistory(other?.report_code??'',site,!!peer&&usePhases)
  const peerPull=peerHistory.data?.find(p=>p.id===other?.fight.fight_id&&p.duration===other.fight.duration_ms)
  const source=other?.report_code+'/fights/'+other?.fight.fight_id+'/class-review'
  const comparison=useQuery({queryKey:['phase-casts',site,source],enabled:!!peer,retry:false,staleTime:900000,
    queryFn:({signal})=>read<Review>(source,site,signal)})
  const times=castTimes(data,String(id),duration)
  const peerTimes=peer&&comparison.data?castTimes(comparison.data,String(peer.id),peer.ref.fight.duration_ms):null
  if(!times?.length||!windows.length)return <p>Complete non-auto cast history is required for this review.</p>
  const gaps=castGaps(times,duration,attempt,String(id),threshold*1000)
  const rows=windows.map(w=>{
    const parts=clipGaps(gaps,w).map(g=>{
      const key=[g.start,g.end].join('-')
      const reason:Reason=g.dead?'Death':labels[key]??'Unclassified'
      return {...g,key,reason}
    })
    const totals=new Map<Reason,number>()
    for(const g of parts)totals.set(g.reason,(totals.get(g.reason)??0)+g.end-g.start)
    const match=other?referenceWindow(w,other.fight.duration_ms,peerPull?.phases??[]):null
    const rate=match&&peerTimes?.length?castRate(peerTimes,match).rate:null
    return {w,parts,totals,peerRate:rate,...castRate(times,w)}
  })
  const chosen=rows.find(r=>r.w.key===selected)??rows.find(r=>r.parts.length)??rows[0]
  return <section className="phase-review">
    <div className="review-controls">
      <label>Split by <select value={mode} onChange={e=>{setMode(e.target.value);select('')}}>
        <option value="auto">{recorded?'Logged phases':'Auto · 30 seconds'}</option>
        <option value="30000">30 seconds</option><option value="60000">60 seconds</option><option value="pull">Full pull</option>
      </select></label>
      <label>Gaps of at least <select value={threshold} onChange={e=>setThreshold(Number(e.target.value))}>
        {[3,5,8,10].map(n=><option key={n} value={n}>{n}s</option>)}</select></label>
      <label>Compare with <select value={peer?reference:''} disabled={!peers.length} onChange={e=>setReference(e.target.value)}>
        <option value="">{peers.length?'Choose a P'+pct+' peer':'No matched kills'}</option>
        {peers.map((p,i)=><option key={peerKey(p)} value={peerKey(p)}>#{i+1} · {p.ref.player_specs[p.id]??'Unknown spec'} · {stamp(p.ref.fight.duration_ms)} · {Math.round(p.dps)} DPS</option>)}
      </select></label>
    </div>
    {history.isLoading?<p role="status">Checking phase markers…</p>:!recorded&&mode==='auto'&&<p>No usable phase markers. Showing elapsed time from pull start.</p>}
    {!usePhases&&mode!=='pull'&&windows.length>0&&windows[windows.length-1].end-windows[windows.length-1].start>(mode==='auto'?30000:Number(mode))&&<p>The final window includes the remaining few seconds.</p>}
    <p>Counts non-auto casts, including support spells. Gaps include the opener and end of the pull. Channels and assignments can explain long gaps. Rates require five seconds.</p>
    {!attempt?.revives&&<p>Resurrection history unavailable. Death time is unclassified.</p>}
    {peer&&<p>{comparison.isFetching||usePhases&&peerHistory.isFetching?'Loading comparison…':!peerTimes?.length?'Peer cast history unavailable.':
      usePhases?'Matched by phase and visit. Missing matches show a dash.':mode==='pull'?'Rates use each full pull.':'Only matching elapsed windows fully covered by the peer are compared.'}
      {' '}<LogLink site={site} code={peer.ref.report_code} fight={peer.ref.fight.fight_id} source={peer.id} tab="casts" label="Peer casts"/></p>}
    <div className="review-scroll"><table><thead><tr><th>Review</th><th>Pull time</th><th>Casts</th><th>Casts/min</th>
      {peer&&<th>Peer/min</th>}<th>Time in gaps</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.w.key}>
        <td><button aria-pressed={r===chosen} onClick={()=>select(r.w.key)}>{phaseLabel(r.w.key)}</button></td>
        <td>{clock(r.w.start)}–{clock(r.w.end)}</td><td>{r.count}</td><td>{r.rate?.toFixed(1)??'—'}</td>
        {peer&&<td>{r.peerRate!=null?r.peerRate.toFixed(1):'—'}</td>}
        <td>{seconds([...r.totals.values()].reduce((a,b)=>a+b,0))}
          <div className="phase-bar">{[...r.totals].map(([k,v])=><span key={k} title={k+' · '+seconds(v)} style={{width:(100*v/(r.w.end-r.w.start))+'%',background:colors[k]}}/>)}</div></td>
      </tr>)}</tbody></table></div>
    <h4>{phaseLabel(chosen.w.key)} · Review gaps</h4>
    {!chosen.parts.length?<p>No gaps at this threshold.</p>:<>
      <div className="phase-totals">{[...chosen.totals].map(([k,v])=><span key={k} style={{borderLeftColor:colors[k]}}>{k} · {seconds(v)}</span>)}</div>
      <p>Death uses recorded events. Label the other intervals only when you know the reason. Labels stay here until you leave this review.</p>
      <div className="phase-assign">{chosen.parts.map(g=><div key={g.key}><label>{clock(g.start)}–{clock(g.end)} · {seconds(g.end-g.start)}
        {g.dead?<strong>Death</strong>:<select value={g.reason} onChange={e=>setLabels({...labels,[g.key]:e.target.value as Reason})}>
          {editable.map(k=><option key={k}>{k}</option>)}</select>}</label>
        {replay&&<button type="button" onClick={()=>replay(id,g.start)} aria-label={'Replay gap at '+clock(g.start)}>Replay</button>}
      </div>)}</div>
    </>}
    <LogLink site={site} code={code} fight={fight} source={id} tab="casts" label="Check casts on Warcraft Logs"/>
  </section>
}
