import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reviewPulls, type RaidDeath, type Pull, type ReplayHit } from './survival'
import './review.css'

export function DeathReplay({ death }: { death: RaidDeath }) {
  const [open, setOpen] = useState(false)
  const query = useQuery<ReplayHit[]>({
    queryKey: ['death-replay', death.replayUrl],
    enabled: open && !!death.replayUrl,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(death.replayUrl!, { signal })
      if (!response.ok) throw new Error('Replay unavailable')
      return response.json()
    },
  })
  const hits = death.replay ?? query.data
  return <details className="replay" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Replay 10s</summary>
    {open && (query.isError ? <button onClick={() => query.refetch()}>Retry replay</button>
      : !hits ? <span role="status">Loading…</span>
      : !hits.length ? <p>No damage or healing recorded in this window.</p>
      : <ol aria-label={`Last ten seconds for ${death.player}`}>
        {hits.map((hit, i) => <li key={i}>
          <time>{(hit.offset / 1000).toFixed(2)}s</time>
          <b className={hit.kind}>{hit.kind === 'heal' ? '+' : '−'}{hit.amount?.toLocaleString() ?? '?'}</b>
          <span>{hit.ability} · {hit.source}</span>
        </li>)}
        <li><time>0.00s</time><b>Death</b><span>{death.player}</span></li>
      </ol>)}
  </details>
}

export function Survival({ pulls, rows, local }: { pulls: Pull[]; rows: RaidDeath[]; local: boolean }) {
  const [boss, setBoss] = useState('')
  const [wipes, setWipes] = useState(false)
  const [limit, setLimit] = useState(3)
  const options = [...new Set(pulls.map(p => p.boss))]
  const chosen = options.includes(boss) ? boss : ''
  const scope = pulls.filter(p => (!chosen || chosen === p.boss) && (!wipes || p.kill === false))
  const { attempts, openings, players } = reviewPulls(scope, rows)
  const count = attempts.filter(p => p.kill === false).length
  return <section className="review">
    <h3>Survival &amp; wipes</h3>
    <div className="review-controls">
      <select aria-label="Boss" value={chosen} onChange={e => setBoss(e.target.value)}>
        <option value="">All bosses</option>{options.map(name => <option key={name}>{name}</option>)}
      </select>
      <label><input type="checkbox" checked={wipes} onChange={e => setWipes(e.target.checked)} /> Wipes only</label>
      <select aria-label="Deaths per pull" value={limit} onChange={e => setLimit(Number(e.target.value))}>
        <option value={1}>First death</option><option value={3}>First three deaths</option><option value={0}>All deaths</option>
      </select>
    </div>
    {!attempts.length ? <p>No matching boss pulls.</p> : <>
      <div className="review-stats">
        <div><small>Boss pulls</small><strong>{attempts.length}</strong></div>
        <div><small>Wipes</small><strong>{count}</strong></div>
        <div><small>Most frequent first death on wipes</small><strong>{openings[0] ? `${openings[0][0]} · ${openings[0][1]}/${count}` : 'No recorded pattern'}</strong></div>
      </div>
      {openings.length > 1 && <p>Other first deaths on wipes · {openings.slice(1).map(([name,n]) => `${name} ×${n}`).join(' · ')}</p>}
      <p>Only pulls marked as wipes count toward wipe patterns. Death order alone cannot explain a wipe. {local && 'Last hits are estimates. '}</p>
      <div className="review-scroll">{attempts.map(pull => <div className="review-attempt" key={pull.id}>
        <h4>#{pull.id} · {pull.boss} · {pull.kill === null ? 'Incomplete' : pull.kill ? 'Kill' : 'Wipe'}</h4>
        {!pull.rows.length && <p>No recorded deaths</p>}
        {pull.rows.slice(0, limit || undefined).map((d, i) => <div className="attempt-row" key={i}>
          <time>{i + 1}. {(d.time / 1000).toFixed(1)}s</time><strong>{d.player}</strong><span>{d.ability}</span>
          <DeathReplay key={d.replayUrl ?? d.time} death={d} />
        </div>)}
      </div>)}</div>
      <h4>Survival leaderboard</h4>
      <p>All deaths in the selected pulls count here. First and first three count pulls once per player. Survival uses {local ? 'observed participants' : 'reported rosters'} and recorded deaths.</p>
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>Survived</th><th>First</th><th>First three</th><th>Deaths</th></tr></thead>
        <tbody>{players.map((p,i) => <tr key={i}><td>{p.name}</td><td>{p.survived}/{p.pulls} · {Math.round(100*p.survived/p.pulls)}%</td><td>{p.first}</td><td>{p.early}</td><td>{p.deaths}</td></tr>)}</tbody>
      </table></div>
    </>}
  </section>
}
