import { useState } from 'react'
import { Skull } from 'lucide-react'
import { hallScores } from './hall'
import type { Pull, RaidDeath } from './survival'
import './hall.css'

type Score = ReturnType<typeof hallScores>['scores'][number]

function titleFor(score: Score) {
  if (score.deaths > score.pulls) return 'Back for seconds'
  if (score.first >= 2) return 'Opening act'
  if (score.deaths >= 2 && score.events.every(event => event.ability === score.events[0].ability && event.ability !== 'Unknown ability')) {
    return 'Loyal customer'
  }
  if (score.first) return 'Early bird'
  return 'Floor inspector'
}

function sameScore(a: Score, b: Score) {
  return a.deaths === b.deaths && a.first === b.first && a.early === b.early
}

export function HallOfShame({ pulls, rows, local, initialAbility='' }: { initialAbility?:string; pulls: Pull[]; rows: RaidDeath[]; local: boolean }) {
  const [boss, setBoss] = useState('')
  const [ability, setAbility] = useState(initialAbility)
  const [limit, setLimit] = useState(0)
  const [wipesOnly, setWipesOnly] = useState(false)
  const [beforeCollapse, setBeforeCollapse] = useState(false)
  const bosses = [...new Set(pulls.map(p => p.boss))].sort((a, b) => a.localeCompare(b))
  const { scores, abilities, pullCount, excluded } = hallScores(pulls, rows, { boss, ability, wipesOnly, beforeCollapse, limit })
  const total = scores.reduce((sum, player) => sum + player.deaths, 0)
  const rank = (score: Score) => scores.findIndex(other => sameScore(score, other)) + 1

  return <section className="review hall" aria-label="Hall of Shame">
    <header>
      <Skull size={26} aria-hidden="true" />
      <h3>Hall of Shame</h3>
      <small>Guild banter</small>
    </header>
    <p>Who got the closest look at the floor? Assignments, tanking and intentional wipes all affect these counts.</p>
    <div className="review-controls">
      <label>Boss
        <select value={boss} onChange={e => { setBoss(e.target.value); setAbility('') }}>
          <option value="">All bosses</option>
          {bosses.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label>{local ? 'Last logged hit' : 'Killing ability'}
        <select value={ability} onChange={e => setAbility(e.target.value)}>
          <option value="">All abilities</option>
          {abilities.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label>Death order
        <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
          <option value={0}>All deaths</option>
          <option value={1}>First death</option>
          <option value={3}>First three deaths</option>
        </select>
      </label>
    </div>
    <div className="hall-options">
      <label><input type="checkbox" checked={wipesOnly} onChange={e => { setWipesOnly(e.target.checked); setAbility('') }} /> Wipes only</label>
      <label><input type="checkbox" checked={beforeCollapse} onChange={e => setBeforeCollapse(e.target.checked)} /> Hide deaths after a collapse</label>
    </div>
    {beforeCollapse && <p>On wipes, hide deaths after three different players die within 10 seconds. This estimates when a pull fell apart. {excluded} hidden before filtering by ability or order.</p>}
    <p role="status">{pullCount} boss {pullCount === 1 ? 'pull' : 'pulls'} · {scores.length} {scores.length === 1 ? 'player' : 'players'} · {total} matching {total === 1 ? 'death' : 'deaths'}</p>
    {scores.length ? <>
      <div className="review-scroll">
        <table aria-label="Hall of Shame standings">
          <thead><tr><th>Rank</th><th>Player</th><th>Deaths</th><th>Pulls</th><th>First</th><th>First three</th></tr></thead>
          <tbody>{scores.map(score => <tr key={score.id}>
            <td>#{rank(score)}</td>
            <td>
              <details>
                <summary>{score.name}</summary>
                <ul>{score.events.map((event, i) => <li key={i}>
                  {event.fight} · {(event.time / 1000).toFixed(1)}s · {event.ability}
                </li>)}</ul>
              </details>
              <small>{titleFor(score)}</small>
            </td>
            <td><b>{score.deaths}</b><meter aria-label={`${score.name} deaths`} min={0} max={scores[0].deaths} value={score.deaths} /></td>
            <td>{score.pulls}</td><td>{score.first}</td><td>{score.early}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p>Expand a player for timestamps. Repeat deaths count separately. Pulls, First and First three count distinct pulls. Death order uses the whole pull before ability filtering. Ties break on First, then First three.</p>
    </> : <p>No matching deaths. Try another boss or a wider filter.</p>}
    {local && <p>Uploaded logs use the last recorded hit within 2.5 seconds as an estimate.</p>}
  </section>
}
