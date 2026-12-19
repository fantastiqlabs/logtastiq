import { RaidPlanner } from './RaidPlanner'
import { Rotation } from './Rotation'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { coverage, playerClass, time, unique, type Pull, type Sample, type Review } from './coverage'

export function ClassReview({ pulls, current, openDesk, initialPlayer, startRotation=0, startPlanner=0 }: { openDesk?:()=>void; initialPlayer?:string; startRotation?:number; startPlanner?:number; pulls: Pull[]; current: number }) {
  const panel = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(!!startPlanner||!!startRotation)
  useEffect(()=>{
    if (!startPlanner&&!startRotation) return
    setOpen(true)
    panel.current?.querySelector('summary')?.focus({preventScroll:true})
    panel.current?.scrollIntoView({block:'start'})
  },[startPlanner,startRotation])
  const [all, setAll] = useState(false)
  const selected = pulls.filter(p => all || p.id === current)
  const remote = selected.filter(p => p.url)
  const query = useQuery({
    queryKey: ['class-review', remote.map(p => p.url)], enabled: open && !!remote.length, retry: false,
    queryFn: async ({ signal }) => {
      const result: Review[] = []
      for (const pull of remote) {
        const res = await fetch(pull.url!, { signal })
        if (!res.ok) throw Error('Unavailable')
        result.push(await res.json())
      }
      return result
    },
  })
  const samples = selected.flatMap((p, i) => {
    const data = p.data ?? query.data?.[i]
    return data ? [{ ...p, data }] : []
  })
  return <details ref={panel} open={open} className="review class-review" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{openDesk?'Review class abilities and buff coverage':'Class review · Abilities, assignments, rotations, buffs & raid planner'}</summary>
    {open && <>
      <div className="review-controls"><strong>{selected[0]?.boss}</strong>
        <label><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> All attempts ({pulls.length})</label>
      </div>
      {query.isError ? <p>Couldn’t load this review. <button onClick={() => query.refetch()}>Retry</button></p>
        : samples.length ? <Panel openDesk={openDesk} key={startRotation} initialPlayer={initialPlayer} startRotation={startRotation} samples={samples} startPlanner={startPlanner} /> : <p>Loading fight events…</p>}
    </>}
  </details>
}

function Panel({ openDesk, samples, startPlanner, startRotation, initialPlayer }: { openDesk?:()=>void; initialPlayer?:string; startRotation:number; startPlanner:number; samples: Sample[] }) {
  const [expanded, setExpanded] = useState('')
  const [tab, setTab] = useState(startPlanner?'Raid planner':'Abilities')
  useEffect(()=>{if(startPlanner) setTab('Raid planner');else if(startRotation)setTab('Rotation Inspector')},[startPlanner,startRotation])
  const players = [...new Map(samples.flatMap(({ data }) => data.players.map(p =>
    [p.id, { ...p, className: playerClass(p, data.events) }] as const))).values()]
  const classes = unique(players.map(p => p.className))
  const [group, setGroup] = useState(players.find(p=>p.id===initialPlayer)?.className??(classes.includes('Warlock') ? 'Warlock' : 'All'))
  const roster = players.filter(p => group === 'All' || group === p.className)
  const ids = new Set(roster.map(p => p.id))
  const casts = samples.flatMap(p => p.data.events.filter(e => e[1] === 'cast' && ids.has(e[2])))
  const counts = new Map<string, number>()
  for (const event of casts) {
    const key = event[2] + ':' + event[5]
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const spells = unique(casts.map(e => e[5]))
  return <>
    <div className="review-controls review-switch">
      {['Abilities', 'Assignments', 'Buff Police', 'Rotation Inspector', 'Raid planner'].map(t => <button key={t} aria-expanded={tab === t} onClick={() => t==='Rotation Inspector'&&openDesk?openDesk():setTab(t)}>{t}</button>)}
      {tab !== 'Raid planner' && tab !== 'Buff Police' && <label>Class <select value={group} onChange={e => setGroup(e.target.value)}>
        {['All', ...classes].map(c => <option key={c}>{c}</option>)}</select></label>}
    </div>
    {tab !== 'Raid planner' && !samples[0].url && <p>Uploads infer classes from signature spells. Choose All to include unknown classes.</p>}
    {samples.map(p => p.data.incomplete.length > 0 && <p key={p.id}>Pull {p.id} · Incomplete {p.data.incomplete.join(', ')}. Counts are lower bounds.</p>)}
    {tab === 'Raid planner' && <RaidPlanner samples={samples} />}
    {tab === 'Rotation Inspector' && <Rotation initialPlayer={initialPlayer} key={group} samples={samples} roster={roster} />}
    {tab === 'Abilities' && <>
      <p>Each cell shows casts and casts per minute over pulls where that player appeared. Expand an ability for targets.</p>
      <div className="review-scroll"><table><thead><tr><th>Ability</th>{roster.map(p => <th key={p.id}>{p.name}</th>)}</tr></thead>
        <tbody>{spells.map(spell => <tr key={spell}><td><details open={expanded === spell}><summary onClick={e => {e.preventDefault(); setExpanded(expanded === spell ? '' : spell)}}>{spell}</summary>
          {expanded === spell && samples.map(p => <div key={p.id}>#{p.id} {roster.map(a => {
            const hits = p.data.events.filter(e => e[1] === 'cast' && e[2] === a.id && e[5] === spell)
            return hits.length ? a.name + ' → ' + unique(hits.map(e => e[4])).join(', ') : ''
          }).filter(Boolean).join(' · ') || '—'}</div>)}</details></td>
          {roster.map(a => {
            const count = counts.get(a.id + ':' + spell) ?? 0
            const duration = samples.reduce((sum, p) => sum + (p.data.players.some(b => a.id === b.id) ? p.duration : 0), 0)
            return <td key={a.id}>{count && duration ? <><strong>{count}</strong> · {(count * 60000 / duration).toFixed(1)}/min</> : '—'}</td>
          })}</tr>)}</tbody></table></div>
      {!spells.length && <p>No casts recorded for this selection.</p>}
    </>}
    {['Assignments', 'Buff Police'].includes(tab) && <Assignments key={tab + group} samples={samples} ids={ids} buff={tab === 'Buff Police'} />}
  </>
}

