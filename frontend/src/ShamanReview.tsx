import { useState } from 'react'
import type { Member } from './averages'
import { time, type Review } from './coverage'
import type { ProfilePull, Reference } from './deficits'
import { LogLink } from './LogLink'
import { planScope, provider, readPlans } from './planner'
import { shaman } from './shaman'

type Props = { data:Review; player:Member; role?:string; pull:ProfilePull; refs:Reference[]; site:string; code:string }

export function ShamanReview({data,player,role,pull,refs,site,code}:Props) {
  const [compare,setCompare] = useState(true)
  const result = shaman(data,player,role,pull,refs)
  if (!result) return <p>Shaman evidence unavailable.</p>
  const {efficiency,mean,samples,casts,drops,totems,interrupts,partial} = result
  const {fight} = pull
  const id = String(player.id)
  const link = {site,code,fight:fight.fight_id,source:id}
  const stamp = (at:number,tab:'casts'|'buffs'|'interrupts',source=id) =>
    <LogLink {...link} source={source} tab={tab} atMs={fight.start_time_ms+at} label={time(at)}/>
  let plans
  try {
    plans = readPlans(localStorage.getItem(planScope(site,fight.name,fight.difficulty)))
      .filter(p => [p.primary,p.backup].some(name => provider(data.players,name) === id))
  } catch {
    plans = null
  }
  return <div className="shaman-review">
    <h4>{fight.name} · {time(fight.duration_ms)} <LogLink {...link} tab="healing"/></h4>
    {data.incomplete.length > 0 && <p>Partial history · {data.incomplete.join(', ')}</p>}
    <h4>Healing efficiency</h4>
    <p>{efficiency == null ? 'Data not available for healing or overhealing' : efficiency.toFixed(1)+'%'} · Effective healing divided by effective healing plus overhealing. Mana efficiency requires separate resource evidence.</p>
    <label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Compare matching healer spec</label>
    {compare && <p>{samples} matching kills · {mean == null || efficiency == null
      ? 'Comparison needs a measured pull and three compatible kills.' : mean.toFixed(1)+'% mean effective share'}</p>}
    {casts.length ? <details><summary>Healing casts · {casts.length}</summary>
      {casts.map(([at,,,,name,spell],i)=><p key={i}>{stamp(at,'casts')} · {spell} · {name}</p>)}
    </details> : <p>No tracked healing casts recorded.</p>}
    <h4>Totem coverage</h4>
    <p>Only English names ending in “Totem” are tracked. Casts show placement attempts. Coverage requires paired buff gains and losses from this Shaman on each recipient.</p>
    {drops.length ? <details><summary>Totem casts · {drops.length}</summary>
      {drops.map(([at,,,,,spell],i)=><p key={i}>{stamp(at,'casts')} · {spell}</p>)}
    </details> : <p>No tracked totem casts recorded.</p>}
    {totems.length ? totems.map(({key,rows,covered})=><details key={key}>
      <summary>{rows[0][5]} · {rows[0][4]} · {covered == null ? 'Duration unavailable' :
        time(covered)+' observed ('+(100*covered/fight.duration_ms).toFixed(1)+'% of pull)'}</summary>
      {rows.map(([at,kind],i)=><p key={i}>{stamp(at,'buffs',rows[0][3])} · {kind}</p>)}
    </details>) : <p>No totem buff history recorded.</p>}
    <h4>Interrupts</h4>
    {interrupts == null ? <p>Interrupt history unavailable.</p> : <details>
      <summary>Recorded interrupts · {interrupts.length}{partial && ' · Partial history'}</summary>
      {interrupts.map((e,i)=><p key={i}>{stamp(e.timestamp-fight.start_time_ms,'interrupts')} · {
        pull.abilities?.find(a=>Number(a.gameID)===e.extraAbilityGameID)?.name ?? 'Unknown interrupted spell'} · {
        pull.enemy_actors?.find(p=>p.id===e.targetID)?.name ?? 'Unknown target'}</p>)}
    </details>}
    <h4>Saved assignments</h4>
    {plans?.length ? plans.map((p,i)=><p key={i}>{provider(data.players,p.primary)===id?'Primary':'Backup'} · {p.spell || p.job} · {p.targets.join(', ') || 'Any target'} · {p.phase} {p.from}s–{p.until == null?'end':p.until+'s'}</p>)
      : <p>{plans?'No saved assignment uniquely matches this player.':'Saved assignments unavailable.'}</p>}
  </div>
}
