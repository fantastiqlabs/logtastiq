import {FightMap} from './FightMap'
import { SupportReview } from './SupportReview'
import type { Playback } from './support'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Play, Pause, RotateCcw, Info } from 'lucide-react'
import { playerClass, type EventRow, type Review } from './coverage'
import { matchPeers, roleFor, type Profile, type Ranked } from './coaching'
import { stamp, type Attempt } from './progression'
import { foreverFight } from './forever-raids'
import { movement, practiceNotes, targetSwaps, windows } from './practice'
import './practice.css'

type Props={active:string|null;pulls?:Attempt[];local?:Review;id:number;code?:string;site?:string;updated?:number
  load?:(code:string)=>Promise<Attempt[]>; select:(id:number)=>void;encounter?:number;profiles?:Profile[]}
const url=(site:string,code:string,id:number)=>'https://'+site+'.warcraftlogs.com/reports/'+code+'#fight='+id
async function read<T>(path:string,signal:AbortSignal):Promise<T>{
  const res=await fetch('/api/reports/'+path,{signal})
  if(!res.ok) throw Error('Unavailable')
  return res.json()
}

export function Practice(props:Props) {
  const [cue,setCue]=useState({id:0,at:0})
  useEffect(()=>{if(cue.id!==props.id) setCue({id:props.id,at:0})},[props.id])
  const [expand,setExpand]=useState(false)
  const enabled=props.active?props.active==='practice':expand
  const attempts=useQuery({queryKey:['progression',props.code,props.updated],enabled:enabled&&!!props.code,
    queryFn:()=>props.load!(props.code!),retry:false,refetchOnWindowFocus:false,staleTime:Infinity})
  const pulls=props.pulls??attempts.data
  const pull=pulls?.find(p=>p.id===props.id)
  const replay=useQuery({queryKey:['replay',props.site,props.code,props.id,pull?.duration],enabled:enabled&&!!props.code&&!!pull,
    queryFn:({signal})=>read<Playback>(props.code+'/fights/'+props.id+'/class-review?replay=true&site='+props.site,signal),
    retry:false,staleTime:60000,refetchOnWindowFocus:false})
  const data=props.local??replay.data
  const content=enabled && (pull && pulls && data?<Player key={pull.id} {...{pull,pulls,data,props}} start={cue.id===pull.id?cue.at:0}
    switchPull={(id,at)=>{setCue({id,at});props.select(id)}}/>:
    attempts.isError||replay.isError||pulls&&!pull?<p>Replay unavailable for this pull. <button onClick={()=>attempts.isError?attempts.refetch():replay.refetch()}>Retry</button></p>:
    <p role="status">Loading events…</p>)
  return props.active?<section className="review practice">{content}</section>:
    <details className="review practice" onToggle={e=>setExpand(e.currentTarget.open)}><summary>Boss practice &amp; replay</summary>{content}</details>
}

