import { AssignmentTracker } from './AssignmentTracker'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { suggestPlans, briefing, blank, inspectPlan, jobs, overlaps, provider, planScope, readPlans, type Plan } from './planner'
import { time, unique, type EventRow, type Sample } from './coverage'

export function RaidPlanner({samples}:{samples:Sample[]}) {
  const [id,setId] = useState(samples[0].id)
  const sample = samples.find(p => p.id === id) ?? samples[0]
  const scope = planScope(sample.site,sample.boss,sample.difficulty)
  return <>
    {samples.length > 1 && <label>Planning pull <select value={sample.id} onChange={e => setId(Number(e.target.value))}>
      {samples.map(p => <option key={p.id} value={p.id}>#{p.id} · {time(p.duration)}</option>)}</select></label>}
    <Planner key={scope} sample={sample} scope={scope} />
  </>
}

function Planner({sample,scope}:{sample:Sample;scope:string}) {
  const {players}=sample.data
  const [preview,setPreview]=useState(false)
  const [message,setMessage]=useState('')
  const [problem,setProblem]=useState('')
  const [plans,setPlans]=useState<Plan[]>(() => {
    try { return readPlans(localStorage.getItem(scope)) }
    catch { return [] }
  })
  const [draft,setDraft]=useState<Plan>({...blank,primary:players[0]?.name ?? ''})
  const [edit,setEdit]=useState(-1)
  const [brief,setBrief]=useState(false)
  const [tracking,setTracking]=useState(false)
  const [target,setTarget]=useState('')
  const [filter,setFilter]=useState('Assignments')
  const [search,setSearch]=useState('')
  const [ready,setReady]=useState<string[]>([])
  const query = useQuery<{events:EventRow[]; incomplete:string[]}>({
    queryKey:['planner',sample.url], enabled:!!sample.url, retry:false, refetchOnWindowFocus:false,
    queryFn:async ({signal}) => {
      const url = new URL(sample.url!,window.location.origin)
      url.searchParams.set('planner','true')
      const res = await fetch(url,{signal})
      if (!res.ok) throw Error('Unavailable')
      return res.json()
    },
  })
  const extras = sample.data.plan ?? query.data?.events ?? []
  const events = [...sample.data.events,...extras].sort((a,b) => a[0]-b[0])
  const names = new Map(players.map(p => [p.id,p.name]))
  const people = unique(players.map(p => p.name))
  const options = unique(events.filter(e=>e[4] && e[4] !== 'nil').map(e=>e[4]))
  const abilities = unique(events.map(e=>e[5]).filter(Boolean))
  const planned = new Set(plans.flatMap(p => p.spell.split('|').map(s=>s.trim()).filter(Boolean)))
  const defensive = new Set(plans.filter(p=>p.job==='Defensive').flatMap(p=>p.spell.split('|').map(s=>s.trim())))
  const combined = overlaps(events,defensive,sample.duration)
  const save = (next:Plan[]) => {
    setMessage('')
    setPlans(next)
    setProblem('')
    try { localStorage.setItem(scope,JSON.stringify(next)) }
    catch { setProblem('Storage unavailable. Changes last only while this view is open.') }
    setDraft({...blank,primary:players[0]?.name ?? ''})
    setEdit(-1)
    setReady([])
  }
  const patch = (v:Partial<Plan>) => setDraft({...draft,...v})
  const results = plans.map(p=>inspectPlan(p,events,players,sample.duration))
  const pressure = extras.filter(e=>e[1]==='damage' && (!target || e[4]===target)).sort((a,b)=>(b[6]??0)-(a[6]??0))[0]
  const displayed = events.filter(e => {
    if (target && target !== e[4] && target !== names.get(e[2])) return false
    if (search && !e[5].toLowerCase().includes(search.toLowerCase())) return false
    switch(filter) {
      case 'Assignments': return planned.has(e[5]) || ['interrupt','dispel','completed','immune','stack','death'].includes(e[1])
      case 'Stops & dispels': return ['started','completed','interrupt','dispel'].includes(e[1])
      case 'Damage & healing': return ['damage','heal','death'].includes(e[1]) || defensive.has(e[5])
      case 'Buffs & stacks': return ['gain','renew','lose','stack','apply','remove','refresh','immune'].includes(e[1])
      default: return true
    }
  })
  const proposed=suggestPlans(players,events)
  const duties=['Debuff','Interrupt','Dispel','Healing','Defensive']
  const covered=(plan:Plan)=>provider(players,plan.primary) && proposed.some(p=>p.job===plan.job&&p.spell===plan.spell&&(p.primary===plan.primary||p.backup===plan.primary))
  const gaps=duties.filter(job=>!proposed.some(p=>p.job===job))
  const text=briefing(sample.boss,plans)
  return <section className="planner">
    <div className="review-controls"><strong>Raid planner · #{sample.id}</strong>
      <button aria-expanded={tracking} aria-controls="assignment-tracker" onClick={()=>setTracking(!tracking)}>Assignment tracker</button>
      <button aria-pressed={brief} onClick={()=>setBrief(!brief)}>{brief?'Full timeline':'Between pulls'}</button>
      <span>{plans.length} {plans.length === 1 ? 'assignment' : 'assignments'} · {players.length} players</span></div>
    {query.isLoading && <p>Loading additional events…</p>}
    {query.isError && <p>Extra raid events unavailable. Evidence is partial. <button onClick={()=>query.refetch()}>Retry</button></p>}
    {!!query.data?.incomplete.length && <p>Partial streams · {query.data.incomplete.join(', ')}</p>}
    <section id="assignment-tracker" hidden={!tracking}>
      {tracking && <>
        <h4>Assignment tracker · #{sample.id}</h4>
        {!!sample.data.incomplete?.length && <p>Partial evidence · {sample.data.incomplete.join(", ")}</p>}
        {!query.isLoading && <AssignmentTracker plans={plans} sample={sample} events={events}/>}
      </>}
    </section>
    <div className="leader-assistant">
      <h4>Raid leader assistant</h4>
      <p>Suggestions use observed casts and successful actions on this pull. Healing targets reflect recorded volume. Check talents, cooldowns, groups and tank assignments before sharing.</p>
      <button disabled={query.isLoading} aria-expanded={preview} onClick={()=>setPreview(!preview)}>{preview?'Hide suggestions':'Suggest assignments'}</button>
      {preview&&<>
        <p>{gaps.length?'No confirmed provider for '+gaps.join(', ')+'. Check the roster or assign manually.':'Recorded providers in all five categories.'}</p>
        <div className="review-scroll"><table><thead><tr><th>Duty</th><th>Ability / target</th><th>Primary</th><th>Backup</th><th>Draft</th></tr></thead>
          <tbody>{proposed.map((p,i)=>{
            const used=plans.some(x=>x.job===p.job&&x.spell===p.spell&&x.primary===p.primary)
            return <tr key={i}><td>{p.job} {p.phase}</td><td>{p.spell||p.targets.join(', ')||'Raid'}</td><td>{p.primary}</td><td>{p.backup||'—'}</td>
              <td><button disabled={used||edit>=0} onClick={()=>save([...plans,p])}>{used?'Added':'Add to plan'}</button></td></tr>
          })}</tbody></table></div>
      </>}
      {!!plans.length&&<details><summary>Discord briefing · {plans.length} duties</summary>
        {plans.filter(p=>!covered(p)||p.backup&&!provider(players,p.backup)).map((p,i)=><p key={i}>Verify {p.primary} · {p.job} and backup against this roster. Evidence is incomplete.</p>)}
        <textarea readOnly rows={Math.min(10,plans.length+2)} value={text} aria-label="Discord preview" onFocus={e=>e.target.select()}/>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(text);setMessage('Copied')}catch{setMessage('Select the preview to copy manually.')}}}>Copy for Discord</button> <span role="status">{message}</span>
      </details>}
    </div>
    {problem && <p role="alert">{problem}</p>}
    {!brief && <details open={!plans.length || edit>=0}>
      <summary>{edit>=0?'Edit assignment':'Add assignment'}</summary>
      <p>Saved in this browser for this boss and difficulty. Enter seconds from pull for each phase. Add another window for a handoff. Use | between equivalent spell names.</p>
      <form className="review-controls" onSubmit={e=>{
        e.preventDefault()
        if (draft.until != null && draft.until<=draft.from) return setProblem('End must follow start.')
        if (draft.primary===draft.backup || !draft.primary) return setProblem('Choose a primary and a different backup.')
        if (draft.job!=='Healing' && !draft.spell.split('|').join('').trim()) return setProblem('Enter an ability.')
        const item={...draft,spell:draft.spell.trim(),targets:unique(draft.targets.map(t=>t.trim()).filter(Boolean))}
        save(edit<0?[...plans,item]:plans.map((p,i)=>i===edit?item:p))
      }}>
        <label>Duty <select aria-label="Duty" value={draft.job} onChange={e=>patch({job:e.target.value,spell:'',targets:[]})}>
          {jobs.map(j=><option key={j}>{j}</option>)}</select></label>
        <label>Phase <input aria-label="Phase name" placeholder="Whole pull" value={draft.phase} onChange={e=>patch({phase:e.target.value})}/></label>
        <label>Ability <input aria-label="Planned ability" list="plan-spells" disabled={draft.job==="Healing"} placeholder={draft.job==='Healing'?'All healing':'Exact name'} value={draft.spell} onChange={e=>patch({spell:e.target.value})}/></label>
        <datalist id="plan-spells">{abilities.map(s=><option key={s}>{s}</option>)}</datalist>
        <p>{draft.job==='Dispel'?'Enter the removed effect.':draft.job==='Interrupt'?'Enter the enemy spell. Add one row per turn in the rotation.':draft.job==='Healing'?'Healing is grouped by healer and recipient. Leave ability blank.':''}</p>
        {(['primary','backup'] as const).map(key=><label key={key}>{key==='primary'?'Primary':'Backup'} <select aria-label={key} value={draft[key]} onChange={e=>patch({[key]:e.target.value})}>
          <option value="">None</option>{unique([...people,draft[key]].filter(Boolean)).map(n=><option key={n}>{n}</option>)}</select></label>)}
        <label>Targets <input aria-label="Plan targets" list="plan-targets" value={draft.targets.join(';')} placeholder="Any · separate with ;" onChange={e=>patch({targets:e.target.value.split(';')})}/></label>
        <datalist id="plan-targets">{options.map(s=><option key={s}>{s}</option>)}</datalist>
        <label>From <input type="number" min="0" value={draft.from} onChange={e=>patch({from:Number(e.target.value)})}/> s</label>
        <label>Until <input type="number" min="1" value={draft.until??''} placeholder="End" onChange={e=>patch({until:Number(e.target.value)||null})}/> s</label>
        {['Party buff','Debuff'].includes(draft.job) && <label>Refresh within <input type="number" min="1" value={draft.interval??''} onChange={e=>patch({interval:Number(e.target.value)||null})}/> s</label>}
        <button type="submit">Save assignment</button>
        {edit>=0 && <button type="button" onClick={()=>{setEdit(-1);setDraft({...blank,primary:people[0]})}}>Cancel</button>}
      </form>
    </details>}
    <h4>Pre-pull checklist · {ready.length}/{plans.length}</h4>
    {!plans.length && <p>Add an assignment to check the roster and compare events.</p>}
    {plans.map((plan,i)=>{
      const key = String(i)
      const missing = [plan.primary,plan.backup,...(['Party buff','Healing','Defensive'].includes(plan.job) ? plan.targets : [])].filter(n=>n&&!provider(players,n))
      return <article key={i}>
        <label><input type="checkbox" checked={ready.includes(key)} onChange={e=>setReady(e.target.checked?[...ready,key]:ready.filter(k=>k!==key))}/>
          <strong>{plan.phase || 'Pull'} · {plan.job} · {plan.spell || 'All heals'}</strong> · {plan.from}s–{plan.until==null?'end':plan.until+'s'}</label>
        <div>{plan.primary} · Backup {plan.backup||'unassigned'} · {missing.length?'Check roster for '+missing.join(', '):'Roster confirmed'}</div>
        {results[i].map(row=><details key={row.target}>
          <summary>{row.target||'All targets'} · Primary {row.assigned} · Backup {row.backup}
            {row.percent!=null && ' · Aura '+row.percent+'%'} · {row.notes.length?row.notes.length+' to review':row.timeline.length?'Events':'Unconfirmed'}</summary>
          <p>{row.notes.join(' / ')}</p>
          {row.timeline.map((e,k)=><div key={k}>{time(e[0])} · {names.get(e[2])??'Other'} → {e[4]} · {e[1]} {e[5]} {e[6]}</div>)}
        </details>)}
        {!brief && <><button onClick={()=>{setEdit(i);setDraft(plan)}}>Edit</button> <button onClick={()=>save(plans.filter((_,j)=>j!==i))}>Remove</button></>}
      </article>
    })}
    {!brief && <>
      <p>Aura estimates include any provider. Enter eligible party members as targets. Totem range, immunity and missing events may explain gaps. Counts reflect recorded events, including refreshes.</p>
      <h4>Raid timeline</h4>
      <div className="review-controls">
        <label>Show <select aria-label="Timeline events" value={filter} onChange={e=>setFilter(e.target.value)}>
          {['Assignments','Stops & dispels','Damage & healing','Buffs & stacks','All events'].map(t=><option key={t}>{t}</option>)}</select></label>
        <label>Participant <select value={target} onChange={e=>setTarget(e.target.value)}>
          <option value="">All</option>{unique([...people,...options]).map(n=><option key={n}>{n}</option>)}</select></label>
        <label>Spell <input value={search} onChange={e=>setSearch(e.target.value)}/></label>
      </div>
      {pressure && <p>Largest incoming 3s window · {pressure[4]} · {time(pressure[0])} · {pressure[6]?.toLocaleString()} damage</p>}
      {!!combined.length && <p>Possible defensive overlaps · {combined.join(' / ')}</p>}
      <p>Damage and healing use three-second totals. Select a tank to review healing and planned defensives together.</p>
      <Timeline key={sample.id+filter+search+target} rows={displayed} names={names}/>
    </>}
  </section>
}

function Timeline({rows,names}:{rows:EventRow[];names:Map<string,string>}) {
  const [limit,setLimit]=useState(100)
  return <div className="review-scroll"><table>
    <thead><tr><th>Time</th><th>Event</th><th>Source</th><th>Target</th><th>Ability</th><th>Amount / stacks</th></tr></thead>
    <tbody>{rows.slice(0,limit).map((e,i)=><tr key={i}><td>{time(e[0])}</td><td>{e[1]}</td>
      <td>{names.get(e[2])??(['started','completed'].includes(e[1])?e[4]:'—')}</td>
      <td>{['started','completed'].includes(e[1])?'—':e[4]}</td><td>{e[5]}</td><td>{e[6]?.toLocaleString()??'—'}</td></tr>)}</tbody>
  </table>{!rows.length && <p>No matching events.</p>}{limit<rows.length && <button onClick={()=>setLimit(limit+100)}>Show more · {rows.length-limit} remaining</button>}</div>
}
