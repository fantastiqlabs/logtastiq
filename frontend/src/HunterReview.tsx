import { time, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import { hunter } from './hunter'
import { LogLink } from './LogLink'

type Props = { data:Review; id:string; fight:ProfilePull['fight']; site:string; code:string; ammo?:string|null }

function assignments({data,id,fight,site}:Props) {
  try {
    const scope = planScope(site,fight.name,fight.difficulty)
    return readPlans(localStorage.getItem(scope)).filter(p =>
      [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    return null
  }
}

export function HunterReview(props:Props) {
  const {data,id,fight,site,code,ammo} = props
  const plans = assignments(props)
  const {partial,shots,windows,traps,pets} = hunter(data,id,fight.duration_ms)
  return <div className="hunter-review">
    <h4>{fight.name} · {time(fight.duration_ms)} <LogLink site={site} code={code} fight={fight.fight_id} source={id} tab="casts"/></h4>
    {partial && <p role="status">Partial casts. Shot intervals and pet activity percentages unavailable.</p>}
    <p>Ammunition · {ammo || 'Unavailable from logged equipment'}</p>
    <h4>Shot weaving</h4>
    <details><summary>Shots · {shots.length} recorded</summary>
      {shots.map(([at,,,,name,spell],i) => <p key={i}>{time(at)} · {spell} · {name}</p>)}
    </details>
    {windows.length ? <details><summary>Between Auto Shots · {windows.length} intervals</summary>
      <p>Check target changes and movement before interpreting longer gaps.</p>
      {windows.map(w => <p key={w.start}>{time(w.start)}–{time(w.end)} ({time(w.end-w.start)}) · {w.between.join(' · ') || 'No intervening casts recorded'}</p>)}
    </details> : <p>Intervals require two Auto Shots and a complete cast stream.</p>}
    <h4>Pet activity</h4>
    <p>Five-second windows with a recorded pet cast, including the final short window. Exact uptime is unavailable from casts alone.</p>
    {pets.length ? pets.map(p => <details key={p.id}>
      <summary>{p.name} #{p.id} · {p.percent === null ? 'Coverage unavailable' : p.active+'/'+p.bins+' windows ('+p.percent.toFixed(1)+'%)'}</summary>
      <p>{p.times.map(time).join(' · ')}</p>
    </details>) : <p>No pet casts with verified ownership recorded.</p>}
    <h4>Traps and assignments</h4>
    <details><summary>Trap casts · {traps.length} recorded</summary>
      {traps.map(([at,,,,,spell],i) => <p key={i}>{time(at)} · {spell}</p>)}
    </details>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </div>
}
