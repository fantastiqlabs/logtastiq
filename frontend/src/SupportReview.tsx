import {CooldownReview} from './CooldownReview'
import {LogLink} from './LogLink'
import {useMemo, useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {stamp, type Attempt} from './progression'
import {pressure, dispelSummary, type Playback} from './support'
import './support.css'

type Props={data:Playback;pull:Attempt;pulls:Attempt[];seek:(at:number)=>void;load:(id:number,signal:AbortSignal)=>Promise<Playback>;code:string;site:string}
const seconds=(ms:number)=>(ms/1000).toFixed(2)+'s'
const amount=(n:number)=>Math.round(n).toLocaleString()
const mana=(n:number|null|undefined)=>n==null?'—':n+'%'

export function SupportReview({data,pull,pulls,seek,load,code,site}:Props){
  const [view,setView]=useState('Dispels')
  const [other,setOther]=useState(0)
  const [filter,setFilter]=useState(0)
  const [all,setAll]=useState(false)
  const [chosen,setChosen]=useState('')
  const earlier=pulls.filter(p=>p.boss===pull.boss && p.difficulty===pull.difficulty && p.id<pull.id)
  const prior=earlier.find(p=>p.id===other)
  const query=useQuery({queryKey:['replay',site,code,other,prior?.duration],enabled:!!prior && view!=='Dispels',
    queryFn:({signal})=>load(other,signal),retry:false,staleTime:60000,refetchOnWindowFocus:false})
  const previous=prior?query.data:undefined
  const healers=useMemo(()=>{
    const totals=new Map<string,number>()
    for(const [,k,id,,,,n] of data.events) if(k==='heal') totals.set(id,(totals.get(id)??0)+(n??0))
    return [...data.players].filter(p=>totals.has(p.id)||pull.roster.some(m=>m.id===p.id && m.role==='Healer'))
      .sort((a,b)=>(totals.get(b.id)??0)-(totals.get(a.id)??0))
  },[data,pull])
  const healer=chosen||healers[0]?.id||''
  const bins=useMemo(()=>pressure(data,healer,pull.duration),[data,healer,pull.duration])
  const then=useMemo(()=>previous && prior && previous.players.some(p=>p.id===healer)
    ? pressure(previous,healer,prior.duration):undefined,[previous,prior,healer])
  const groups=useMemo(()=>dispelSummary(data.support?.outcomes??[]),[data])
  const visible=groups.filter(g=>(!filter||g.spell===filter)&&(all||g.rows.some(e=>e.outcome==='dispel')))
  const name=(id:string,d=data)=>d.players.find(p=>p.id===id)?.name??'Unknown'
  const jump=(at:number)=><button onClick={()=>seek(at)} title="Seek replay">{stamp(at)}</button>
  const peak=Math.max(1,...bins.map(b=>b.damage),...(then??[]).map(b=>b.damage))
  function spikes(d:Playback,attempt:Attempt) {
    const values=d.support?.spikes??[]
    const partial=d.incomplete.some(k=>k==='hits'||k==='buffs') || d.support?.incompleteBuffs!==false || !Array.isArray(d.support.intervals)
    return <div><h4>Pull #{attempt.id} · {attempt.kill?'Kill':attempt.kill===false?'Wipe':'Partial'}</h4>
      {!values.length && <p>No damage windows recorded.</p>}
      {values.map(s=><details key={s.at}>
        <summary>{stamp(s.at)} · {amount(s.damage)} damage · {partial?'Unknown coverage':s.protected? s.protected+' of '+s.targets+(s.targets===1?' target':' targets')+' with tracked buffs':<strong>No tracked coverage observed</strong>}</summary>
        {attempt.id===pull.id && jump(s.at)}
        {s.hits?.length ? <details><summary>Incoming hits · {s.hits.length}</summary>
          {s.hits.map((hit,i)=><div key={i}>
            {attempt.id===pull.id ? <button onClick={()=>seek(hit.at)}>Jump to {(hit.at/1000).toFixed(3)} s</button> : (hit.at/1000).toFixed(3)+' s'} · {hit.name} {hit.spell ? '#'+hit.spell : ''} · {hit.caster} → {name(hit.target,d)} · {amount(hit.damage)} damage
          </div>)}
        </details> : <p>Individual hit details unavailable.</p>}
        {s.buffs.map((b,i)=><div key={i}>{name(b.target,d)} · {b.name} #{b.spell} · {stamp(b.start)}–{stamp(b.end)} · from {name(b.source,d)}</div>)}
        {!s.buffs.length && <p>No paired defensive recorded at a hit. Other protection may be untracked.</p>}
      </details>)}</div>
  }
  return <section className="support-review">
    <div className="review-controls" aria-label="Raid support">
      <h4>Raid support</h4>
      {['Dispels','Healer mana','Defensives'].map(v=><button key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}
      {view!=='Dispels' && earlier.length>0 && <label>Compare <select aria-label="Earlier pull" value={other} onChange={e=>setOther(+e.target.value)}>
        <option value={0}>This pull only</option>
        {[...earlier].reverse().map(p=><option key={p.id} value={p.id}>Pull #{p.id} · {stamp(p.duration)}</option>)}</select></label>}
    </div>
    <LogLink code={code} site={site} fight={pull.id} source={view==='Healer mana'?healer:undefined}
      tab={view==='Dispels'?'dispels':view==='Healer mana'?'resources':'damage-taken'}/>
    {view!=='Dispels' && !!prior && <div role="status">{query.isFetching?'Loading comparison…':query.isError?'Comparison unavailable.':previous?.incomplete.length?'Comparison has incomplete streams.':''}</div>}
    {view==='Dispels' && <>
      <div className="review-controls">
        <label>Debuff <select value={filter} onChange={e=>setFilter(+e.target.value)}>
          <option value={0}>All abilities</option>
          {groups.filter(g=>all||g.rows.some(e=>e.outcome==='dispel')).map(g=><option value={g.spell} key={g.spell}>{g.name} · {g.spell}</option>)}
        </select></label>
        <label><input type="checkbox" checked={all} onChange={e=>{setAll(e.target.checked);setFilter(0)}}/> Include abilities without dispels</label>
      </div>
      {!visible.length?<p>No matching dispels recorded.</p>:<div className="review-scroll"><table>
        <thead><tr><th>Debuff</th><th>Timed</th><th>Median</th><th>Slowest response</th><th>Other outcomes</th></tr></thead>
        <tbody>{visible.map(g=>{
          const slow=g.matches[0]
          return <tr key={g.spell}><td>{g.name} · #{g.spell}</td><td>{g.matches.length}</td>
            <td>{g.median===null?'—':seconds(g.median)}</td>
            <td>{slow?<>{jump(slow.at)} {seconds(slow.delay)} · {name(slow.by??'')} → {name(slow.target)}</>:'—'}</td>
            <td>{g.rows.filter(e=>e.outcome==='removed').length} removed · {g.rows.filter(e=>e.outcome==='unknown'||e.start===null && e.outcome==='dispel').length} unknown · {g.rows.reduce((n,e)=>n+e.refreshes,0)} refreshes</td></tr>
        })}</tbody></table></div>}
      <p>Timing starts at the original application. Select a timestamp to replay it. A removal without a matching dispel may be an expiry. Missing endpoints are untimed.</p>
    </>}
    {view==='Healer mana' && (!healer?<p>No healing sources recorded.</p>:<>
      <div className="review-controls"><label>Healing source <select value={healer} onChange={e=>setChosen(e.target.value)}>
        {healers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
      <p>15-second windows · last mana sample on a cast in each window. A dash means no sample. Healing includes only the selected source. Times align from pull start.</p>
      {previous&&!then && <p>This player was absent from the comparison pull.</p>}
      {then && <p className="prior-key">Each row shows pull #{pull.id} above pull #{other}. Both bars use the same damage scale.</p>}
      <div className="review-scroll"><table><thead><tr><th>Start</th><th>Raid damage</th><th>Healing</th><th>Mana</th><th>Selected cooldowns</th></tr></thead>
        <tbody>{bins.map((r,i)=>{
          const old=then?.[i]
          const damage=(n:number)=><><meter aria-label="Damage relative to peak" min={0} max={peak} value={n}/> {amount(n)}</>
          return <tr key={r.at}><td>{jump(r.at)}</td>
            <td>{damage(r.damage)}{then&&<div className="prior-key">{old?damage(old.damage):'—'}</div>}</td>
            <td>{amount(r.heal)}{then&&<div className="prior-key">{old?amount(old.heal):'—'}</div>}</td>
            <td>{mana(r.mana)}{then&&<div className="prior-key">{mana(old?.mana)}</div>}</td>
            <td>{[...r.casts].join(', ')||'—'}{then&&<div className="prior-key">{old&&[...old.casts].join(', ')||'—'}</div>}</td></tr>
        })}
      </tbody></table></div>
    </>)}
    {view==='Defensives' && <>
      <CooldownReview key={code+":"+pull.id} {...{data,pull,seek,code,site}}/>
      <p>Five highest three-second damage windows per pull. Expand to see tracked buffs active on a target at the instant of a hit. This cannot establish mitigation or missed cooldowns.</p>
      <div className="support-spikes">{spikes(data,pull)}{previous&&prior&&spikes(previous,prior)}</div>
      <p>Tracks paired gains and removals for Power Word: Shield, Ice Barrier, Blessing of Protection, Divine Shield, Divine Protection, Ice Block, Barkskin, Shield Wall and Last Stand. <strong>Untracked</strong> · Other abilities are outside this list.</p>
    </>}
  </section>
}
