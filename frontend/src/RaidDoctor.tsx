import {diagnose} from './doctor'
import {Goal,Evidence} from './Goal'
import {LogLink} from './LogLink'
import type {View} from './Workspace'
import type {Member} from './averages'
import type {ProfilePull,Reference} from './deficits'

type Props={homework:()=>void;code:string;site:string;pull:ProfilePull;players:Member[];refs:Reference[];loading:boolean
  pct:number;setPct:(n:number)=>void;go:(view:View)=>void;rotate:(id:string)=>void}
const num=(n:number|null)=>n==null?'—':Math.round(n).toLocaleString()

export default function RaidDoctor({homework,code,site,pull,players,refs,pct,setPct,go,rotate,loading}:Props){
  const {stats,rows,priorities,n,mean,goal,uses}=diagnose(code,pull,players,refs,pct)
  const link={site,code,fight:pull.fight.fight_id}
  return <section className="review">
    <h3>Raid Doctor · {pull.fight.name}</h3>
    <div className="review-controls">
      <label>Target percentile <select value={pct} onChange={e=>setPct(+e.target.value)}>
        {[50,65,75,80,90,95].map(p=><option key={p} value={p}>P{p}</option>)}
      </select></label>
      {stats.speed===null?'Kill comparisons require a confirmed kill.':loading?'Finding kills…':n+' matched kills · same boss and difficulty'}
      <button onClick={()=>go('compare')}>Comparison filters</button>
    </div>
    {stats.speed!==null&&<Goal seconds={stats.speed} dps={stats.dps} goal={goal} mean={mean} rotate={()=>rotate('')}/>}
    <h4>Next pull priorities</h4>
    {priorities.length?<ol>{priorities.map(r=><li key={r.title}>
      <p><button onClick={()=>r.id?rotate(String(r.id)):go(r.view)}>{r.title}</button> {r.detail}</p>
    </li>)}</ol>:<p>Insufficient evidence for a specific recommendation.</p>}
    <div className="review-stats">
      <div>Raid DPS<strong>{num(stats.dps)}</strong></div><div>Deaths<strong>{num(stats.deaths)}</strong></div>
      <div>Damage taken / s<strong>{num(stats.taken)}</strong></div><div>Raid HPS<strong>{num(stats.hps)}</strong></div>
      <div>Potion users / known<strong>{uses.length?uses.filter(n=>n>0).length+' / '+uses.length:'—'}</strong></div>
    </div>
    <div className="review-controls">{site==='forever'&&<button onClick={homework}>Boss Homework</button>}
      <button onClick={()=>go('readiness')}>Check consumables</button>
      <LogLink {...link} tab="healing" label="Healing on Warcraft Logs"/></div>
    <details open><summary>DPS gaps and rotations</summary>
      <p>Worst to best by percentage against the average near P{pct}. Each comparison needs three kills with the same class, spec and role. Deaths and assignments can reduce activity.</p>
      {rows.length?<div className="review-scroll"><table><thead><tr><th>Player</th><th>DPS</th><th>Peer DPS</th><th>Gap</th><th>Active</th><th>Peers in band</th><th>Review</th></tr></thead>
        <tbody>{rows.map(r=>{
          const ms=r.damage?.activeTime
          return <tr key={r.player.id}><td>{r.player.name}</td><td>{num(r.dps)}</td><td>{num(r.goal)}</td>
            <td>{r.relative==null?'—':r.relative.toFixed(1)+'%'}</td>
            <td>{ms!=null&&ms>=0&&ms<=pull.fight.duration_ms&&pull.fight.duration_ms>0?Math.round(100*ms/pull.fight.duration_ms)+'%':'—'}</td>
            <td>{r.peers.length||'—'}</td><td><button onClick={()=>rotate(String(r.player.id))}>Analyze {r.player.name}</button></td></tr>
        })}</tbody></table></div>:<p>No verified DPS roles for this pull.</p>}
    </details>
    {stats.deaths===null?<p>Death history incomplete. <LogLink {...link} tab="deaths"/></p>:
      <Evidence pull={pull} players={players} code={code} site={site}/>}
  </section>
}
