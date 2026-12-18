import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { time, unique, type Sample, type Player, type EventRow, type Review } from './coverage'
import { opportunities, medianRate, type Peer } from './rotation'

import { foreverFight } from './forever-raids'
const classes = ['Warlock', 'Warrior', 'Hunter', 'Mage', 'Paladin', 'Druid', 'Priest', 'Rogue', 'Shaman']

export function Rotation({ samples, roster, initialPlayer }: { initialPlayer?:string; samples: Sample[]; roster: Player[] }) {
  const [id, setId] = useState(initialPlayer||roster[0]?.id)
  const [pull, setPull] = useState(samples[0].id)
  const player = roster.find(p => p.id === id) ?? roster[0]
  const attempts = samples.filter(p => p.data.players.some(a => a.id === player?.id))
  const sample = attempts.find(p => p.id === pull) ?? attempts[0]
  if (!player || !sample) return <p>Choose a class with recorded players.</p>
  const casts = sample.data.events.filter(e => e[1] === 'cast' && e[2] === player.id)
  return <>
    {(roster.length>1||attempts.length>1)&&<div className="review-controls">
      {roster.length>1&&<label>Player <select value={player.id} onChange={e => setId(e.target.value)}>
        {roster.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      {attempts.length>1&&<label>Attempt <select value={sample.id} onChange={e => setPull(Number(e.target.value))}>
        {attempts.map(p => <option key={p.id} value={p.id}>#{p.id} · {time(p.duration)}</option>)}</select></label>}
    </div>}
    {casts.length && sample.duration > 0 ? <Inspector key={player.id + ':' + sample.id} {...{ sample, player, casts }} />
      : <p>No usable cast history for this player.</p>}
  </>
}

type Props = { sample: Sample; player: Player; casts: EventRow[] }
function Inspector({ sample, player, casts }: Props) {
  const [gap, setGap] = useState(5)
  const [spell, setSpell] = useState(casts[0][5])
  const [custom, setCustom] = useState('')
  const ability = spell || custom.trim()
  const [seconds, setSeconds] = useState('')
  const [from, setFrom] = useState('')
  const [until, setUntil] = useState('')
  const spells = unique(casts.map(c => c[5]))
  const uses = casts.filter(c => c[5] === ability).map(c => c[0])
  const end = until ? Math.min(sample.duration, Number(until) * 1000) : sample.duration
  const model = ability && opportunities(uses, Number(from) * 1000, end, Number(seconds) * 1000)
  const gaps = casts.flatMap(([at], i) => i && at - casts[i-1][0] >= Math.max(1, gap) * 1000 ? [[casts[i-1][0], at]] : [])
  const partial = sample.data.incomplete.includes('casts')
  return <>
    <div className="review-stats">
      <div>Recorded casts<strong>{casts.length}</strong></div>
      <div>Casts per minute<strong>{(60000 * casts.length / sample.duration).toFixed(1)}</strong></div>
      <div>First cast<strong>{time(casts[0][0])} · {casts[0][5]}</strong></div>
    </div>
    <h4>Opening sequence</h4>
    <p>{casts.slice(0, 6).map(e => e[5]).join(' → ')}</p>
    <div className="review-controls"><label>Highlight gaps of at least <input type="number" min="1" value={gap} onChange={e => setGap(Math.max(1,Number(e.target.value)))} /> s</label></div>
    <p>{gaps.length ? 'Review ' + gaps.slice(0,4).map(([a,b]) => time(a) + '–' + time(b)).join(', ')+(gaps.length>4?' and '+(gaps.length-4)+' more in the timeline.':'.') : 'No matching gaps.'} Time between casts can include movement, channels and phase changes.</p>
    <details><summary>Full cast timeline</summary>
      <div className="review-scroll"><table><thead><tr><th>Time</th><th>Cast</th><th>Target</th><th>Since previous</th></tr></thead>
        <tbody>{casts.map(([at,,,,name, ability], i) => <tr key={i} className={i>0&&at-casts[i-1][0]>=Math.max(1,gap)*1000?'cast-gap':undefined}><td>{time(at)}</td><td>{ability}</td><td>{name}</td>
          <td>{i ? time(at - casts[i - 1][0]) : '—'}</td></tr>)}</tbody></table></div>
    </details>
    <details><summary>Cooldown opportunities</summary>
    <div className="review-controls">
      <label>Ability <select value={spell} onChange={e => { setSpell(e.target.value); setSeconds('') }}>
        {spells.map(s => <option key={s}>{s}</option>)}<option value="">Other ability…</option></select></label>
      {!spell && <label>Exact ability name <input value={custom} onChange={e => setCustom(e.target.value)} /></label>}
      <label>Cooldown <input type="number" min="1" placeholder="sec" value={seconds} onChange={e => setSeconds(e.target.value)} /> s</label>
      <label>From <input type="number" min="0" placeholder="0" value={from} onChange={e => setFrom(e.target.value)} /> s</label>
      <label>Until <input type="number" min="0" placeholder="End" value={until} onChange={e => setUntil(e.target.value)} /> s</label>
    </div>
    <p>{uses.length ? 'Recorded at ' + uses.map(time).join(', ') : 'No matching cast recorded. Check spelling and whether the player has this ability.'}</p>
    <p>{partial ? 'Incomplete cast history. Opportunity estimates unavailable.' :
      !model ? 'Enter a cooldown of at least one second and a valid fight window.' :
      model.conflicts ? 'Recorded casts are closer together than this cooldown. Check resets, talents or charges.' :
      <><strong>{model.uses} recorded · {model.possible} possible · {model.possible - model.uses} potential extra {model.possible - model.uses === 1 ? 'use' : 'uses'}.</strong>{' '}
        {model.ready !== null ? 'Check whether ' + ability + ' was useful at ' + time(model.ready) + '.' : ''}
        {' '}Assumes immediate use when ready and one charge. Check planned holds, deaths and target availability.</>}</p>
    </details>
    {!partial && <details><summary>Compare ranked casts</summary><Ranked {...{ sample, player, casts }} /></details>}
  </>
}

function Ranked({ sample, player, casts }: Props) {
  const [metric, setMetric] = useState('dps')
  const [role, setRole] = useState(player.className || 'Unknown')
  const [requested, setRequested] = useState('')
  const site = sample.site ?? 'forever'
  const boss = sample.url ? sample.encounter : foreverFight(sample.boss)?.id
  const difficulty = sample.url ? sample.difficulty : 3
  const size = site === "forever" && boss === 251084 ? 40 : sample.url ? sample.data.size : foreverFight(sample.boss)?.size
  const params = new URLSearchParams({ site, boss: String(boss), difficulty: String(difficulty), size: String(size), player_class: role, metric }).toString()
  const [referenceUrl, setReferenceUrl] = useState('')
  const reference = sample.references?.find(r => r.url === referenceUrl)
  const enabled = requested === (reference?.url ?? params)
  const query = useQuery<Peer[]>({
    queryKey: ['ranked-rotations', params, reference?.url], enabled, retry: false,
    queryFn: async ({ signal }) => {
      if (reference) {
        const res = await fetch(reference.url, { signal })
        if (!res.ok) throw Error('Reference unavailable')
        const data: Review = await res.json()
        if (data.incomplete.includes('casts') || !reference.duration) return []
        return data.players.filter(p => p.className === role).map(p => ({
          code:reference.code, fight:reference.fight, spec:p.name, duration:reference.duration,
          casts:data.events.filter(e => e[1] === 'cast' && e[2] === p.id).map(e => [e[0],e[5]] as [number,string]),
        })).filter(p => p.casts.length > 0)
      }
      const response = await fetch('/api/reports/comparisons/ranked/rotations?' + params, { signal })
      if (!response.ok) throw Error('Rankings unavailable')
      return response.json()
    },
  })
  if (!boss || !size || difficulty == null) return <p>Ranked comparison needs a recognized encounter, difficulty and raid size.</p>
  const peers = (query.data ?? []).filter(p => !sample.url?.includes('/reports/' + p.code + '/'))
  const abilities = unique([...casts.map(e => e[5]), ...peers.flatMap(p => p.casts.map(c => c[1]))])
  const rows = abilities.map(spell => ({
    spell, own: casts.filter(e => e[5] === spell).length * 60000 / sample.duration, median: medianRate(peers, spell) ?? 0,
  })).sort((a,b) => (b.median - b.own) - (a.median - a.own))

  // Determine role-specific metrics to show
  const roleMetrics = getRoleMetrics(role)
  const hasSufficientData = peers.length >= 3

  return <>
    <h4>Ranked kills · {site} · {site === "forever" && boss === 251084 ? "up to " : ""}{size} players · {sample.data.players.length} in pull · difficulty {difficulty}</h4>
    <div className="review-controls">
      {!sample.url && <label>Reference class <select value={role} onChange={e => setRole(e.target.value)}>
        {['Unknown', ...classes].map(c => <option key={c}>{c}</option>)}</select></label>}
      {!!sample.references?.length && <><label>Reference <select value={reference?.url ?? ''} onChange={e => {setReferenceUrl(e.target.value); setRequested('')}}>
        <option value="">Top ranked players</option>
        {sample.references?.map(r => <option key={r.url} value={r.url}>{r.label}</option>)}
      </select></label><a href="#raid-comparisons">Choose similar raids or top speed kills</a></>}
      {!reference && <label>Rank by <select value={metric} onChange={e => setMetric(e.target.value)}>
        <option value="dps">DPS</option><option value="hps">HPS</option>
        {roleMetrics.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select></label>}
      <button disabled={!classes.includes(role) || query.isFetching} onClick={() => enabled ? query.refetch() : setRequested(reference?.url ?? params)}>{reference ? "Compare selected raid" : "Compare ranked kills"}</button>
    </div>
    {enabled && (query.isFetching ? <p>Checking public kills…</p> : query.isError ? <p>Rankings unavailable. Try again later.</p>
      : !peers.length ? <p>No complete independent ranked kills available.</p> : !hasSufficientData ? <p>Insufficient data. Need at least 3 reference players for comparison. Found {peers.length}.</p> : <>
        <p>{peers.length} {role} {reference ? 'players from ' + reference.label : 'ranked kills'}. Compare fight lengths, specializations and assignments before changing your rotation. Wipes may end early.</p>
        {peers.map((p,i) => <p key={p.code + i}><a href={`https://${site}.warcraftlogs.com/reports/${p.code}#fight=${p.fight}`} target="_blank" rel="noreferrer">{p.spec} · {time(p.duration)}</a> · {p.casts.slice(0,6).map(c => c[1]).join(' → ')}</p>)}
        {rows[0]?.median > rows[0]?.own && <p>Check whether {rows[0].spell} fits your assignment. The sample used it more often.</p>}
        <div className="review-scroll"><table><thead><tr><th>Ability</th><th>{player.name} / min</th><th>{reference ? 'Raid' : 'Ranked'} median / min</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.spell}><td>{r.spell}</td><td>{r.own.toFixed(1)}</td><td>{r.median.toFixed(1)}</td></tr>)}</tbody></table></div>
        {roleMetrics.map(m => renderRoleMetric(m, peers, reference, sample.duration))}
      </>)}
  </>
}

function getRoleMetrics(role: string) {
  // Role detection based on class subType
  const healerClasses = ['Shaman', 'Priest', 'Paladin', 'Druid']
  const tankClasses = ['Warrior', 'Paladin']
  if (healerClasses.includes(role)) return [
    { key: 'hps', label: 'Effective HPS', format: (v: number) => v.toFixed(1) },
    { key: 'overhealing_pct', label: 'Overhealing %', format: (v: number) => v.toFixed(1) + '%' },
    { key: 'dispels', label: 'Dispels / s', format: (v: number) => v.toFixed(2) },
  ]
  if (tankClasses.includes(role)) return [
    { key: 'damage_taken_per_s', label: 'Damage taken / s', format: (v: number) => v.toFixed(1) },
    { key: 'dispels', label: 'Dispels / s', format: (v: number) => v.toFixed(2) },
  ]
  // DPS gets DPS (already shown in ability table) and dispels
  return [
    { key: 'dispels', label: 'Dispels / s', format: (v: number) => v.toFixed(2) },
  ]
}

function renderRoleMetric(metric: { key: string; label: string; format: (v: number) => string }, peers: Peer[], reference: any, sampleDuration: number) {
  const ownValue = peers.find(p => p.code === peers[0]?.code && p.fight === peers[0]?.fight)?.[metric.key as keyof Peer]
  const median = medianMetric(peers, metric.key as keyof Peer)
  const hasOwn = ownValue != null
  const hasMedian = median != null

  if (!hasOwn && !hasMedian) return null

  return <div key={metric.key} className="role-metric">
    <p><strong>{metric.label}</strong>: {hasOwn ? metric.format(ownValue as number) : '—'} {reference ? 'vs' : 'vs'} {hasMedian ? metric.format(median) : 'Insufficient data'}</p>
  </div>
}
