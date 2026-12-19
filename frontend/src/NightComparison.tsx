import {useState} from 'react'
import {useQueries} from '@tanstack/react-query'
import {type Night,clock} from './efficiency'
import {type SavedNight,validNight} from './history'
import {timingRows,timingRow} from './raidTiming'
import {BoxPlot} from './Goal'
import {average,spread} from './averages'
import {LogLink} from './LogLink'

const metrics=[['total','Raid duration'],['kills','Boss kills'],['wipes','Wipes'],['trash','Trash'],['gaps','Out of combat']] as const
const precise=(ms:number)=>ms<3600000?clock(ms):clock(ms)+' '+Math.round(ms/1000)%60+'s'
function savedCodes(night:Night,site:string){
  try{
    const saved:SavedNight[]=JSON.parse(localStorage.getItem('logtastiq.nights.v1.'+site)??'[]')
    return saved.filter(s=>validNight(s)&&s.zone===night.zone&&s.code!==night.code).map(s=>s.code).slice(0,10)
  }catch{return []}
}
export default function NightComparison({night,site,load}:{night:Night;site:string;load:(code:string)=>Promise<Night>}){
  const [text,edit]=useState('')
  const [codes,compare]=useState<string[]>([])
  const [error,setError]=useState('')
  const [strict,toggle]=useState(false)
  const reports=useQueries({queries:codes.map(code=>({queryKey:['pace',site,code],queryFn:()=>load(code),retry:false,staleTime:900000,refetchOnWindowFocus:false}))})
  const candidates=reports.flatMap(q=>q.data?[q.data]:[])
  const all=timingRows(night,candidates,false)
  const rows=all.filter(r=>!strict||r.complete)
  const current=timingRow(night)
  const defaults=savedCodes(night,site)
  function submit(value:string){
    const tokens=value.trim().split(/[\s,]+/).filter(Boolean)
    const items=tokens.map(t=>t.match(/^(?:https:\/\/(?:[\w-]+\.)?warcraftlogs\.com\/reports\/)?([a-zA-Z0-9]{16})(?:[/?#].*)?$/i)?.[1]??'')
    const list=[...new Set(items)].filter(c=>c!==night.code)
    if(!list.length||list.includes('')||list.length>10){setError('Enter 1 to 10 other Warcraft Logs report codes or links.');return}
    setError('')
    compare(list)
  }
  return <section className="review pace night-compare">
    <h3>Compare raid times</h3>
    <p>Match {night.zone??'this zone'} reports with the same confirmed boss kills and difficulties. Each report counts once. Partial routes may match if they cover exactly the same bosses.</p>
    <details><summary>Which kills must match?</summary>
      <ul>{[...new Set(night.fights.filter(f=>f.encounter_id>0&&f.kill===true).map(f=>f.name+' · difficulty '+(f.difficulty??'unknown')))].map(name=><li key={name}>{name}</li>)}</ul>
      <p>Choose a report with a kill for every attempted boss and the same set of kills as this report.</p>
    </details>
    <form onSubmit={e=>{e.preventDefault();submit(text)}}>
      <textarea aria-label="Raid reports" rows={2} placeholder="Paste up to 10 Warcraft Logs links or codes, one per line" value={text} onChange={e=>edit(e.target.value)}/>
      <div className="review-controls"><button type="submit">Compare raids</button>
      {!!defaults.length&&<button type="button" onClick={()=>{edit(defaults.join('\n'));submit(defaults.join('\n'))}}>Use saved nights ({defaults.length})</button>}
      <label><input type="checkbox" checked={strict} onChange={e=>toggle(e.target.checked)}/> Exclude incomplete trash records</label></div>
    </form>
    {error&&<p role="alert">{error}</p>}
    {!current&&<p>No comparable timeline for this report. Check for unfinished bosses, missing times or overlapping fights.</p>}
    {codes.length>0&&<p role="status">{reports.some(q=>q.isFetching)?'Loading reports… ':''}{rows.length} matched · {candidates.length-all.length} different or invalid · {all.length-rows.length} excluded · {reports.filter(q=>q.isError).length} unavailable</p>}
    {current&&codes.length>0&&!rows.length&&!reports.some(q=>q.isFetching)&&<p>{all.length?'Clear “Exclude incomplete trash records” to include reports with unknown trash times.':'Check report access, boss kills and difficulty under Report details.'}</p>}
    {current&&<><p>● This raid · ◆ Mean · ▼ P80 (shorter times). Boxes show the middle half of at least three runs. Gaps include travel and breaks. Without trash records, trash and gap times are unknown.</p>
      <div className="review-scroll"><table><thead><tr><th>Segment</th><th>This raid</th><th>Mean</th><th>Gap</th><th>Runs</th><th>P80</th><th>Distribution</th></tr></thead>
      <tbody>{metrics.map(([key,label])=>{
        const get=(r:NonNullable<typeof current>)=>!r.complete&&(key==='gaps'||key==='trash')?null:r[key]
        const values=rows.map(get), {value,n}=average(values), range=spread(values,80,true), here=get(current)
        const diff=value!==null&&here!==null?here-value:null
        return <tr key={key}><th>{label}</th><td>{here===null?'—':precise(here)}</td><td>{value===null?'—':precise(value)}</td>
          <td>{diff===null?'—':(diff>0?'+':diff<0?'−':'')+precise(Math.abs(diff))}</td><td>{n}</td><td>{range?precise(range.goal):'—'}</td>
          <td>{range&&here!==null&&value!==null?<BoxPlot range={range} current={here} mean={value} format={precise}/>:'—'}</td></tr>
      })}</tbody></table></div></>}
    {codes.length>0&&<details><summary>Report details</summary>{codes.map((code,i)=>{
      const r=all.find(a=>a.code===code)
      return <p key={code}><LogLink site={site} code={code} label={code}/> {reports[i].isError?'Unavailable':reports[i].isFetching?'Loading':!r?'Different boss set, zone or invalid timeline':precise(r.total)+(r.complete?'':' · incomplete trash records')}</p>
    })}</details>}
  </section>
}
