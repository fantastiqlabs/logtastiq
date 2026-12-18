import {useState} from 'react'
import {groundDamage} from './mechanics'
import {requiredDps,type Pull,type Member,type spread} from './averages'
import {LogLink} from './LogLink'

type Range=NonNullable<ReturnType<typeof spread>>
export function BoxPlot({range,current,mean,format}:{range:Range;current:number;mean:number;format:(n:number)=>string}){
  const {min,q1,median,q3,max,goal}=range
  const start=Math.min(min,current),width=Math.max(max,current)-start
  const x=(n:number)=>width?8+144*(n-start)/width:80
  const title='Min '+format(min)+' · Q1 '+format(q1)+' · Median '+format(median)+' · Q3 '+format(q3)+' · Max '+format(max)+' · Mean '+format(mean)+' · You '+format(current)+' · Target '+format(goal)
  return <svg role="img" aria-label={title} width="150" height="42" viewBox="0 0 160 42">
    <title>{title}</title>
    <path stroke="currentColor" d={'M'+x(min)+' 20H'+x(max)+' M'+x(min)+' 15v10 M'+x(max)+' 15v10'}/>
    <rect x={x(q1)} width={Math.max(1,x(q3)-x(q1))} y="13" height="14" fill="var(--theme-raised,#304259)" stroke="currentColor"/>
    <path stroke="currentColor" d={'M'+x(median)+' 13v14'}/>
    <path d={'M'+x(goal)+' 12l-5 -8h10Z'} fill="var(--theme-accent,#ffcc72)"/>
    <circle cx={x(current)} cy="20" r="5" stroke="#14222b" fill="var(--theme-accent-cool,#73dec5)"/>
    <path d={'M'+x(mean)+' 29l5 5 -5 5 -5 -5Z'} fill="currentColor"/>
  </svg>
}
const number=(n:number)=>Math.round(n).toLocaleString()
type ReportPull=Pull&{abilities?:{gameID?:string|number;name:string}[]}
export function Evidence({pull,players,code,site,focus}:{pull:ReportPull;players:Member[];code:string;site:string;focus?:Member}){
  const [marks,mark]=useState<Record<string,string>>({})
  const roster=focus?[focus.id]:pull.fight.friendly_players
  const deaths=(pull.events.deaths as {data?:{targetID:number;killingAbilityGameID?:number}[]})?.data?.filter(e=>roster.includes(e.targetID))
  const table=pull.tables.damage_taken as {data?:{entries?:{id:number;abilities?:{name:string;total:number}[]}[]}}
  const totals=new Map<string,number>()
  for(const row of table?.data?.entries??[])if(roster.includes(row.id))for(const hit of row.abilities??[]){
    if(hit.name&&hit.total>0)totals.set(hit.name,(totals.get(hit.name)??0)+hit.total)
  }
  const hits=[...totals].sort((a,b)=>b[1]-a[1]).map(([ability,amount])=>{
    const likely=groundDamage(pull.fight.name,[{ability,amount,hits:1,playerId:'',player:'',school:''}]).length
    return {ability,amount,category:marks[ability]??(likely?'Potentially avoidable':'Unclassified')}
  })
  const link={site,code,fight:pull.fight.fight_id,source:focus?.id}
  const categories=['Potentially avoidable','Unavoidable','Unclassified']
  return <section className="goal-step"><h4>Survival &amp; incoming damage <LogLink {...link} tab="deaths"/></h4>
    <p>{deaths?.length===0?'No deaths recorded.':!deaths?'Death data unavailable.':'Killing blows · '+deaths.map(e=>{
      const spell=pull.abilities?.find(a=>Number(a.gameID)===e.killingAbilityGameID)
      return (players.find(p=>p.id===e.targetID)?.name??'Player #'+e.targetID)+' — '+(spell?.name??(e.killingAbilityGameID?'Spell #'+e.killingAbilityGameID:'Unknown'))
    }).join(' · ')}</p>
    {hits.length>0&&<details><summary>Review damage by ability · {hits.length}</summary>
      <p>Known ground effects are flagged for review. Classify other hits for this pull based on assignments. Totals cover named abilities only.</p>
      <p>{categories.map(c=>c+' '+number(hits.filter(h=>h.category===c).reduce((sum,h)=>sum+h.amount,0))).join(' · ')}</p>
      <div className="review-scroll"><table><thead><tr><th>Ability</th><th>Damage</th><th>Review</th></tr></thead>
      <tbody>{hits.map(h=><tr key={h.ability}><td>{h.ability}</td><td>{number(h.amount)}</td><td>
        <select aria-label={'Category for '+h.ability} value={h.category} onChange={e=>mark({...marks,[h.ability]:e.target.value})}>
        {categories.map(c=><option key={c}>{c}</option>)}</select></td></tr>)}</tbody></table></div>
      <LogLink {...link} tab="damage-taken"/></details>}
  </section>
}

export function Goal({seconds,dps,goal,mean,rotate}:{seconds:number|null;dps:number|null;goal:number|null;mean:number|null;rotate:()=>void}){
  const [manual,set]=useState('')
  const target=manual?Number(manual):goal
  const needed=requiredDps(dps,seconds,target)
  return <section className="goal-step">
    <div className="review-controls"><label>Boss goal (seconds) <input type="number" min="1" step="1" value={manual} placeholder={goal?String(Math.round(goal)):'Enter time'} onChange={e=>set(e.target.value)}/></label>
    {manual&&<button onClick={()=>set('')}>Use percentile</button>}</div>
    <p>Kill time · {seconds?seconds.toFixed(1)+'s':'—'} this pull · {mean?mean.toFixed(1)+'s':'—'} average · {target&&target>0?target.toFixed(1)+'s':'—'} goal</p>
    {needed!==null&&dps!==null?<><strong>{number(needed)} raid DPS needed · {needed>dps?number(needed-dps)+' additional DPS':'target met'}</strong>
      <p>Estimate assumes the same total damage. Adds, downtime and phase changes can change the requirement. Check deaths before changing rotations.</p></>:<p>Enter a positive time or use at least three matched kills.</p>}
    <button onClick={rotate}>Review casts &amp; gaps in Rotation Inspector</button>
  </section>
}
