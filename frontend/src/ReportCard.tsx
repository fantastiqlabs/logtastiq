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
type Props={player:Player;profiles:Profile[];data:Review;duration:number;fight:number;history?:History;buffs:Profile['uptimes']}
const percent=(r:number|null)=>r===null?'—':r+'%'
const label=(n:number,d:number)=>n+' / '+d

export function ReportCard({player,profiles,data,duration,fight,history,buffs}:Props) {
  const id=player.id
  const [advanced,setAdvanced]=useState(false)
  const [ability,setAbility]=useState('')
  const [cooldown,setCooldown]=useState('')
  const [seconds,setSeconds]=useState('')
  const [expected,setExpected]=useState('')
  const [utility,setUtility]=useState('interrupt')
  const [buff,setBuff]=useState('')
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
  const chosen=choices.find(b=>b.name===buff)??choices[0]
  const replay=evidence.data
  const hits=replay?.evidence?.hits??[]
  const avoided=avoidance(hits,ability,id)
  const actions=replay?.events.filter(e=>e[1]===utility&&e[2]===id)??[]
  const target=Number(expected)
  const assigned=!!replay && !replay.incomplete.includes(utility+'s') && Number.isInteger(target)&&target>0
  const rows=[
    {title:'Survival',score:rate(trend.clean,trend.rows.length),detail:trend.rows.length?label(trend.clean,trend.rows.length)+' death-free pulls':'No matching pulls',
      tip:'Review the first killing blow on a failed attempt.'},
    {title:'Rotation',score:complete?rate(rotation.active,rotation.total):null,detail:complete?label(rotation.active,rotation.total)+' active windows':'Cast history unavailable',
      tip:'Check idle windows against movement, deaths and channelled spells.'},
    {title:'Consumables',score:chosen?Math.round(chosen.percent!):null,detail:chosen?chosen.name+' uptime':'No measured buff uptime',
      tip:'Check whether your chosen buff expired before the pull ended.'},
    {title:'Mechanics',score:replay&&!replay.incomplete.includes('hits')&&ability?rate(avoided.clean,avoided.total):null,detail:ability?label(avoided.clean,avoided.total)+' windows avoided':'Choose an avoidable ability',
      tip:'Review the selected mechanic at your hit timestamps.'},
    {title:'Cooldowns',score:complete&&cd?rate(cd.uses,cd.possible):null,detail:complete&&cd?label(cd.uses,cd.possible)+' uses · '+cooldown:'Confirm a spell and cooldown',
      tip:'Check whether another use would fit your planned burst window.'},
    {title:'Utility',score:assigned?rate(actions.length,target):null,detail:assigned?label(actions.length,target)+' assigned '+utility+'s':'Enter your assignment',
      tip:'Compare recorded actions with the assignment and available targets.'}
  ]
  const row=rows.find(r=>r.title===selected)!
  const available=rows.filter(r=>r.score!==null)
  const priorities=available.filter(r=>r.score!<100).sort((a,b)=>a.score!-b.score!).slice(0,3)
  const strengths=available.filter(r=>r.score===100)
  const choose=(name:string)=>{setSelected(name);if(name==='Utility'||name==='Mechanics')setAdvanced(true)}
  return <section className="report-card">
    <h4>Player report card · {player.name}</h4>
    <p>Survival covers this boss and difficulty across the report. Other measures use pull #{fight}. Select a tile to see the evidence or set your own target. A dash means no score.</p>
    <div className="card-scores">{rows.map(r=><button key={r.title} aria-pressed={selected===r.title} onClick={()=>choose(r.title)}>
      <span>{r.title}</span><strong>{percent(r.score)}</strong><small>{r.detail}</small></button>)}</div>
    <div className="card-evidence">
      <h4>{row.title} · {row.detail}</h4>
      {history&&<LogLink site={history.site} code={history.code} fight={fight} source={id}
        tab={selected==='Survival'?'deaths':selected==='Mechanics'?'damage-taken':selected==='Utility'?(utility==='interrupt'?'interrupts':'dispels'):selected==='Consumables'?'buffs':'casts'}/>}
      {selected==='Survival'&&<>
        {pulls.isError?<button onClick={()=>pulls.refetch()}>Retry history</button>:!history?<p>Report history requires a Warcraft Logs report.</p>:pulls.isLoading?<p>Reading pulls…</p>:<>
          <p>Best death-free streak this report · {trend.best} pulls. Latest streak · {trend.streak}. Select a pull to open Replay.</p>
          <div className="card-streak">{trend.rows.map(r=><button key={r.id} onClick={()=>history.replay(r.id)}>#{r.id} · {r.death?stamp(r.death.at)+' '+r.death.ability:'Survived'}</button>)}</div>
        </>}
      </>}
      {selected==='Rotation'&&<>
        <p>Five-second windows with any recorded non-auto cast, including support spells. Movement, channels and deaths can lower activity. This measures cadence only.</p>
        {complete&&<p>Empty windows · {rotation.empty.slice(0,12).map(b=>stamp(b.at)).join(' · ')||'None'}{rotation.empty.length>12?' …':''}</p>}
        <p>Same pull, class and recorded role within five average item levels.</p>
        {complete&&peers.length?peers.map(m=>{
          const a=activity(data.events,m.id,duration)
          return <p key={m.id}>{m.name} · {m.job} · {m.role} · ilvl {profiles.find(p=>String(p.id)===m.id)?.averageItemLevel?.toFixed(1)} · {a.active?percent(rate(a.active,a.total)):'No cast samples'}</p>
        }):<p>No verified comparison available.</p>}
      </>}
      {selected==='Consumables'&&<>{chosen?<label>Tracked buff <select value={chosen.name} onChange={e=>setBuff(e.target.value)}>
        {choices.map((b,i)=><option key={i}>{b.name}</option>)}</select></label>:<p>No recognized consumable has a measured uptime.</p>}
        <p>Reported buff uptime as a percentage of pull duration. Defaults to the longest measured buff. A planned short effect can have low uptime.</p></>}
      {selected==='Cooldowns'&&<>
        <div className="review-controls"><label>Spell <select value={cooldown} onChange={e=>{setCooldown(e.target.value);setSeconds('')}}>
          <option value="">Choose a cast</option>{spells.map(s=><option key={s}>{s}</option>)}</select></label>
          <label>Cooldown in seconds <input type="number" min="1" value={seconds} onChange={e=>setSeconds(e.target.value)}/></label></div>
        <p>Uses · {times.map(stamp).join(' · ')||'—'}. Counts theoretical uses from the first cast to pull end. Use only for single-charge spells. Resets or conflicting intervals suppress scoring.</p>
      </>}
      {(selected==='Mechanics'||selected==='Utility')&&(!history?<p>Requires a Warcraft Logs report.</p>:evidence.isError?<button onClick={()=>evidence.refetch()}>Retry events</button>:!replay?<p>Reading events…</p>:<>
        {!!replay.incomplete.length&&<p>Incomplete event streams · {replay.incomplete.join(', ')}</p>}
        {selected==='Mechanics'?<>
          <label>Avoidable ability <select value={ability} onChange={e=>setAbility(e.target.value)}>
            <option value="">Choose from raid hits</option>{[...new Set(hits.map(h=>h[2]))].sort().map(n=><option key={n}>{n}</option>)}</select></label>
          <p>Three-second windows where this ability damaged any raid member and did not hit you. Includes time dead or out of range. Only select mechanics relevant to your assignment.</p>
          {ability&&<p>Hit windows · {avoided.taken.map(s=>stamp(s*1000)).join(' · ')||'None'}</p>}
        </>:<>
          <div className="review-controls"><label>Assignment <select value={utility} onChange={e=>{setUtility(e.target.value);setExpected('')}}>
            <option value="interrupt">Interrupts</option><option value="dispel">Dispels</option></select></label>
            <label>Expected uses <input type="number" min="1" step="1" value={expected} onChange={e=>setExpected(e.target.value)}/></label></div>
          <p>Recorded successes against your target, capped at 100%. Check that the assigned events occurred.</p>
          <p>{actions.map(e=>stamp(e[0])+' '+e[5]).join(' · ')||'No matching actions recorded.'}</p>
        </>}
      </>)}
      {history&&selected!=='Survival'&&<button onClick={()=>history.replay(fight)}>Open pull #{fight} in Replay</button>}
    </div>
    <div className="card-notes"><div><h4>Review next</h4>
      {priorities.length?priorities.map(r=><button key={r.title} onClick={()=>choose(r.title)}>{r.title} · {r.tip}</button>):<p>No measured gaps. Set a goal for more guidance.</p>}</div>
      <div><h4>Targets met</h4>{strengths.length?strengths.map(r=><button key={r.title} onClick={()=>choose(r.title)}>{r.title} · {r.detail}</button>):<p>No confirmed full scores yet.</p>}</div>
    </div>
  </section>
}
