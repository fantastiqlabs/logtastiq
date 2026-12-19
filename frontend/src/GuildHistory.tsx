import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {efficiency,type Night} from './efficiency'
import {stamp,type Attempt} from './progression'
import {compact,encounter,trends,validNight,type Metric,type SavedNight} from './history'
import {LogLink} from './LogLink'
import {GuildProgress} from './GuildProgress'
import './history.css'

const date=(when:string)=>new Date(when).toLocaleDateString()
export default function GuildHistory({night,site,load,updated}:{night:Night&{guild:string|null};site:string;load:(c:string)=>Promise<Attempt[]>;updated:number}){
  const key='logtastiq.nights.v1.'+site
  function read():SavedNight[]{
    const list=JSON.parse(localStorage.getItem(key)??'[]')
    if(!Array.isArray(list)||!list.every(validNight))throw Error('Unknown data')
    return list
  }
  const [saved,setSaved]=useState<SavedNight[]|null>(()=>{try{return read()}catch{return null}})
  const [error,setError]=useState('')
  const [group,setGroup]=useState(saved?.find(n=>n.code===night.code)?.group??night.guild??'My raids')
  const [choice,setChoice]=useState('')
  const report=useQuery({queryKey:['progression',night.code,updated],queryFn:()=>load(night.code),staleTime:60000,retry:false})
  const zone=night.zone??'Unknown zone'
  const previous=saved?.find(n=>n.code===night.code)
  const [metrics,setMetrics]=useState<Record<number,Record<string,Metric>>>({})
  const [busy,setBusy]=useState(false)
  const [confirmation,setConfirmed]=useState<boolean>()
  const attempts=report.data??[]
  const full=!!night.zone&&attempts.length>0&&attempts.length===night.fights.filter(f=>f.encounter_id>0).length&&
    attempts.every(p=>p.kill!==null&&p.duration>0&&p.rosterComplete&&p.roster.length&&p.difficulty!=null)
  const pulls=compact(attempts,metrics)
  let unchanged=previous?.complete===true&&previous.pulls.length===pulls.length
  for(const p of pulls){
    const prior=previous?.pulls.find(x=>x.id===p.id&&x.duration===p.duration&&encounter(x)===encounter(p)&&x.kill===p.kill)
    if(!prior)unchanged=false
    if(prior&&p.id&&!metrics[p.id])for(const m of p.members){
      m.metric=prior.members.find(x=>x.actor===m.actor&&x.name===m.name&&x.job===m.job)?.metric
    }
  }
  const confirmed=confirmation??unchanged
  const current={code:night.code,zone,group:group.trim(),date:night.start_time,combat:night.duration_ms?Math.round(100*efficiency(night).combat/night.duration_ms):0,complete:full&&confirmed,pulls}
  const savedHere=saved?.some(n=>n.code===night.code)
  function edit(remove?:string){
    try{
      const rest=read().filter(n=>n.code!==(remove??night.code))
      const next=remove?rest:[...rest,current]
      if(!next.every(validNight))throw Error('Invalid report')
      localStorage.setItem(key,JSON.stringify(next))
      setSaved(next);setError('')
    }catch{setError('Could not update history. Check browser storage and space.')}
  }
  const nights=[...(saved??[]).filter(n=>n.code!==night.code&&n.zone===zone&&n.group===current.group&&night.zone),current]
  const names=[...new Set(nights.flatMap(n=>n.pulls.map(encounter)))]
  const boss=names.includes(choice)?choice:names[0]??''
  const pending=pulls.filter(p=>encounter(p)===boss&&p.id&&!metrics[p.id]&&!p.members.every(m=>m.metric))
  async function loadMetrics(){
    setBusy(true)
    setError('')
    try{
      for(const p of pending){
        const response=await fetch('/api/reports/'+night.code+'/fights/'+p.id+'/guild-progress?site='+site)
        if(!response.ok)throw Error()
        const data=await response.json()
        setMetrics(old=>({...old,[p.id!]:data}))
      }
    }catch{setError('Player data unavailable. Loaded pulls are retained. Try again later.')}
    finally{setBusy(false)}
  }
  const {rows,players}=trends(nights,boss)
  const fastest=Math.min(...rows.map(n=>n.best??Infinity))
  const peak=Math.max(1,...rows.map(n=>n.wipes))
  return <section className="review guild-history">
    <h3>Guild Progress · {zone}</h3>
    <p>This report is previewed automatically. Saving stores report codes, dates, roster names, classes, pull outcomes, death causes and any loaded character IDs, roles, specs, output and potion use on this browser profile. Anyone using it can see them. Use the same group name across nights.</p>
    <label><input type="checkbox" checked={full&&confirmed} disabled={!full} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this is a complete night for records</label>
    {!full&&<p>Records require completed pulls with known difficulty, zone and full rosters.</p>}
    <div className="review-controls"><label>Group <input value={group} maxLength={60} list="saved-teams" onChange={e=>setGroup(e.target.value)}/></label>
      <datalist id="saved-teams">{[...new Set(saved?.map(n=>n.group))].map(g=><option key={g}>{g}</option>)}</datalist>
      <button disabled={busy||!saved||!current.group||!current.pulls.length||report.isFetching} onClick={()=>edit()}>{savedHere?'Update saved night':'Save this night'}</button>
      <strong role="status">{saved?.length??0} saved · {site}</strong></div>
    {(!saved||error)&&<p role="alert">{error||'Saved history unavailable. Browser storage is disabled or unreadable.'}</p>}
    {!!saved?.length&&<details><summary>Manage saved nights</summary>{saved.map(n=><p key={n.code}>
      <a href={'/reports/'+n.code+'?site='+site}>{date(n.date)} · {n.group} · {n.zone}</a> <button onClick={()=>edit(n.code)}>Remove</button></p>)}</details>}
    {report.isError?<button onClick={()=>report.refetch()}>Retry history</button>:report.isLoading?<p>Reading pulls…</p>:!rows.length?<p>No completed encounters.</p>:<>
      <div className="review-controls"><label>Encounter <select value={boss} onChange={e=>setChoice(e.target.value)}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
        <strong>{rows.length} matching nights · Fastest kill {Number.isFinite(fastest)?stamp(fastest):'—'}</strong></div>
      <button disabled={busy||!pending.length} onClick={loadMetrics}>{busy?'Loading player data…':'Load player data ('+pending.length+' pulls)'}</button>
      <p>Loads each pending pull for this encounter from Warcraft Logs. Save or update this night to keep the results.</p>
      <GuildProgress nights={nights} boss={boss} site={site}/>
      <h4>Boss kills and wipes</h4>
      <p>Same group, zone, boss and difficulty. Combat share covers the whole report and depends on logged trash. Composition counts unique participants across boss pulls.</p>
      <div className="review-scroll"><table><thead><tr><th>Night</th><th>Kill times</th><th>Best confirmed kill</th><th>Wipes</th><th>Combat share</th><th>Roster</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.code}><td>{date(r.date)}{r.code===night.code?' · current':''}<LogLink site={site} code={r.code}/></td>
          <td>{r.pulls.filter(p=>encounter(p)===boss&&p.kill).map(p=>stamp(p.duration)).join(', ')||'—'}</td>
          <td>{r.best===null?'—':<>{stamp(r.best)}{r.best===fastest?' ★':''}<meter aria-label="Kill duration" min={0} max={Math.max(1,...rows.map(n=>n.best??0))} value={r.best}/></>}</td>
          <td>{r.wipes}<meter aria-label="Wipes" min={0} max={peak} value={r.wipes}/></td>
          <td>{r.combat}%<meter aria-label="Combat share" min={0} max={100} value={r.combat}/></td>
          <td><details><summary>{r.size} players</summary>{[...r.classes].map(([k,v])=><div key={k}>{k} · {v}</div>)}</details></td></tr>)}</tbody></table></div>
      <h4>Attendance</h4>
      <p>Attendance across all pulls uses exact name and class, including older saves without character IDs.</p>
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>Nights</th><th>Last seen</th></tr></thead>
        <tbody>{players.map((p,i)=><tr key={i}><td>{p.name} · {p.job}</td><td>{p.records.length} / {rows.length}</td>
          <td>{date(p.last.date)}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
