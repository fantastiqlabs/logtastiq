import { time, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import { warrior, type RageReplay } from './warrior'
import { useQuery } from '@tanstack/react-query'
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

export function WarriorReview(props:Props) {
  const {data,id,fight,site,code} = props
  const {fight_id:pull,duration_ms:duration} = fight
  const replay = useQuery({queryKey:['replay',site,code,pull,duration],retry:false,staleTime:60000,
    queryFn:async({signal}):Promise<RageReplay> => {
      const res = await fetch('/api/reports/'+code+'/fights/'+pull+'/class-review?replay=true&site='+site,{signal})
      if (!res.ok) throw Error('Replay unavailable')
      return res.json()
    }})
  const plans = assignments(props)
  const {executes,targets,rage,partial} = warrior(data,id,duration,replay.data)
  const link = {site,code,fight:pull,source:id}
  const peers = props.shares
  const timestamp = (at:number,tab:'casts'|'debuffs'|'resources') =>
    <LogLink {...link} tab={tab} atMs={fight.start_time_ms+at} label={time(at)}/>
  return <div className="warrior-review">
    <h4>{fight.name} · {time(duration)} <LogLink {...link} tab="casts"/></h4>
    <h4>Rage at cast time <LogLink {...link} tab="resources" label="Resource log"/></h4>
    {replay.data?.incomplete.includes('casts') && <p>Partial resource history.</p>}
    {rage.length ? <details>
      <summary>Rage samples · {rage.length} · Recorded costs · {rage.filter(s => s.cost != null).length}</summary>
      <p>Both values use the maximum rage recorded on that cast.</p>
      {rage.map((s,i) => <p key={i}>{timestamp(s.at,'resources')} · {s.spell} · Rage {s.percent == null ? 'unknown' : s.percent+'%'} · Cost {s.cost == null ? 'unknown' : s.cost+'%'}</p>)}
    </details> : <p title="Requires a cast with the Warrior’s own rage resource and maximum.">{replay.isFetching ? 'Loading rage…' : 'Rage unavailable. Explicit cast resources required.'}</p>}
    <h4>Execute timing</h4>
    {partial && <p>Partial cast history.</p>}
    {executes.length ? <details><summary>{executes.length} Execute casts · First at {time(executes[0][0])}</summary>
      {executes.map(([at,,,,target],i) => <p key={i}>{timestamp(at,'casts')} · {target}</p>)}
    </details> : <p>No Execute casts recorded.</p>}
    <p>Target health and phase boundaries are unverified. Casts alone cannot establish eligible time.</p>
    <p>{!partial && props.share != null && peers.length >= 3
      ? 'Execute share of casts · '+props.share.toFixed(1)+'% vs '+(peers.reduce((a,b) => a+b,0)/peers.length).toFixed(1)+'% mean across '+peers.length+' same-spec and role samples with recorded Execute casts.'
      : 'Execute comparison unavailable. Requires cast shares and three same-spec and role samples with recorded Execute casts.'}</p>
    <h4>Sunder Armor by target</h4>
    {data.incomplete.includes('effects') && <p>Partial debuff history.</p>}
    {targets.length ? targets.map(t => <details key={t.id}>
      <summary>{t.name} #{t.id} · {t.covered == null ? 'Coverage unavailable' : time(t.covered)+' observed · '+(100*t.covered/duration).toFixed(1)+'% of pull'}</summary>
      {t.shared && <p>Multiple sources. Individual coverage cannot be isolated.</p>}
      {t.events.map(([at,kind],i) => <p key={i}>{timestamp(at,'debuffs')} · {kind}</p>)}
    </details>) : <p>No Sunder Armor effects recorded for this Warrior.</p>}
    <p>Coverage requires paired applications and removals. Stack count and target availability are unknown.</p>
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </div>
}
