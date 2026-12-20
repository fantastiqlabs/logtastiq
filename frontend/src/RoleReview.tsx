import type {Member} from './averages'
import {BossTargets} from './BossTargets'
import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import type {Evidence} from './investigation'
import {stamp} from './progression'
import {defensiveTime,incomingAtDeaths,roleMetrics,roleReview,type SupportRole,type Metric} from './role-review'
import type {deficits,ProfilePull,Reference} from './deficits'
import {LogLink} from './LogLink'

const names:Record<Metric,string>={hps:'Effective HPS',overheal:'Overheal %',dispels:'Dispels',taken:'Damage taken / s',interrupts:'Interrupts',deaths:'Deaths'}
const fmt=(n:number|null)=>n===null?'—':n.toLocaleString(undefined,{maximumFractionDigits:1})
type Props={players:Member[];role:SupportRole;pull:ProfilePull;refs:Reference[];rows:ReturnType<typeof deficits>;broader:boolean;select:(id:string)=>void;site:string;code:string}
export function RoleReview({players,role,pull,refs,rows,broader,select,site,code}:Props){
  const healing=role==='healers'
  const [open,setOpen]=useState(false)
  const fight=pull.fight.fight_id,duration=pull.fight.duration_ms
  const replay=useQuery({queryKey:['replay',site,code,fight,duration],enabled:open,staleTime:60000,retry:false,
    queryFn:async({signal}):Promise<Evidence>=>{
      const res=await fetch('/api/reports/'+code+'/fights/'+fight+'/class-review?replay=true&site='+site,{signal})
      if(!res.ok)throw Error('Replay unavailable')
      return res.json()
    }})
  const deaths=replay.data&&open?incomingAtDeaths(replay.data):null
  const target={site,code,fight:pull.fight.fight_id}
  return <>
    <h4>{healing?'Healers':'Tanks'} · {pull.fight.name}</h4>
    <p>{healing?'Check healing against incoming damage and assigned targets. Overhealing uses effective healing plus overheal as the denominator.':'The comparison table uses full-pull damage per second. Expand Boss targets and swaps to isolate time targeted on this pull.'}</p>
    {!healing&&site==='forever'&&<BossTargets start={pull.fight.start_time_ms} {...{code,site,fight,duration,players}}/>}
    <p>Below each role metric is the average from at least three matched kills. Each kill counts once. Check assignments before comparing players.</p>
    <div className="review-controls"><LogLink {...target} tab="deaths" label="Review deaths"/><LogLink {...target} tab="damage-taken" label="Incoming damage"/>
      {healing&&<LogLink {...target} tab="healing" label="Review healing"/>}</div>
    <div className="review-scroll"><table><thead><tr><th>Player</th>{roleMetrics[role].map(k=><th key={k}>{names[k]}</th>)}<th>DPS</th><th>Casts</th></tr></thead>
      <tbody>{[...rows].sort((a,b)=>a.player.name.localeCompare(b.player.name)).map(({player,dps})=>
        <tr key={player.id}><td><strong>{player.name}</strong><small>{player.specName} {player.subType}</small></td>
          {roleReview(pull,player,role,refs,broader).map(m=><td key={m.metric}>{fmt(m.current)}
            <small>Avg {fmt(m.mean)} · {m.kills} {m.kills===1?'kill':'kills'}</small></td>)}
          <td>{fmt(dps)}</td><td><button aria-label={'Analyze '+player.name} onClick={()=>select(String(player.id))}>Analyze →</button></td>
        </tr>)}</tbody></table></div>
    {!rows.length&&<p>No players with this recorded role on this pull.</p>}
    <details onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>Healing around deaths and tracked defensives</summary>
      {open&&(replay.isError?<button onClick={()=>replay.refetch()}>Retry event history</button>:!replay.data?<p>Reading replay…</p>:<>
        <h4>Raid deaths</h4>
        {!deaths?<p>Complete damage, healing and death events are required.</p>:!deaths.length?<p>No deaths recorded.</p>:<>
          <p>Totals for each victim include all healers, the second of death and up to four preceding seconds. Events within the same second can occur in either order.</p>
          <div className="review-scroll"><table><thead><tr><th>Player</th><th>Window</th><th>Damage taken</th><th>Healing received</th></tr></thead>
            <tbody>{deaths.map((d,i)=><tr key={i}><td>{d.name}</td><td>{stamp(d.start*1000)}–{stamp(d.at)}</td><td>{fmt(d.damage)}</td><td>{fmt(d.healing)}</td></tr>)}</tbody>
          </table></div>
        </>}
        <h4>Tracked defensive uptime</h4>
        <p>Share of the full pull with a tracked defensive or shield on the player. Only timed aura pairs count. Overlaps count once. A dash means no verified interval.</p>
        {rows.map(({player})=>{
          const result=defensiveTime(replay.data!,String(player.id),duration)
          return <p key={player.id}>{player.name} · {result?fmt(result.percent)+'% · '+result.spells.join(', '):'—'}</p>
        })}
      </>)}
    </details>
  </>
}
