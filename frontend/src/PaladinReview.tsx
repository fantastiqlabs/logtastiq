import { time, type EventRow, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import { paladin } from './paladin'
import { LogLink } from './LogLink'

type Props = { share?:number; shares:number[]; data:Review; id:string; fight:ProfilePull['fight']; site:string; code:string }

function assignments({data,id,fight,site}:Props) {
  try {
    const scope = planScope(site,fight.name,fight.difficulty)
    return readPlans(localStorage.getItem(scope)).filter(p =>
      [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    return null
  }
}

export function PaladinReview(props:Props) {
  const {data,id,fight,site,code} = props
  const {fight_id:pull,duration_ms:duration} = fight
  const plans = assignments(props)
  const {blessings,judgements,cooldowns,targets} = paladin(data,id,duration)
  const link = {site,code,fight:pull,source:id}
  const rows = (events:EventRow[]) => events.map(([at,kind,,target,name,spell],i) =>
    <p key={i}><LogLink {...link} tab={kind==='cast'?'casts':kind==='gain'||kind==='renew'||kind==='lose'?'buffs':'debuffs'}
      atMs={fight.start_time_ms+at} label={time(at)}/> · {spell} · {kind} · {name || 'Unknown'} {target && '#'+target}</p>)
  const list = (label:string,events:EventRow[]) => events.length
    ? <details><summary>{label} · {events.length}</summary>{rows(events)}</details>
    : <p>{label} · No events recorded.</p>
  const peers = props.shares
  const partial = data.incomplete.filter(s => ['casts','buffs','effects'].includes(s))
  return <div className="paladin-review">
    <h4>{fight.name} · {time(duration)} <LogLink {...link} tab="casts"/></h4>
    {partial.length>0 && <p>Partial history · {partial.join(', ')}</p>}
    {list('Blessing casts and buff events',blessings)}
    <h4>Judgement by target <LogLink {...link} tab="debuffs" label="Debuff log"/></h4>
    {list('Judgement casts',judgements)}
    {targets.length ? targets.map(({key,events,shared,covered}) => <details key={key}>
      <summary>{events[0][5]} · {events[0][4]} #{events[0][3]} · {covered == null ? 'Coverage unavailable' :
        time(covered)+' observed · '+(100*covered/duration).toFixed(1)+'% of pull'}</summary>
      {shared && <p>Multiple sources prevent individual attribution.</p>}
      {rows(events)}
    </details>) : <p>No paired Judgement evidence. Casts alone cannot establish coverage.</p>}
    <p>{!partial.includes('casts') && props.share != null && peers.length >= 3
      ? 'Judgement share of casts · '+props.share.toFixed(1)+'% vs '+(peers.reduce((a,b) => a+b,0)/peers.length).toFixed(1)+'% mean across '+peers.length+' same-spec and role samples with Judgement casts.'
      : 'Comparison requires Judgement cast shares and three matching spec and role samples.'}</p>
    <h4>Defensive cooldowns</h4>
    {list('Defensive casts',cooldowns)}
    <p>Tracked spells use English log names. Protective blessings can appear in both lists. Casts do not confirm damage prevented.</p>
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </div>
}
