import { time, type Review } from './coverage'
import type { ProfilePull } from './deficits'
import { planScope, provider, readPlans } from './planner'
import { druid } from './druid'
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

export function DruidReview(props:Props) {
  const {data,id,fight,site,code} = props
  const {fight_id:pull,duration_ms:duration} = fight
  type Gain = { id:string; at:number; spell:number; name?:string; amount:number }
  const mana = useQuery({
    queryKey:['mana',site,code,pull,duration],retry:false,staleTime:900000,
    queryFn:async({signal}):Promise<{gains:Gain[];incomplete:string[]}> => {
      const res = await fetch('/api/reports/'+code+'/fights/'+pull+'/class-review?mana=true&site='+site,{signal})
      if (!res.ok) throw Error('Mana events unavailable')
      return res.json()
    },
  })
  const gains = mana.data?.gains?.filter(g => g.id === id) ?? []
  const plans = assignments(props)
  const {forms,hots,utility,tide} = druid(data,id,duration)
  const link = {site,code,fight:pull}
  const stamp = (at:number,tab:'casts'|'buffs'|'resources',source?:string) =>
    <LogLink {...link} source={source} tab={tab} atMs={fight.start_time_ms+at} label={time(at)}/>
  const casts = (rows:typeof forms) => rows.length ? <details>
    <summary>Casts · {rows.length} · {duration > 0 && !data.incomplete.includes('casts') ? (rows.length*60000/duration).toFixed(1)+' per minute' : 'Rate unavailable'}</summary>
    {rows.map(([at,,,,target,spell],i) => <p key={i}>{stamp(at,'casts',id)} · {spell} · {target}</p>)}
  </details> : <p>No casts recorded.</p>
  const peers = props.shares
  return <div className="druid-review">
    <h4>{fight.name} · {time(duration)} <LogLink {...link} source={id} tab="casts"/></h4>
    {data.incomplete.length > 0 && <p>Partial history · {data.incomplete.join(', ')}</p>}
    {!mana.isFetching && ![forms,hots,utility,tide,gains].some(a => a.length) && <p>No data available for these checks.</p>}
    <h4>Shapeshifting</h4>
    {casts(forms)}
    <p>Form casts do not confirm time spent in form.</p>
    <h4>Healing over time</h4>
    {hots.length ? hots.map(({key,events,applications,refreshes,covered}) => <details key={key}>
      <summary>{events[0][5]} · {events[0][4]} · Applications {applications} · Refreshes {refreshes} · {covered == null
        ? 'Coverage unavailable'
        : <><meter min={0} max={duration} value={covered}/> {time(covered)} observed ({(100*covered/duration).toFixed(1)}%)</>}</summary>
      {events.map(([at,kind,,recipient,target,spell],i) => <p key={i}>{stamp(at,'buffs',recipient)} · {target} · {spell} · {at===0 && kind==='gain'?'present at pull start':kind}</p>)}
    </details>) : <p>No tracked healing buffs recorded.</p>}
    <p>Coverage requires paired gains and losses. Starting buffs are excluded from application counts. Recipients do not confirm healing assignments.</p>
    <p>{!data.incomplete.includes('casts') && props.share != null && peers.length >= 3
      ? 'Rejuvenation share of casts · '+props.share.toFixed(1)+'% vs '+(peers.reduce((a,b) => a+b,0)/peers.length).toFixed(1)+'% mean across '+peers.length+' same-spec and role samples with Rejuvenation.'
      : 'Rejuvenation comparison unavailable. Requires recorded cast shares and three matching role and spec samples.'}</p>
    <h4>Utility</h4>
    {casts(utility)}
    <h4>Mana</h4>
    {tide.length ? tide.map(([at,kind,source,,,spell],i) => <p key={i}>{stamp(at,'buffs',id)} · {spell} {kind} · {data.players.find(p=>p.id===source)?.name ?? 'Unknown provider'}</p>) : <p>No Mana Tide buff recorded.</p>}
    {mana.data?.incomplete?.length ? <p>Partial resource history.</p> : null}
    {gains.length ? <details><summary>Recorded mana gains · {gains.length}</summary>
      {gains.map((g,i) => <p key={i}>{stamp(g.at,'resources',id)} · {g.name || 'Spell'} #{g.spell} · +{g.amount} mana</p>)}
    </details> : <p>{mana.isFetching ? 'Loading mana…' : mana.data?.gains ? 'No explicit mana gains recorded.' : 'Mana gains unavailable.'}</p>}
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i) => <p key={i}>{p.primary === data.players.find(a => a.id === id)?.name ? 'Primary' : 'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until === null ? 'end' : p.until+'s'}</p>)
      : <p>{plans ? 'No saved assignment uniquely matches this player.' : 'Saved assignments unavailable.'}</p>}
  </div>
}
