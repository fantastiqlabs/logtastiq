import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { bestWipe, compareNights, rates, stamp, viewPull, wipeLimit, type Attempt, type Slice } from './progression'

type Props = {
  code?:string; updated?:number; local?:Attempt[]; load?:(code:string)=>Promise<Attempt[]>
  link?:(code:string,id:number,ms:number)=>string; select?:(id:number)=>void
}
const unique = (items:string[]) => [...new Set(items)].sort()
const health = (p:Attempt) => p.kill ? 'Kill' : p.hp == null ? '—' : p.hp.toFixed(1) + '%'
const outcome = (p:Attempt) => p.kill == null ? 'Partial' : p.kill ? 'Kill' : 'Wipe'
const group = (p:Attempt) => p.boss + (p.difficulty == null ? '' : ' · difficulty ' + p.difficulty)

export function Progression(props:Props) {
  const [other,setOther] = useState('')
  const query = useQuery({queryKey:['progression',props.code,props.updated], enabled:!!props.code,
    queryFn:() => props.load!(props.code!), staleTime:60000, retry:false, refetchOnWindowFocus:false})
  const previous = useQuery({queryKey:['progression',other], enabled:!!other, queryFn:() => props.load!(other), retry:false})
  const attempts = props.local ?? query.data
  const [choice,setChoice] = useState('')
  const groups = [...new Set(attempts?.map(group))]
  const boss = groups.includes(choice) ? choice : groups[0]
  if (query.isError) return <p role="alert">Couldn’t load progression. <button onClick={() => query.refetch()}>Retry</button></p>
  if (!attempts) return <p>Loading attempts…</p>
  if (!boss) return <p>No boss attempts found.</p>
  return <section className="review progression">
    <h3>Progression</h3>
    <div className="review-controls">
      <label>Boss <select aria-label="Progression boss" value={boss} onChange={e => setChoice(e.target.value)}>
        {groups.map(g => <option key={g}>{g}</option>)}</select></label>
      {props.code && <form onSubmit={e => {
        e.preventDefault()
        const value = String(new FormData(e.currentTarget).get('code')).trim()
        setOther(value === props.code ? '' : value)
      }}>
        <label>Previous report <input name="code" placeholder="Report code" pattern="[A-Za-z0-9]+" required maxLength={40} /></label>
        <button>Compare nights</button>{other && <button type="button" onClick={() => setOther('')}>Clear</button>}
      </form>}
    </div>
    {other && previous.isPending && <p>Loading previous report…</p>}
    {other && previous.isError && <p role="alert">Report unavailable. Check the code and game version.</p>}
    <Dashboard key={boss + ':' + other} {...props} attempts={attempts.filter(p => group(p) === boss)} other={other}
      prior={other ? previous.data?.filter(p => group(p) === boss) : undefined} />
  </section>
}

