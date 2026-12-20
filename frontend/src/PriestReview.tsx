import { useState } from 'react'
import type { Member } from './averages'
import { time, type Review } from './coverage'
import type { ProfilePull, Reference } from './deficits'
import { LogLink } from './LogLink'
import { planScope, provider, readPlans } from './planner'
import { priest } from './priest'

type Props = { data:Review; player:Member; role?:string; pull:ProfilePull; refs:Reference[]; site:string; code:string }

export function PriestReview({data,player,role,pull,refs,site,code}:Props) {
  const [compare,setCompare] = useState(true)
  const result = priest(data,player,role,pull,refs)
  if (!result) return <p>Priest evidence unavailable.</p>
  const {efficiency,mean,samples,casts,shields,dispels,partial} = result
  const {fight} = pull
  const id = String(player.id)
  const link = {site,code,fight:fight.fight_id,source:id}
  const stamp = (at:number,tab:'casts'|'buffs'|'dispels',source=id) =>
    <LogLink {...link} source={source} tab={tab} atMs={fight.start_time_ms+at} label={time(at)}/>
  let plans
  try {
    plans = readPlans(localStorage.getItem(planScope(site,fight.name,fight.difficulty)))
      .filter(p => [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    plans = null
  }
  return <div className="priest-review">
    <h4>{fight.name} · {time(fight.duration_ms)} <LogLink {...link} tab="healing"/></h4>
    {data.incomplete.length > 0 && <p>Partial history · {data.incomplete.join(', ')}</p>}
    <h4>Healing efficiency</h4>
    <p>{efficiency == null ? 'Unavailable' : efficiency.toFixed(1)+'%'} · Effective healing divided by effective healing plus overhealing. Mana efficiency requires separate resource evidence.</p>
    <label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Compare matching healer spec</label>
    {compare && <p>{samples} matching kills · {mean == null || efficiency == null
      ? 'Comparison needs a measured pull and three compatible kills.' : mean.toFixed(1)+'% mean effective share'}</p>}
    {casts.length ? <details><summary>Healing casts · {casts.length}</summary>
      {casts.map(([at,,,,name,spell],i)=><p key={i}>{stamp(at,'casts')} · {spell} · {name}</p>)}
    </details> : <p>No tracked healing casts recorded.</p>}
    <h4>Power Word: Shield</h4>
    {shields.length ? shields.map(({target,rows,covered})=><details key={target}>
      <summary>{rows[0][4]} · {covered == null ? 'Duration unavailable' :
        time(covered)+' observed ('+(100*covered/fight.duration_ms).toFixed(1)+'% of pull)'}</summary>
      {rows.map(([at,kind],i)=><p key={i}>{stamp(at,'buffs',target)} · {kind}</p>)}
    </details>) : <p>No shield buff history recorded.</p>}
    <p>Duration requires paired gains and losses. Absorption and mana cost are unmeasured here.</p>
    <h4>Dispels</h4>
    {dispels == null ? <p>Dispel history unavailable.</p> : <details>
      <summary>Recorded removals · {dispels.length}{partial && ' · Partial history'}</summary>
      {dispels.map((e,i)=><p key={i}>{stamp(e.timestamp-fight.start_time_ms,'dispels')} · {
        pull.abilities?.find(a=>Number(a.gameID)===e.extraAbilityGameID)?.name ?? 'Unknown effect'} · {
        data.players.find(p=>p.id===String(e.targetID))?.name ?? 'Unknown target'}</p>)}
    </details>}
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i)=><p key={i}>{provider(data.players,p.primary)===id?'Primary':'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until == null?'end':p.until+'s'}</p>)
      : <p>{plans?'No saved assignment uniquely matches this player.':'Saved assignments unavailable.'}</p>}
  </div>
}
