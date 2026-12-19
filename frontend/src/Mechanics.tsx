import { PullLesson } from './LearningCenter'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { bossGuideFor } from './boss-guides'
import { groundDamage, interruptReview, type CastOutcome, type Incoming } from './mechanics'

type Props = {
  fight: string
  incoming: Incoming[] | string
  casts: CastOutcome[]
  forever: boolean
  complete: boolean
}

export function Mechanics({ forever, fight, incoming, casts, complete }: Props) {
  const [learn, setLearn] = useState(false)
  const [open, setOpen] = useState(false)
  const [spell, setSpell] = useState('')
  const [all, setAll] = useState(false)
  const url = typeof incoming === 'string' ? incoming : ''
  const query = useQuery<Incoming[]>({
    queryKey: ['incoming', url],
    enabled: (open || learn) && !!url,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error('Damage events unavailable')
      return response.json()
    },
  })
  const rows = typeof incoming === 'string' ? query.data : incoming
  const guide = bossGuideFor(fight)
  const boss = guide?.aliases[0] ?? fight
  const kicks = interruptReview(boss, casts)
  const damage = all ? rows ?? [] : groundDamage(boss, rows ?? [])
  const spells = [...new Set(damage.map(row => row.ability))].sort()
  const filter = spells.includes(spell) ? spell : ''
  const selected = damage.filter(row => !filter || row.ability === filter).sort((a,b) => b.amount - a.amount)
  const cues = guide?.abilities.filter(a => a.name.toLowerCase().split(' / ').some(name =>
    selected.some(hit => hit.ability.toLowerCase() === name)))
  const amount = selected.reduce((n,r) => n + r.amount, 0)
  return <>
    <details className="review learning" onToggle={e => setLearn(e.currentTarget.open)}>
      <summary>Learning Center · Roles &amp; consumables</summary>
      {learn && <>
        {!rows && (query.isError ? <button onClick={() => query.refetch()}>Retry player damage</button> : <p role="status">Loading player damage…</p>)}
        {rows && !rows.length && <p>No player damage available for this pull. Showing general preparation.</p>}
        <PullLesson forever={forever} fight={fight} rows={rows} casts={casts} />
      </>}
    </details>
    <details className="review mechanics" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Mechanics review · {fight}</summary>
    {open && <>
      <h4>Potentially avoidable damage</h4>
      <p>Ground effects use exact ability names from the encounter guide. Review movement, timing and assignments. A tick can land before a player can move.</p>
      {!rows ? query.isError ? <button onClick={() => query.refetch()}>Retry damage events</button>
        : <p role="status">Loading damage events…</p> : <>
        <div className="review-controls">
          <label><input type="checkbox" checked={all} onChange={e => {setAll(e.target.checked); setSpell('')}} /> Include all incoming damage</label>
          <select aria-label="Damage ability" value={filter} onChange={e => setSpell(e.target.value)}>
            <option value="">All {all ? 'abilities' : 'ground effects'}</option>
            {spells.map(name => <option key={name}>{name}</option>)}
          </select>
        </div>
        {selected.length ? <>
          <div className="review-stats">
            <div><small>Players hit</small><strong>{new Set(selected.map(r => r.playerId)).size}</strong></div>
            <div><small>Hits / ticks</small><strong>{selected.reduce((n,r) => n+r.hits,0)}</strong></div>
            <div><small>{all ? 'Incoming damage' : 'Ground effect damage'}</small><strong>{amount.toLocaleString()}</strong></div>
          </div>
          {cues?.map(cue => <p key={cue.name}><b>{cue.name}</b> · {cue.summary}</p>)}
          <div className="review-scroll"><table><thead><tr><th>Player</th><th>Ability</th><th>Hits</th><th>Damage</th><th>Share</th></tr></thead>
            <tbody>{selected.map((r,i) => <tr key={i}><td>{r.player}</td><td>{r.ability}</td><td>{r.hits}</td><td>{r.amount.toLocaleString()}</td><td><meter min={0} max={amount} value={r.amount} /> {Math.round(r.amount*100/amount)}%</td></tr>)}</tbody>
          </table></div>
        </> : <p>{all ? 'No incoming damage recorded.' : 'No tracked ground effects matched. Select all damage to review other spells.'}</p>}
      </>}
      <h4>Recorded Mechanics</h4>
      <p>Enemy casts that actually occurred during the pull, with interrupt status from the logs.</p>
      {!complete && <p role="status">Cast or interrupt data is missing or partial. Counts may be incomplete.</p>}
      {kicks.length ? <div className="review-scroll"><table><thead><tr><th>Enemy / ability</th><th>Stopped</th><th>Completed</th><th>Interrupted by</th></tr></thead>
        <tbody>{kicks.map((k,i) => <tr key={i}>
          <td>{k.source} · {k.ability}</td><td>{k.stopped}</td>
          <td>{k.completed ? k.completed + ' · ' + k.times.map(t => (t/1000).toFixed(1)+'s').join(', ') : '—'}</td>
          <td>{k.players.join(', ') || '—'}</td>
        </tr>)}</tbody></table></div> : <p>No recorded mechanics observed in the available events.</p>}
      {guide && guide.abilities.length > 0 && (
        <>
          <h4>Guide Advice</h4>
          <p>Priorities and suggestions for interrupts based on the encounter guide.</p>
          <div className="review-scroll">
            {guide.abilities.filter(a => a.danger === 'interrupt').map((ability, i) => (
              <p key={i}><b>{ability.name}</b> · {ability.summary}</p>
            ))}
            {guide.abilities.filter(a => a.danger === 'interrupt').length === 0 && <p>No specific interrupt advice for this encounter.</p>}
          </div>
        </>
      )}
    </>}
    </details>
  </>
}