function Guide({incomplete}:{incomplete:string[]}) {
  const [guideOpen,setGuideOpen]=useState(true)
  const [symbolsOpen,setSymbolsOpen]=useState(true)
  const [timeOriginOpen, setTimeOriginOpen]=useState(false)
  const [incompleteOpen, setIncompleteOpen]=useState(false)

  return <details className="practice-guide" open={guideOpen}>
    <summary className="guide-summary">
      <Info size={16} className="guide-icon"/>
      <span>Replay timeline symbols &amp; data guide</span>
    </summary>
    <div className="guide-content">
      <section className="guide-section">
        <details open={symbolsOpen} onToggle={e=>setSymbolsOpen(e.currentTarget.open)}>
          <summary className="guide-section-title">Replay timeline symbols</summary>
          <div className="guide-section-content">
            <p><strong>Phase</strong> — Phase marker from the fight log</p>
            <p><strong>Death</strong> — Player or boss death event with ability name</p>
            <p><strong>Swap</strong> — Target swap during a cast</p>
            <p><strong>Cast</strong> — Spell or ability cast</p>
            <p><strong>Potion</strong> — Potion usage</p>
            <p><strong>started</strong> — Encounter start</p>
            <p><strong>completed</strong> — Encounter completion</p>
            <p><strong>interrupt</strong> — Interrupted cast</p>
            <p><strong>dispel</strong> — Dispel event</p>
          </div>
        </details>
      </section>
      <section className="guide-section">
        <details open={timeOriginOpen} onToggle={e=>setTimeOriginOpen(e.currentTarget.open)}>
          <summary className="guide-section-title">Time origin indicator</summary>
          <div className="guide-section-content">
            <p>The timeline slider starts at <strong>0:00</strong> (time origin) and shows elapsed time in seconds. Click any event button to jump to that moment. The slider position indicates current playback time.</p>
          </div>
        </details>
      </section>
      <section className="guide-section">
        <details open={incompleteOpen} onToggle={e=>setIncompleteOpen(e.currentTarget.open)}>
          <summary className="guide-section-title">Incomplete evidence status</summary>
          <div className="guide-section-content">
            <p><strong>Missing coordinates</strong> — Player position data unavailable for movement analysis. Position samples cannot show a movement path.</p>
            <p><strong>No movement</strong> — Player did not move between casts at the compared timestamps. Position samples show unchanged location.</p>
            <p>When streams are incomplete, totals are lower bounds. Check the incomplete streams message above for details.</p>
          </div>
        </details>
      </section>
    </div>
  </details>
}

