import { time, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, readPlans } from './planner'
import { cursePlans, warlock } from './warlock'
import { LogLink } from './LogLink'

type Props = { data:Review; id:string; fight:ProfilePull['fight']; site:string; code:string }

function assignments({data,id,fight,site}:Props) {
  try {
    const scope = planScope(site,fight.name,fight.difficulty)
    return cursePlans(readPlans(localStorage.getItem(scope)),data,id)
  } catch {
    return null
  }
}

export function WarlockReview(props:Props) {
  const {data,id,fight,site,code} = props
  const plans = assignments(props)
  const {taps,casts,curses,dots} = warlock(data,id,fight.duration_ms)
  return <div className="warlock-review">
    <h4>{fight.name} · {time(fight.duration_ms)} <LogLink site={site} code={code} fight={fight.fight_id} source={id} tab="casts"/></h4>
    {data.incomplete.includes('casts') && <p role="status">Partial cast history. Counts include only recorded casts.</p>}
    {data.incomplete.includes('effects') && <p role="status">Partial debuff history. Uptime unavailable.</p>}
    <h4>Curse assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.spell} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'} · Primary {p.primary || 'unknown'}{p.backup && ' · Backup '+p.backup}</p>)
      : <p>{plans ? 'No saved curse assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
    <details><summary>Curse casts · {casts.length} recorded</summary>
      {casts.map(([at,,,target,name,spell],i) => <p key={i}>{time(at)} · {spell} · {name} {target && '#'+target}</p>)}
    </details>
    <p>Check possible overwrites against the plan. Casts alone cannot confirm application or replacement.</p>
    {!curses.length && <p>No attributed curse auras recorded.</p>}
    {curses.map(r => <details key={r.target+r.spell}>
      <summary>{r.spell} · {r.name} #{r.target} · {r.evidence.length} aura events</summary>
      {r.evidence.map((line,i) => <p key={i}>{line}</p>)}
    </details>)}
    <h4>Damage over time</h4>
    {dots.length ? <>
      <p>Estimated share of the whole pull from application until removal or pull end. Target availability can vary. Ambiguous intervals have no estimate.</p>
      {dots.map(r => <details key={r.target+r.spell}>
        <summary>{r.name} #{r.target} · {r.spell} · {r.percent === null ? 'Unavailable' : r.percent.toFixed(1)+'%'}</summary>
        {r.evidence.map((line,i) => <p key={i}>{line}</p>)}
      </details>)}
    </> : <p>No tracked damage-over-time auras recorded for this player.</p>}
    <h4>Life Tap · {taps.length} recorded</h4>
    <p>{taps.map(time).join(' · ') || 'No Life Tap casts recorded.'}</p>
    <p>Check health and mana in the log before judging timing.</p>
  </div>
}
