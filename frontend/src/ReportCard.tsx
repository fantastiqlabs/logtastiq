import {BossHomework,type Preparation} from './BossHomework'
import {LogLink} from './LogLink'
import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import type {Player,Review} from './coverage'
import type {Profile} from './coaching'
import {stamp,type Attempt} from './progression'
import type {Evidence} from './investigation'
import {activity,avoidance,cooldownScore,rate,similarPlayers,survivalTrend} from './card'
import './card.css'

export type History={code:string;updated:number;site:string;load:(code:string)=>Promise<Attempt[]>;replay:(id:number)=>void}
type Props={preparation?:Preparation;player:Player;profiles:Profile[];data:Review;duration:number;fight:number;history?:History;buffs:Profile['uptimes']}
const percent=(r:number|null)=>r===null?'—':r+'%'
const label=(n:number,d:number)=>n+' / '+d

export function ReportCard({preparation,player,profiles,data,duration,fight,history,buffs}:Props) {
  const id=player.id
  const [advanced,setAdvanced]=useState(false)
  const [ability,setAbility]=useState('')
  const [cooldown,setCooldown]=useState('')
  const [seconds,setSeconds]=useState('')
  const [expected,setExpected]=useState('')
  const [utility,setUtility]=useState('interrupt')

  const [selected,setSelected]=useState('Survival')
  const pulls=useQuery({queryKey:['progression',history?.code,history?.updated],enabled:!!history,retry:false,
    queryFn:()=>history!.load(history!.code),staleTime:60000,refetchOnWindowFocus:false})
  const evidence=useQuery({queryKey:['replay',history?.site,history?.code,fight,duration],enabled:advanced&&!!history,retry:false,
    queryFn:async({signal}):Promise<Evidence>=>{
      const res=await fetch('/api/reports/'+history!.code+'/fights/'+fight+'/class-review?replay=true&site='+history!.site,{signal})
      if(!res.ok)throw Error('Unavailable')
      return res.json()
    },staleTime:60000,refetchOnWindowFocus:false})
  const attempts=pulls.data??[]
  const trend=survivalTrend(attempts,fight,id)
  const peers=similarPlayers(attempts.find(p=>p.id===fight),player,profiles)
  const rotation=activity(data.events,id,duration)
  const casts=data.events.filter(e=>e[1]==='cast'&&e[2]===id)
  const spells=[...new Set(casts.map(e=>e[5]))].sort()
  const times=casts.filter(e=>e[5]===cooldown).map(e=>e[0])
  const reset=casts.some(e=>/^(Readiness|Cold Snap|Preparation)$/.test(e[5]))
  const cd=cooldownScore(times,duration,Number(seconds),reset)
  const complete=!data.incomplete.includes('casts') && casts.length>0
  const choices=buffs.filter(b=>b.percent!=null && b.percent>=0 && b.percent<=100).sort((a,b)=>b.percent!-a.percent!)
  const current=trend.rows.find(r=>r.id===fight)
  const replay=evidence.data
  const hits=replay?.evidence?.hits??[]
  const avoided=avoidance(hits,ability,id)
  const actions=replay?.events.filter(e=>e[1]===utility&&e[2]===id)??[]
  const target=Number(expected)
  const assigned=!!replay && !replay.incomplete.includes(utility+'s') && Number.isInteger(target)&&target>0
  const observed=[
    {title:'Survival',value:percent(rate(trend.clean,trend.rows.length)),detail:trend.rows.length?label(trend.clean,trend.rows.length)+' death-free pulls on this boss':pulls.isLoading?'Loading boss history…':'No matching history'},
    {title:'Cast activity',value:complete&&rotation.total?percent(rate(rotation.active,rotation.total)):'—',detail:complete&&rotation.total?label(rotation.active,rotation.total)+' full 5s windows with a cast':'Not enough complete cast data'},
    {title:'Buff uptime',value:choices.length?String(choices.length):'—',detail:choices.length?'Consumable buffs with measured uptime':'No measured consumable buffs'}
  ]
  const checks=[
    {title:'Mechanics',value:replay&&!replay.incomplete.includes('hits')&&ability&&avoided.total?label(avoided.taken.length,avoided.total):'',detail:ability?'Windows hit / raid hit windows · '+ability:'Check hits from one ability'},
    {title:'Cooldowns',value:complete&&cd?label(cd.uses,cd.possible):'',detail:complete&&cd?'Uses / theoretical uses · '+cooldown:'Check a spell against its cooldown'},
    {title:'Utility',value:assigned?label(actions.length,target):'',detail:assigned?'Recorded '+utility+'s / target':'Check interrupts or dispels'}
  ]
  const row=[...observed,...checks].find(r=>r.title===selected)!
  const choose=(name:string)=>{setSelected(name);if(name==='Utility'||name==='Mechanics')setAdvanced(true)}
  return <>
    {preparation && <BossHomework {...preparation} fight={fight} id={id} attempts={attempts} rotation={rotation} incomplete={data.incomplete}/>}
    <section className="report-card">
    <h4>{player.name} · Pull #{fight}</h4>
    {current&&<p className="pull-outcome">{current.death?'First death at '+stamp(current.death.at)+' · '+current.death.ability:'No deaths recorded on this pull.'}
      {history&&<button onClick={()=>history.replay(fight)}>Open replay</button>}</p>}
    <div className="card-scores">{observed.map(r=><button key={r.title} aria-pressed={selected===r.title} onClick={()=>choose(r.title)}>
      <span>{r.title}</span><strong>{r.value}</strong><small>{r.detail}</small></button>)}</div>
    <div className="card-checks"><span>Optional checks</span>{checks.map(r=><button key={r.title} aria-pressed={selected===r.title} onClick={()=>choose(r.title)}>
      {r.title} {r.value}</button>)}</div>
    <div className="card-evidence">
      <h4>{row.title} · {row.detail}</h4>
      {history&&<LogLink site={history.site} code={history.code} fight={fight} source={id}
        tab={selected==='Survival'?'deaths':selected==='Mechanics'?'damage-taken':selected==='Utility'?(utility==='interrupt'?'interrupts':'dispels'):selected==='Buff uptime'?'buffs':'casts'}/>}
      {selected==='Survival'&&<>
        {pulls.isError?<button onClick={()=>pulls.refetch()}>Retry history</button>:!history?<p>Report history requires a Warcraft Logs report.</p>:pulls.isLoading?<p>Reading pulls…</p>:<>
          <p>Same boss and difficulty across this report. Best death-free streak · {trend.best}. Current streak · {trend.streak}. Select a pull to replay it.</p>
          <div className="card-streak">{trend.rows.map(r=><button key={r.id} onClick={()=>history.replay(r.id)}>#{r.id} · {r.death?stamp(r.death.at)+' '+r.death.ability:'Survived'}</button>)}</div>
        </>}
      </>}
      {selected==='Cast activity'&&<>
        <p>Each full five seconds counts once if you cast a spell, including support spells. Auto attacks and the final partial window are excluded. Movement, channels and deaths can explain gaps. This does not grade your rotation.</p>
        {complete&&rotation.total>0&&<p>Empty windows · {rotation.empty.slice(0,12).map(b=>stamp(b.at)).join(' · ')||'None'}{rotation.empty.length>12?' …':''}</p>}
        <p>Same pull, class and recorded role within five average item levels.</p>
        {complete&&peers.length?peers.map(m=>{
          const a=activity(data.events,m.id,duration)
          return <p key={m.id}>{m.name} · {m.job} · {m.role} · ilvl {profiles.find(p=>String(p.id)===m.id)?.averageItemLevel?.toFixed(1)} · {a.active?percent(rate(a.active,a.total)):'No cast samples'}</p>
        }):<p>No verified comparison available.</p>}
      </>}
      {selected==='Buff uptime'&&<>
        {choices.map((b,i)=><div className="buff-line" key={i}><span>{b.name}</span><progress max={100} value={b.percent!} aria-label={b.name}/><b>{Number(b.percent!.toFixed(1))}%</b></div>)}
        <p>Share of this pull with each recorded buff. Short effects can be intentional. Missing uptime does not prove a buff was absent.</p></>}
      {selected==='Cooldowns'&&<>
        <div className="review-controls"><label>Spell <select value={cooldown} onChange={e=>{setCooldown(e.target.value);setSeconds('')}}>
          <option value="">Choose a cast</option>{spells.map(s=><option key={s}>{s}</option>)}</select></label>
          <label>Cooldown in seconds <input type="number" min="1" value={seconds} onChange={e=>setSeconds(e.target.value)}/></label></div>
        <p>Uses · {times.map(stamp).join(' · ')||'—'}. Counts theoretical uses from the first cast to pull end. Use only for single-charge spells. Resets or conflicting intervals hide the estimate.</p>
      </>}
      {(selected==='Mechanics'||selected==='Utility')&&(!history?<p>Requires a Warcraft Logs report.</p>:evidence.isError?<button onClick={()=>evidence.refetch()}>Retry events</button>:!replay?<p>Reading events…</p>:<>
        {!!replay.incomplete.length&&<p>Incomplete event streams · {replay.incomplete.join(', ')}</p>}
        {selected==='Mechanics'?<>
          <label>Damage ability <select value={ability} onChange={e=>setAbility(e.target.value)}>
            <option value="">Choose from raid hits</option>{[...new Set(hits.map(h=>h[2]))].sort().map(n=><option key={n}>{n}</option>)}</select></label>
          <p>Counts three-second windows when you took this damage out of all windows when anyone took it. Time dead or out of range is included. Check your assignment before deciding if a hit was avoidable.</p>
          {ability&&<p>Hit windows · {avoided.taken.map(s=>stamp(s*1000)).join(' · ')||'None'}</p>}
        </>:<>
          <div className="review-controls"><label>Assignment <select value={utility} onChange={e=>{setUtility(e.target.value);setExpected('')}}>
            <option value="interrupt">Interrupts</option><option value="dispel">Dispels</option></select></label>
            <label>Expected uses <input type="number" min="1" step="1" value={expected} onChange={e=>setExpected(e.target.value)}/></label></div>
          <p>Counts all recorded events, including multiple effects removed by one cast. Check targets and timing against your assignment.</p>
          <p>{actions.map(e=>stamp(e[0])+' '+e[5]).join(' · ')||'No matching actions recorded.'}</p>
        </>}
      </>)}
      {history&&!current&&selected!=='Survival'&&<button onClick={()=>history.replay(fight)}>Open pull #{fight} in Replay</button>}
    </div>
    </section>
  </>
}
