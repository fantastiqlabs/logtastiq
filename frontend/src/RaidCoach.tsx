import {useState} from 'react'
import {healingCoverage,average,matches,measures,type Member,type Pull} from './averages'
import {gearReview} from './coaching'
import {validNight,type SavedNight} from './history'
import {LogLink} from './LogLink'
import type {LogTab} from './log-link'

type Night={code:string;guild:string|null;zone:string|null;start_time:string}
type Props={night:Night;site:string;pull:Pull;players:Member[];peers:{reference:Pull&{report_code:string};players:Member[]}[]}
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
export default function RaidCoach({night,site,pull,players,peers}:Props){
  const [id,select]=useState(0)
  const who=players.find(p=>p.id===id)
  const roster=who?[who]:players
  const coverage=healingCoverage(pull,roster.map(p=>p.id))
  const current=measures(pull,roster.map(p=>p.id),!!who)
  const seen=new Set([night.code+'-'+pull.fight.fight_id])
  const samples=peers.flatMap(({reference:r,players:group})=>{
    const key=r.report_code+'-'+r.fight.fight_id
    if(!matches(pull,r)||seen.has(key))return []
    seen.add(key)
    const ids=group.filter(p=>!who||who.subType&&p.subType===who.subType&&(!who.specName||p.specName===who.specName)).map(p=>p.id)
    return ids.length?[{code:r.report_code,fight:r.fight.fight_id,data:measures(r,ids,!!who)}]:[]
  })
  const rows=categories.map(([key,label,tab])=>{
    const value=current[key]
    const avg=average(samples.map(s=>s.data[key]))
    const delta=value!==null&&avg.value!==null?value-avg.value:null
    const format=(v:number|null,gap=false)=>{
      if(v===null)return '—'
      const seconds=Math.round(Math.abs(v))
      const unit=key==='overheal'?(gap?' pp':'%'):''
      const amount=key==='speed'?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):Math.abs(v).toLocaleString(undefined,{maximumFractionDigits:1})+unit
      return (gap&&Math.abs(v)>=(key==='speed'?.5:.05)?v>0?'+':'−':'')+amount
    }
    return {key,label,tab,value,avg,delta,format}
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
  return <section className="review raid-coach">
    <div className="review-controls"><h3>Raid coach</h3><label>Review <select aria-label="Coach focus" value={id} onChange={e=>select(Number(e.target.value))}>
      <option value={0}>Entire raid</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
    <p>{pull.fight.name} · {who?[who.subType,who.specName].filter(Boolean).join(' '):'Raid totals'} · {samples.length} matched pulls. {samples.length<3?'Small sample. ':''}Each pull counts once. A dash means unavailable. Kill time is raid-wide.</p>
    <div className="review-scroll"><table><thead><tr><th>Metric</th><th>This pull</th><th>Average</th><th>Gap</th><th>Pulls</th><th>Evidence</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.key}><th>{r.label}</th><td>{r.format(r.value)}</td><td>{r.format(r.avg.value)}</td><td>{r.format(r.delta,true)}</td><td>{r.avg.n}</td>
        <td><LogLink {...target} source={r.key==='speed'?undefined:who?.id} tab={r.tab}/></td></tr>)}</tbody></table></div>
    <p>Gap = this pull minus average. Overhealing gap in percentage points · reported for {coverage.known.length} of {coverage.total} healing entries on this pull. Check roles and assignments before interpreting differences.</p>
    {!!samples.length&&<details><summary>Matched pulls</summary>{samples.map(s=><LogLink key={s.code+s.fight} site={site} {...s} label={s.code+' #'+s.fight}/>)}</details>}
    <h4>Next raid</h4>
    {tips.length?<ol>{tips.slice(0,3).map(t=><li key={t.tab}>{t.text} <LogLink {...target} tab={t.tab}/></li>)}</ol>:<p>No clear priority from this sample. Select a player to check gear and performance.</p>}
    {past!==null&&current.deaths!==null&&roster.length?<p>Survival · {Math.round(100*alive/roster.length)}% this pull vs {Math.round(past)}% across {nights.length} earlier saved nights.
      {nights.map(n=><LogLink key={n.code} site={site} code={n.code} label={n.code}/>)}</p>:<p>Save comparable nights in Guild Progress to track survival here.</p>}
  </section>
}
