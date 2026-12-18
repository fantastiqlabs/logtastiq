import {BoxPlot,Evidence,Goal} from './Goal'
import {useState} from 'react'
import {healingCoverage,average,spread,measures,type Member,type Pull} from './averages'
import {gearReview} from './coaching'
import {validNight,type SavedNight} from './history'
import {LogLink} from './LogLink'
import type {LogTab} from './log-link'

type Night={zone_id:number|null;code:string;guild:string|null;zone:string|null;start_time:string}
type Props={rotate:(player?:number)=>void;night:Night;site:string;pull:Pull;players:Member[];peers:{reference:Pull&{report_code:string};players:Member[]}[]}
const categories=[
  ['dps','DPS','damage-done'],['taken','Damage taken / s','damage-taken'],['speed','Kill time','summary'],
  ['overheal','Overhealing','healing'],['hps','Effective HPS','healing'],['deaths','Deaths','deaths'],
  ['interrupts','Interrupts','interrupts'],['dispels','Dispels','dispels']
] as const
function recent(site:string,night:Night,pull:Pull,who?:Member){
  try{
    const list:SavedNight[]=JSON.parse(localStorage.getItem('logtastiq.nights.v1.'+site)??'[]')
    if(!night.zone||!list.every(validNight))return []
    const group=list.find(n=>n.code===night.code)?.group??night.guild
    return list.filter(n=>n.group===group&&n.zone===night.zone&&n.code!==night.code&&Date.parse(n.date)<Date.parse(night.start_time))
      .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).flatMap(n=>{
        const members=n.pulls.filter(p=>p.boss===pull.fight.name&&p.difficulty===pull.fight.difficulty&&p.kill===pull.fight.kill)
          .flatMap(p=>p.members.filter(m=>!who||m.name===who.name&&m.job===who.subType))
        return members.length?[{code:n.code,survival:100*members.filter(m=>!m.died).length/members.length}]:[]
      }).slice(0,5)
  }catch{return []}
}
export default function RaidCoach({rotate,night,site,pull,players,peers}:Props){
  const [pct,setPct]=useState(80)
  const [id,select]=useState(0)
  const who=players.find(p=>p.id===id)
  const roster=who?[who]:players
  const ids=who?[who.id]:pull.fight.friendly_players
  const coverage=healingCoverage(pull,ids)
  const current=measures(pull,ids,!!who)
  const samples=peers.flatMap(({reference:r,players:group})=>{
    const ids=who?group.filter(p=>who.subType&&p.subType===who.subType&&(!who.specName||p.specName===who.specName)).map(p=>p.id):r.fight.friendly_players
    return ids.length?[{code:r.report_code,fight:r.fight.fight_id,data:measures(r,ids,!!who)}]:[]
  })
  const rows=categories.map(([key,label,tab])=>{
    const value=current[key]
    const values=samples.map(s=>s.data[key])
    const avg=average(values)
    const range=spread(values,pct,['speed','taken','overheal','deaths'].includes(key))
    const delta=value!==null&&avg.value!==null?value-avg.value:null
    const format=(v:number|null,gap=false)=>{
      if(v===null)return '—'
      const seconds=Math.round(Math.abs(v))
      const unit=key==='overheal'?(gap?' pp':'%'):''
      const amount=key==='speed'?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):Math.abs(v).toLocaleString(undefined,{maximumFractionDigits:1})+unit
      return (gap&&Math.abs(v)>=(key==='speed'?.5:.05)?v>0?'+':'−':'')+amount
    }
    return {key,label,tab,value,avg,delta,format,range}
  })
  const target={site,code:night.code,fight:pull.fight.fight_id,source:who?.id}
  const tips:{text:string;tab:LogTab}[]=[]
  if(current.deaths)tips.push({text:'Check the final hits before each death and plan a defensive or a heal.',tab:'deaths'})
  const gear=who?gearReview(who.gear):null
  if(gear?.checks.length)tips.push({text:'Verify gear before pulling · '+gear.checks.join(', '),tab:'summary'})
  const prompts={dps:'Compare uptime and target assignments.',taken:'Check repeated hits against tank and soak duties.',overheal:'Review overlapping heals and planned cooldowns.'}
  for(const row of rows){
    const k=row.key
    if((k==='dps'||k==='taken'||k==='overheal')&&row.avg.n>=3&&row.avg.value&&row.delta!==null&&
        row.delta*(k==='dps'?-1:1)>.1*row.avg.value)
      tips.push({text:row.label+' '+row.format(row.delta,true)+' · '+prompts[k],tab:row.tab})
  }
  const nights=recent(site,night,pull,who)
  const past=average(nights.map(n=>n.survival)).value
  const alive=roster.filter(p=>measures(pull,[p.id],true).deaths===0).length
  const speed=rows.find(r=>r.key==='speed')!
  return <section className="review raid-coach">
    <div className="review-controls"><h3>Raid coach</h3><label>Target percentile <select value={pct} onChange={e=>setPct(+e.target.value)}>{[50,65,75,80,90,95].map(n=><option key={n} value={n}>P{n}</option>)}</select></label><label>Review <select aria-label="Coach focus" value={id} onChange={e=>select(Number(e.target.value))}>
      <option value={0}>Entire raid</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
    <p>{pull.fight.name} · {who?[who.subType,who.specName].filter(Boolean).join(' '):'Raid totals'} · {samples.length} confirmed kills. {samples.length<3?'Small sample. ':''}Each kill counts once. A dash means unavailable. Kill time is raid-wide.</p>
    <p>Targets use matched kills only. Lower is faster for kill time. Damage taken, overhealing and deaths also use the lower end. Check assignments before setting individual goals.</p>
    {!who&&<Goal seconds={current.speed} dps={current.dps} goal={speed.range?.goal??null} mean={speed.avg.value} rotate={()=>rotate()}/>}
    {who&&<div className="review-controls"><button onClick={()=>rotate(who.id)}>Inspect {who.name}’s casts and gaps</button>
      <button onClick={()=>select(0)}>Back to raid goal</button></div>}
    <Evidence pull={pull} players={players} focus={who} code={night.code} site={site}/>
    <h4>Healing &amp; recovery <LogLink {...target} tab="healing"/></h4>
    <p>{current.hps?.toFixed(1)??'—'} effective HPS · {current.overheal?.toFixed(1)??'—'}% overhealing. Check healing around lethal hits before treating low output as a problem.</p>
    {!who&&<details className="goal-step"><summary>Check individual DPS and uptime</summary>
      <p>Choose a player to investigate. Active time comes from the damage table. Check movement, deaths and assignments before treating a gap as lost DPS.</p>
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>DPS</th><th>Active time</th><th>Deaths</th><th>Specialization P{pct}</th><th>Gap</th></tr></thead>
      <tbody>{players.map(p=>{
        const mine=measures(pull,[p.id],true)
        const records=(pull.tables.damage as {data?:{entries?:{id:number;activeTime?:number}[]}})?.data?.entries
        const active=records?.find(r=>r.id===p.id)?.activeTime
        const spec=p.specName&&p.subType?spread(peers.map(({reference,players:group})=>measures(reference,group.filter(m=>m.subType===p.subType&&m.specName===p.specName).map(m=>m.id),true).dps),pct):null
        return <tr key={p.id}><td><button onClick={()=>select(p.id)}>{p.name}</button></td><td>{mine.dps?.toFixed(1)??'—'}</td>
          <td>{active!=null&&active>=0&&active<=pull.fight.duration_ms?Math.round(100*active/pull.fight.duration_ms)+'%':'—'}</td>
          <td>{mine.deaths??'—'}</td><td>{spec?.goal.toFixed(1)??'—'}</td><td>{spec&&mine.dps!==null?(mine.dps-spec.goal).toFixed(1):'—'}</td></tr>
      })}</tbody></table></div></details>}
    <h4>Where you stand</h4>
    <p>● This pull · ◆ Average · ▼ P{pct} · Box shows the middle half, line marks median, whiskers span minimum to maximum. Targets require three kills.</p>
    <div className="review-scroll"><table><thead><tr><th>Metric</th><th>This pull</th><th>Average</th><th>Gap</th><th>Kills</th><th>P{pct}</th><th>Distribution</th><th>Evidence</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.key}><th>{r.label}</th><td>{r.format(r.value)}</td><td>{r.format(r.avg.value)}</td><td>{r.format(r.delta,true)}</td><td>{r.avg.n}</td><td>{r.format(r.range?.goal??null)}</td>
        <td>{r.range&&r.value!==null&&r.avg.value!==null?<BoxPlot range={r.range} current={r.value} mean={r.avg.value} format={r.format}/>:'—'}</td>
        <td><LogLink {...target} source={r.key==='speed'?undefined:who?.id} tab={r.tab}/></td></tr>)}</tbody></table></div>
    <p>Gap = this pull minus average. Overhealing gap in percentage points · reported for {coverage.known.length} of {coverage.total} healing entries on this pull. Check roles and assignments before interpreting differences.</p>
    {!!samples.length&&<details><summary>Matched kills</summary>{samples.map(s=><LogLink key={s.code+s.fight} site={site} {...s} label={s.code+' #'+s.fight}/>)}</details>}
    {site==='forever'&&night.zone_id&&<div className="review-controls">Warcraft Logs zone statistics
      {['speed','fightdps','execution','deaths','hps'].map((m,i)=><a className="log-source" key={m} target="_blank" rel="noreferrer" href={'https://forever.warcraftlogs.com/zone/statistics/'+night.zone_id+'/?metric='+m}>{['Speed','Fight DPS','Execution','Deaths','HPS'][i]} ↗</a>)}</div>}
    <h4>Next raid</h4>
    {tips.length?<ol>{tips.slice(0,3).map(t=><li key={t.tab}>{t.text} <LogLink {...target} tab={t.tab}/></li>)}</ol>:<p>No clear priority from this sample. Select a player to check gear and performance.</p>}
    {past!==null&&current.deaths!==null&&roster.length?<p>Survival · {Math.round(100*alive/roster.length)}% this pull vs {Math.round(past)}% across {nights.length} earlier saved nights.
      {nights.map(n=><LogLink key={n.code} site={site} code={n.code} label={n.code}/>)}</p>:<p>Save comparable nights in Guild Progress to track survival here.</p>}
  </section>
}