function Assignments({ samples, ids, buff }: { samples: Sample[]; ids: Set<string>; buff: boolean }) {
  const events = samples.flatMap(p => p.data.events)
  const effects = events.filter(e => buff ? ['gain', 'lose', 'renew'].includes(e[1]) :
    ids.has(e[2]) && ['apply', 'refresh', 'remove', 'immune'].includes(e[1]))
  const options = unique([...effects.map(e => e[5]), ...buff ? ['Power Word: Fortitude', 'Arcane Intellect', 'Mark of the Wild', 'Blessing of Kings', 'Battle Shout']
    : ['Curse of the Elements', 'Curse of Recklessness', 'Curse of Shadow']])
  const [spell, setSpell] = useState(effects.find(e => e[5].startsWith('Curse of '))?.[5] ?? effects[0]?.[5] ?? options[0])
  const [provider, setProvider] = useState('')
  const [target, setTarget] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const players = new Map(samples.flatMap(p => p.data.players.map(a => [a.id, a.name])))
  const enemies = unique([...effects.map(e => e[4]), samples[0].boss])
  return <>
    <div className="review-controls">
      <label>{buff ? 'Buff' : 'Expected effect'} <select value={spell} onChange={e => setSpell(e.target.value)}>
        {options.map(o => <option key={o}>{o}</option>)}</select></label>
      {!buff && <><label>Assigned to <select value={provider} onChange={e => setProvider(e.target.value)}>
        <option value="">Each player</option>{[...ids].map(id => <option key={id} value={id}>{players.get(id)}</option>)}</select></label>
        <label>Target <select value={target} onChange={e => setTarget(e.target.value)}>
          <option value="">Observed targets</option>{enemies.map(n => <option key={n}>{n}</option>)}</select></label></>}
      <label>From <input type="number" min="0" placeholder="0" value={from} onChange={e => setFrom(e.target.value)} /> s</label>
      <label>Until <input type="number" min="0" placeholder="End" value={to} onChange={e => setTo(e.target.value)} /> s</label>
    </div>
    <p>Estimated from recorded auras through removal or window end. Adjust for phases and assignment changes. Gaps can include deaths, immunity, dispels or missing events. Expand a row for evidence.</p>
    <div className="review-scroll"><table><thead><tr><th>Pull</th><th>{buff ? 'Recipient' : 'Player → target'}</th><th>Coverage</th><th>Unconfirmed intervals</th></tr></thead>
      <tbody>{samples.map(({ id, duration, data }) => {
        const start = Number(from) * 1000
        const end = to ? Math.min(duration, Number(to) * 1000) : duration
        if (start < 0 || end <= start) return <tr key={id}><td colSpan={4}>#{id} · Outside pull or invalid window</td></tr>
        const targets = new Map(data.events.filter(e => e[5] === spell && (!target || target === e[4]) && e[3] && ['apply','refresh','remove','immune','cast'].includes(e[1])).map(e => [e[3], e[4]]))
        if (!targets.size) targets.set('', target || 'No target recorded')
        const rows = buff ? data.players.map(a => ({ actor: '', dest: a.id, label: a.name })) :
          data.players.filter(a => ids.has(a.id) && (!provider || a.id === provider)).flatMap(a =>
            [...targets].map(([dest, name]) => ({ actor: a.id, dest, label: a.name + ' → ' + name })))
        if (!rows.length) return <tr key={id}><td colSpan={4}>#{id} · Player unavailable</td></tr>
        return rows.map(({ actor, dest, label }) => {
          const result = coverage(data.events, dest, spell, actor, start, end)
          return <tr key={id + ':' + actor + ':' + dest}><td>#{id}</td>
            <td><details><summary>{label}</summary>{result.evidence.join(' / ') || 'No recorded events'}</details></td>
            <td>{result.covered ? (100 * result.covered / (end - start)).toFixed(1) + '%' : 'Unconfirmed'} {result.uncertain && '(partial)'}</td>
            <td>{result.gaps.join(', ') || '—'}</td></tr>
        })
      })}</tbody></table></div>
  </>
}