function Dashboard({attempts, prior, other, link, code, select}:Props & {attempts:Attempt[]; prior?:Attempt[]; other:string}) {
  const [job,setJob] = useState('')
  const [role,setRole] = useState('')
  const [phase,setPhase] = useState('')
  const [chosen,setChosen] = useState(0)
  const [reference,setReference] = useState(0)
  const [time,setTime] = useState<number>()
  const [threshold,setThreshold] = useState(0)
  const [cuts,setCuts] = useState<Record<number,number>>({})
  const [match,setMatch] = useState(false)
  const roster = attempts.flatMap(p => p.roster)
  const phases = unique(attempts.flatMap(p => viewPull(p,{job:'',role:'',phase:''})?.phases.map(s => s.key) ?? []))
  const slices = (ps:Attempt[], current:boolean) => ps.flatMap(p => {
    const x = viewPull(p,{job,role,phase},current ? wipeLimit(p,threshold,cuts[p.id]) : undefined)
    return x ? [x] : []
  })
  const rows = slices(attempts,true)
  const old = slices(prior ?? [],false)
  const best = bestWipe(rows)
  const a = rows.find(x => x.p.id === chosen) ?? best ?? rows[0]
  const alternatives = rows.filter(x => x !== a)
  const b = alternatives.find(x => x.p.id === reference) ?? alternatives.find(x => x.p.kill) ?? bestWipe(alternatives) ?? alternatives[0]
  const limit = Math.min(a?.length ?? 0,b?.length ?? Infinity)
  const at = Math.min(time ?? limit,limit)
  const longest = Math.max(1,...rows.map(x => x.p.duration))
  const repeats = rates(rows)
  const playerTrends = match ? compareNights(rows,old) : []
  const jump = (x:Slice, ms:number, label:string, report = code) => link && report
    ? <a href={link(report,x.p.id,ms)} target="_blank" rel="noreferrer">{label}</a>
    : <button onClick={() => {setChosen(x.p.id); select?.(x.p.id)}}>{label}</button>
  const filters = (label:string, options:string[], value:string, change:(v:string)=>void) =>
    <label>{label} <select aria-label={'Progression ' + label} value={value} onChange={e => change(e.target.value)}>
      <option value="">All</option>{options.map(o => <option key={o}>{o}</option>)}</select></label>
  return <>
    <div className="review-controls">
      <label>Wipe call <select value={threshold} onChange={e=>{setThreshold(+e.target.value);setCuts({});setTime(undefined)}}>
        <option value={0}>Full pull</option>
        {[1,2,3,4,5,10].map(n=><option key={n} value={n}>After {n} raid {n===1?'death':'deaths'}</option>)}
      </select></label>
      {(threshold>0 || Object.keys(cuts).length>0) && <button onClick={()=>{setThreshold(0);setCuts({});setTime(undefined)}}>Restore full pulls</button>}
      {filters('Class',unique(roster.map(m => m.job)),job,setJob)}
      {filters('Role',unique(roster.map(m => m.role)),role,setRole)}
      {phases.length > 0 && filters('Phase · occurrence',phases,phase,v => {setPhase(v);setTime(undefined)})}
    </div>
    {(threshold>0 || Object.keys(cuts).length>0) && <p role="status">Selected boss · {rows.reduce((n,x)=>n+x.excluded,0)} later deaths excluded in matching pulls. The cutoff includes tied deaths. Kills and original log totals stay intact. Set seconds on a pull to override.</p>}
    <p>{!phases.length && 'No phase markers recorded. '}{code ? 'Roles reflect the report. ' : 'Uploads use observed players and inferred classes. '}
      Survival estimates use recorded deaths and revives. Health is reported at pull end. A dash means unavailable.</p>
    <div className="review-stats">
      <div>Attempts<strong>{rows.length}</strong></div>
      <div>Kills<strong>{rows.filter(x => x.p.kill).length}</strong></div>
      <div>Best wipe<strong>{best ? '#' + best.p.id + ' · ' + (best.p.hp == null ? stamp(best.p.duration) + ' longest' : health(best.p) + ' left') : '—'}</strong></div>
    </div>
    <div className="review-scroll"><table><thead><tr><th>Pull</th><th>Duration · first death marker</th><th>Boss left</th><th>First death</th><th>{rows.every(x=>x.p.revives) ? 'Alive at phase start' : 'No recorded death at phase start'}</th></tr></thead>
      <tbody>{rows.map(x => {
        const first = x.deaths[0]
        return <tr key={x.p.id}><td><button aria-pressed={x === a} onClick={() => {setChosen(x.p.id); setTime(undefined)}}>#{x.p.id} {outcome(x.p)}</button></td>
          <td><div className="progress-track"><span style={{width:100*x.p.duration/longest+'%'}} />
            {first && <i style={{left:100*first.at/longest+'%'}} />}</div>{stamp(x.p.duration)}</td>
          <td>{health(x.p)}{!x.p.kill && x.p.hp != null && <meter min={0} max={100} value={x.p.hp} />}</td>
          <td>{first ? jump(x,first.at,x.people.get(first.id)?.name+' · '+stamp(first.at)) : '—'}</td>
          <td>{x.phases.filter(s => !phase || s.key === phase).map(s => <div key={s.key}>{s.key} · {x.alive(s.at) ?? '—'}/{x.people.size}</div>)}{!x.phases.length && '—'}</td></tr>
      })}</tbody></table></div>
    {a && <>
      <h4>Compare pull #{a.p.id} {phase && '· Phase ' + phase}</h4>
      <div className="review-controls">
        {b && <label>Compare with <select aria-label="Compare with pull" value={b.p.id} onChange={e => setReference(Number(e.target.value))}>
          {alternatives.map(x => <option key={x.p.id} value={x.p.id}>#{x.p.id} · {outcome(x.p)} · {stamp(x.length)}</option>)}</select></label>}
        <label>Elapsed <input type="range" min={0} max={limit} step={100} value={at} onChange={e => setTime(Number(e.target.value))} /> {stamp(at)}</label>
      </div>
      <div className="progress-pair">{[a,b].filter(Boolean).map(x => {
        const chain = x.deaths.filter(d => d.at <= x.start+at)
        return <article key={x.p.id}><strong>{jump(x,x.start+at,'#'+x.p.id+' · '+outcome(x.p))} · {stamp(x.start+at)}</strong>
          <p>{x.alive(x.start+at) ?? '—'} / {x.people.size} {x.p.revives ? 'alive' : 'without recorded death'} · {chain.length} {chain.length === 1 ? "death" : "deaths"}</p>
          {chain.slice(0,3).map((d,i) => <div key={i}>{jump(x,d.at,stamp(d.at))} · {x.people.get(d.id)?.name} · {d.ability}</div>)}
          {x.p.kill === false && <details><summary>Wipe call · {x.excluded} excluded · {x.p.events.filter(e=>e.kind==='death').length} total raid deaths</summary>
            <label>Seconds from pull <input type="number" min={0.001} step="0.001" max={Math.ceil(x.p.duration/1000)} key={cuts[x.p.id] ?? 'none'} defaultValue={cuts[x.p.id] ? cuts[x.p.id]/1000 : ''}
              onBlur={e => {
                const v=Number(e.target.value)*1000
                setCuts({...cuts,[x.p.id]:v > x.start && v <= x.p.duration ? v : x.p.duration})
              }} onKeyDown={e => {if(e.key === 'Enter') e.currentTarget.blur()}} /></label>
            <button onClick={() => setCuts({...cuts,[x.p.id]:x.p.duration})}>Reset</button></details>}
        </article>
      })}</div>
    </>}
    <h4>Repeated killing abilities</h4>
    <p>One count per completed pull with that player present. Set a wipe call to exclude later deaths. A killing blow alone cannot establish fault.</p>
    {!repeats.length ? <p>No matching deaths.</p> : <div className="review-scroll"><table><thead><tr><th>Player</th><th>Ability</th><th>Pulls affected</th><th>Evidence</th></tr></thead>
      <tbody>{repeats.map((r,i) => <tr key={i}><td>{r.member.name}</td><td>{r.ability}</td>
        <td>{r.hits.length}/{r.eligible} · {Math.round(100*r.hits.length/r.eligible)}%</td><td>{r.hits.map(x => {
          const d=x.deaths.find(e => e.id === r.member.id && e.ability === r.ability)!
          return <span key={x.p.id}>{jump(x,d.at,'#'+x.p.id+' '+stamp(d.at))} </span>
        })}</td></tr>)}</tbody></table></div>}
    {prior && <><h4>Previous report · {other}</h4>
      {!old.length ? <p>No matching encounter, difficulty and phase.</p> : <>
        {[old,rows].map((list,i) => <p key={i}>{i ? 'Current' : 'Previous'} · Kills {list.filter(x=>x.p.kill).length}/{list.length} · Best wipe {bestWipe(list) ? health(bestWipe(list)!.p) : '—'} · {list.map(x => <span key={x.p.id}>{jump(x,x.start,'#'+x.p.id,i ? code : other)} </span>)}</p>)}
        <label><input type="checkbox" checked={match} onChange={e => setMatch(e.target.checked)} /> Match unique names and classes across reports. Verify these are the same players.</label>
        {match && <><p>Pulls with a death · previous → current. Ambiguous or unknown classes are skipped.</p>
          {!playerTrends.length && <p>No matching roster members.</p>}
          {playerTrends.map(({member,before,after}) => <div key={member.id}>{member.name} · {member.job} · {member.role} · {before.hits.length}/{before.total} → {after.hits.length}/{after.total} · {before.fraction > after.fraction ? 'Improved' : before.fraction < after.fraction ? 'Higher death rate' : 'Unchanged'}</div>)}</>}
      </>}
    </>}
  </>
}