type Context={pull:Attempt;pulls:Attempt[];data:Playback;props:Props}
function Player({pull,pulls,data,props,start,switchPull}:Context & {start:number;switchPull:(id:number,at:number)=>void}) {
  const [id,setId]=useState(data.players[0]?.id??'')
  const [at,setAt]=useState(start)
  const [playing,setPlaying]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [enemy,setEnemy]=useState('')
  useEffect(()=>{
    if(!playing) return
    const timer=setInterval(()=>setAt(t=>Math.min(pull.duration,t+speed*200)),200)
    return ()=>clearInterval(timer)
  },[playing,speed,pull.duration])
  useEffect(()=>{if(at>=pull.duration) setPlaying(false)},[at,pull.duration])
  const seek=(t:number)=>{setPlaying(false);setAt(Math.max(0,Math.min(pull.duration,t)))}
  const player=data.players.find(p=>p.id===id)
  const {casts,targets,rows,incoming,output,samples,personal,heal,over}=useMemo(()=>{
    const casts=data.events.filter(e=>e[1]==='cast'&&e[2]===id)
    const swaps=new Set(targetSwaps(casts))
    const targets=new Map(data.events.filter(e=>e[1]==='output'&&e[2]===id).map(e=>[e[3],e[4]]))
    const rows=[
      ...pull.phases.map(p=>({t:p.at,label:'Phase',name:p.phase})),
      ...pull.events.filter(e=>e.kind==='death').map(e=>({t:e.at,label:'Death',name:(pull.roster.find(m=>m.id===e.id)?.name??'?')+' · '+e.ability})),
      ...data.events.filter(e=>['started','completed','interrupt','dispel'].includes(e[1])).map(e=>({t:e[0],label:e[1],name:e[5]+' · '+e[4]})),
      ...casts.map(e=>({t:e[0],label:/potion/i.test(e[5])?'Potion':swaps.has(e)?'Swap':'Cast',name:e[5]+' → '+e[4]}))
    ].sort((a,b)=>a.t-b.t)
    return {casts,targets,rows,incoming:windows(data.events,'damage','',pull.duration),output:windows(data.events,'output',id,pull.duration,enemy),
      samples:(data.samples??[]).filter(s=>s.id===id),personal:windows(data.events,'damage',id,pull.duration),
      heal:windows(data.events,'heal',id,pull.duration),over:windows(data.events,'overheal',id,pull.duration)}
  },[data,pull,id,enemy])
  const notes=useMemo(()=>practiceNotes(pulls,pull),[pulls,pull])
  const mana=samples.filter(s=>s.at<=at && s.mana!=null)
  const move=movement(samples,at)
  const bucket=Math.min(Math.floor(at/3000),incoming.length-1)
  const now=rows.findIndex(r=>r.t>at)
  const focus=(now===-1?rows.length:now)-1
  const tanks=pull.roster.filter(m=>m.role==='Tank')
  const spec=props.profiles?.find(p=>String(p.id)===id)?.specName??''
  const job=player?playerClass(player,data.events):'Unknown'
  if(!player) return <p>Roster unavailable.</p>
  return <>
    <div className="review-controls">
      <label>Replay player <select value={id} onChange={e=>{setId(e.target.value);setEnemy('')}}>
        {data.players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <strong>{spec} {job}</strong>
      {props.code && <a href={url(props.site!,props.code,pull.id)} target="_blank" rel="noreferrer">Source pull #{pull.id} ↗</a>}
    </div>
    {!!data.incomplete.length && <p role="status">Incomplete streams · {data.incomplete.join(', ')}. Totals are lower bounds.</p>}
    <Guide incomplete={data.incomplete}/>
    <div className="playback">
      <div className="transport">
        <button onClick={()=>{if(at>=pull.duration)setAt(0);setPlaying(!playing)}}>{playing?<Pause size={16}/>:<Play size={16}/>}{playing?'Pause':'Play'}</button>
        <button aria-label="Restart" onClick={()=>seek(0)}><RotateCcw size={16}/></button>
        <strong>{stamp(at)} / {stamp(pull.duration)}</strong>
        <select aria-label="Replay speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>
          {[.5,1,2,4,8].map(v=><option key={v} value={v}>{v}×</option>)}</select>
      </div>
      <input aria-label="Replay position" type="range" min={0} max={pull.duration} step="any" value={at} onChange={e=>seek(+e.target.value)} />
      {pull.phases.length?pull.phases.map((p,i)=><button key={i} onClick={()=>seek(p.at)}>Phase {p.phase} · {stamp(p.at)}</button>):<p>No phase markers recorded. Use elapsed time.</p>}
      <Track bins={incoming} label="Raid damage taken" {...{bucket,seek}}/>
      {targets.size>0 && <label>Damage target <select value={enemy} onChange={e=>setEnemy(e.target.value)}>
        <option value="">All targets</option>{[...targets].map(([k,v])=><option key={k} value={k}>{v} · #{k}</option>)}</select></label>}
      <Track bins={output} label="Player damage dealt" {...{bucket,seek}}/>
      <p>Three-second windows. Select a peak to review it. Targets include logged enemies. Add identity and pet attribution may be incomplete.</p>
    </div>
    <FightMap {...{data,pull,id,at,seek}}/>
    {data.support && props.code && <SupportReview {...{data,pull,pulls,seek}} code={props.code} site={props.site!}
      load={(id,signal)=>read<Playback>(props.code+"/fights/"+id+"/class-review?replay=true&site="+props.site,signal)}/>}
    <div className="practice-grid">
      <section><h4>Events near {stamp(at)}</h4>
        {rows.slice(Math.max(0,focus-3),focus+6).map((r,i)=><button className="practice-event" key={i}
          aria-current={r===rows[focus]?'time':undefined} onClick={()=>seek(r.t)}>
          <span>{stamp(r.t)}</span><b>{r.label}</b>{r.name}</button>)}
        {!rows.length&&<p>No usable events.</p>}
      </section>
      <section><h4>Survival · {stamp(bucket*3000)} window</h4>
        <p>Personal damage taken · {personal[bucket]||'—'}</p>
        <p>Healing done · {heal[bucket]||'—'} · Overhealing · {over[bucket]||'—'}</p>
        <p>Mana samples · {mana.length?mana[0].mana+'% → '+mana[mana.length-1].mana+'% at '+stamp(mana[mana.length-1].at):'Unavailable at this time'}</p>
        <p>{move?'Position '+(move.changed?'changed':'unchanged')+' between casts at '+stamp(move.start)+' and '+stamp(move.end)+'.':'No comparable position samples.'} Cast samples cannot show a movement path.</p>
        {tanks.length?tanks.map(t=><p key={t.id}>Tank · {t.name} · {windows(data.events,'damage',t.id,pull.duration)[bucket]||'—'} incoming</p>):<p>Tank roles unavailable.</p>}
        <p>— means no recorded value in this window.</p>
        <label>Jump to event <select value="" onChange={e=>seek(+e.target.value)}>
          <option value="" disabled>Deaths, phases, swaps &amp; mechanics</option>
          {rows.filter(r=>!['Cast','started'].includes(r.label)).map((r,i)=><option key={i} value={r.t}>{stamp(r.t)} · {r.label} · {r.name}</option>)}</select></label>
      </section>
    </div>
    <Compare key={id} {...{pull,pulls,props,casts,spec,job,at,seek}}/>
    <h4>Practice before the next pull</h4>
    {notes.length?notes.map(([name,hits])=><div className="practice-note" key={name}><label><input type="checkbox"/> Review {name} before the first recorded death to it · {hits.length} wipes</label>
      {hits.slice(0,3).map(h=><button key={h.pull} onClick={()=>h.pull===pull.id?seek(h.at-5000):switchPull(h.pull,Math.max(0,h.at-5000))}>#{h.pull} · {stamp(h.at)}</button>)}</div>):
      <p>No repeated killing ability across comparable wipes. Review the largest incoming damage window and agree on a defensive assignment.</p>}
    <p>Check positioning and wipe calls with the raid before changing assignments.</p>
  </>
}

function Track({bins,label,bucket,seek}:{bins:number[];label:string;bucket:number;seek:(t:number)=>void}) {
  const peak=Math.max(...bins)
  if(!peak) return <p>{label} · no recorded values</p>
  const t=bins.indexOf(peak)*3000
  return <div className="practice-track"><strong>{label} · {bins[bucket].toLocaleString()}</strong>
    <button onClick={()=>seek(t)}>Peak {peak.toLocaleString()} · {stamp(t)}</button>
    <div className="practice-bars" aria-hidden="true">{bins.map((v,i)=><i key={i} className={i===bucket?'current':''} style={{height:Math.max(3,100*v/peak)+'%'}}/>)}</div>
  </div>
}

type CompareProps=Omit<Context,'data'> & {casts:EventRow[];spec:string;job:string;at:number;seek:(at:number)=>void}
function Compare({pull,pulls,props,casts,spec,job,at,seek}:CompareProps) {
  const [mode,setMode]=useState('')
  const [code,setCode]=useState('')
  const [input,setInput]=useState('')
  const [chosen,setChosen]=useState('')
  const [index,setIndex]=useState(0)
  const site=props.site??'forever'
  const raid=foreverFight(pull.boss)
  const difficulty=props.local?3:pull.difficulty
  const role=roleFor(job,spec)
  const params=new URLSearchParams({site,boss:String(props.encounter??raid?.id),difficulty:String(difficulty),size:String(raid?.size),
    player_class:job,metric:role==='Healer'?'hps':'dps'})
  const ranked=useQuery({queryKey:['replay-ranked',params.toString()],enabled:mode==='ranked',retry:false,refetchOnWindowFocus:false,
    queryFn:({signal})=>read<Ranked[]>('comparisons/ranked/rotations?'+params,signal)})
  const report=useQuery({queryKey:['progression',code],enabled:!!code&&mode==='guild',retry:false,
    queryFn:()=>props.load!(code)})
  const kills=(code?report.data??[]:pulls).filter(p=>p.kill && p.boss===pull.boss &&
    p.difficulty===pull.difficulty && (p.id!==pull.id || (code && code!==props.code)))
  const ref=kills.find(p=>String(p.id)===chosen)??kills[0]
  const source=code||props.code
  const guild=useQuery({queryKey:['practice-guild',site,source,ref?.id],enabled:mode==='guild'&&!!ref&&!!source,
    queryFn:({signal})=>read<Review>(source+'/fights/'+ref.id+'/class-review?site='+site,signal),retry:false})
  const peers:Ranked[]=mode==='ranked'?matchPeers(ranked.data??[],pull.duration,spec,role,job).filter(p=>p.code!==props.code)
    :mode==='guild'&&guild.data&&ref&&!guild.data.incomplete.includes('casts')?guild.data.players.filter(p=>p.className===job)
      .map(p=>({spec:p.name,duration:ref.duration,code:source!,fight:ref.id,casts:guild.data!.events.filter(e=>e[1]==='cast'&&e[2]===p.id).map(e=>[e[0],e[5]] as [number,string])})).filter(p=>p.casts.length):[]
  const peer=peers[index]??peers[0]
  const line=(title:string,list:[number,string][])=>{
    const near=list.filter(c=>c[0]<=at)
    return <section><h4>{title}</h4><p>Opener · {list.slice(0,6).map(c=>c[1]).join(' → ')||'Unavailable'}</p>
      <p>Potions · {list.filter(c=>/potion/i.test(c[1])).map(c=>stamp(c[0])+' '+c[1]).join(', ')||'No named cast'}</p>
      <p>Latest cast at cursor · {near.length?stamp(near[near.length-1][0])+' '+near[near.length-1][1]:'—'}</p>
      <details><summary>Cast sequence</summary><div className="review-scroll">{list.map(([t,s],i)=><button key={i} disabled={t>pull.duration} onClick={()=>seek(t)}>{stamp(t)} · {s}</button>)}</div></details>
    </section>
  }
  return <>
    <h4>Compare openers &amp; cooldowns</h4>
    <div className="review-controls"><label>Reference <select value={mode} onChange={e=>{setMode(e.target.value);setIndex(0)}}>
      <option value="">My pull</option>
      {props.code&&<option value="guild">Choose a guild kill</option>}
      {site==='forever'&&raid&&job!=='Unknown'&&role!=='Tank'&&difficulty!=null&&<option value="ranked">Ranked kills</option>}
    </select></label>
    {mode==='guild'&&<>
      <form onSubmit={e=>{e.preventDefault();setCode(input.trim());setChosen('');setIndex(0)}}>
        <input aria-label="Guild report code" placeholder="Optional report code" pattern="[a-zA-Z0-9]*" maxLength={32} value={input} onChange={e=>setInput(e.target.value)}/>
        <button>Load kills</button>
      </form>
      {ref&&<select aria-label="Guild kill" value={ref.id} onChange={e=>{setChosen(e.target.value);setIndex(0)}}>
        {kills.map(p=><option key={p.id} value={p.id}>#{p.id} · {stamp(p.duration)}</option>)}</select>}
    </>}
    {peer&&<select aria-label="Reference player" value={peers.indexOf(peer)} onChange={e=>setIndex(+e.target.value)}>
      {peers.map((p,i)=><option key={i} value={i}>{p.spec} · {stamp(p.duration)} · #{i+1}</option>)}</select>}
    </div>
    {mode && <p>{mode==='guild'?'Same boss, difficulty and class. Confirm spec, role and assignments yourself.':
      'Up to three ranked reports before filtering by encounter, difficulty, class, inferred role, available spec and duration within 25%.'}
      {props.local?' Uploads assume standard Forever difficulty and cannot confirm spec.':''}
      {' '}{peers.length} available. {peer?<a href={url(site,peer.code,peer.fight)} target="_blank" rel="noreferrer">Reference fight ↗</a>:
        ranked.isFetching||guild.isFetching||report.isFetching?'Loading…':'No comparable complete casts available.'}</p>}
    <div className="practice-grid">{line('Selected player',casts.map(e=>[e[0],e[5]]))}
      {peer&&line('Reference · '+peer.spec,peer.casts)}</div>
  </>
}
