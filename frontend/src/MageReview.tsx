import { time, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import { mage, type ManaReplay } from './mage'
import { useQuery } from '@tanstack/react-query'
import { LogLink } from './LogLink'

type Props = { data:Review; id:string; fight:ProfilePull['fight']; site:string; code:string }

function assignments({data,id,fight,site}:Props) {
  try {
    const scope = planScope(site,fight.name,fight.difficulty)
    return readPlans(localStorage.getItem(scope)).filter(p =>
      [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    return null
  }
}

export function MageReview(props:Props) {
  const {data,id,fight,site,code} = props
  const {fight_id:pull,duration_ms:duration} = fight
  const replay = useQuery({queryKey:['replay',site,code,pull,duration],retry:false,staleTime:60000,
    queryFn:async({signal}):Promise<ManaReplay> => {
      const res = await fetch('/api/reports/'+code+'/fights/'+pull+'/class-review?replay=true&site='+site,{signal})
      if (!res.ok) throw Error('Replay unavailable')
      return res.json()
    }})
  const plans = assignments(props)
  const {partial,buffGap,mix,count,cooldowns,mana,restores} = mage(data,id,duration,replay.data)
  const lowest = mana.reduce((a,b) => a.mana <= b.mana ? a : b,mana[0])
  return <div className="mage-review">
    <h4>{fight.name} · {time(duration)} <LogLink site={site} code={code} fight={pull} source={id} tab="casts"/></h4>
    {partial && <p role="status">Partial casts. Shares and cooldown offsets unavailable.</p>}
    <h4>Spell distribution · {count} recorded casts</h4>
    {mix.length ? mix.map(({spell,times}) => <details key={spell}>
      <summary>{spell} · {times.length}{!partial && ' ('+(100*times.length/count).toFixed(1)+'%)'}</summary>
      <p>{times.map(time).join(' · ')}</p>
    </details>) : <p>No casts recorded for this Mage.</p>}
    <h4>Mana at cast time</h4>
    {replay.data?.incomplete.includes('casts') && <p>Partial mana sample history.</p>}
    {lowest ? <details>
      <summary>{mana.length} samples · Lowest observed {lowest.mana}% at {time(lowest.at)}</summary>
      <p>{mana.map(s => time(s.at)+' · '+s.mana+'%').join(' / ')}</p>
    </details> : <p>{replay.isFetching ? 'Loading mana samples…' : 'Mana samples unavailable.'}</p>}
    <p>Check recovery timing against nearby samples. Amounts restored are unknown.</p>
    {restores.length ? restores.map(([at,,,,,spell],i) => <p key={i}>{time(at)} · {spell}</p>) : <p>No tracked recovery casts recorded.</p>}
    <h4>Cooldown alignment</h4>
    <p>Compare casts with the nearest Bloodlust or Heroism gain on this Mage after pull start. Timing alone cannot confirm overlap.</p>
    {buffGap && <p>Partial buffs. Cooldown offsets unavailable.</p>}
    {cooldowns.length ? cooldowns.map(({at,spell,nearest,offset},i) => <p key={i}>{time(at)} · {spell} · {
      nearest && offset !== null ? (offset === 0 ? 'Simultaneous with' : time(Math.abs(offset))+(offset < 0 ? ' before' : ' after'))+' '+nearest[5]+' at '+time(nearest[0])
        : 'Alignment unavailable'}</p>) : <p>No tracked cooldown casts recorded.</p>}
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </div>
}
