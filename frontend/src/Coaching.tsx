import {stamp} from './progression'
import {ReportCard,type History} from './ReportCard'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBasket, Target } from 'lucide-react'
import { playerClass, signatures, time, unique, type Review, type Player } from './coverage'
import { exposure, loadout, roles, type Role } from './preparation'
import { foreverFight } from './forever-raids'
import { consumable, gearReview, hints, matchPeers, roleFor, shopping, type Profile, type Ranked } from './coaching'
import type { Incoming } from './mechanics'
import './coaching.css'

type Props = { onHomework?:()=>void; active?:boolean; history?:History; boss:string; duration:number; fight:number; site?:string; difficulty?:number|null; encounter?:number
  review:Review|string; incoming:Incoming[]|string; profiles?:Profile[] }

async function read<T>(url:string,signal:AbortSignal):Promise<T> {
  const res=await fetch(url,{signal})
  if (!res.ok) throw Error('Evidence unavailable')
  return res.json()
}
export function Coaching(props:Props) {
  const [open,setOpen]=useState(!!props.active)
  const [id,setId]=useState('')
  const url=typeof props.review==='string'?props.review:''
  const query=useQuery({queryKey:['class-review',[url]],enabled:(open || !!props.active) && !!url,retry:false,
    queryFn:async({signal})=>[await read<Review>(url,signal)],staleTime:60000,refetchOnWindowFocus:false})
  const data=typeof props.review==='string'?query.data?.[0]:props.review
  const player=data?.players.find(p=>p.id===id) ?? data?.players[0]
  return <details open={open || props.active} className="review coaching" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>My Performance · Pull review and preparation</summary>
    {open && !data && (query.isError?<p>Player history unavailable. <button onClick={()=>query.refetch()}>Retry</button></p>:<p>Reading pull…</p>)}
    {data && !player && <p>No roster recorded.</p>}
    {data && player && <>
      <div className="review-controls"><label>Player <select aria-label="Player" value={player.id} onChange={e=>setId(e.target.value)}>
        {data.players.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
        <strong>{props.boss} · #{props.fight} · {stamp(props.duration)}</strong></div>
      {data.incomplete.length>0 && <p>Partial history · {data.incomplete.join(', ')}. Counts are lower bounds.</p>}
      <Personal key={player.id} {...{props,data,player}} />
    </>}
  </details>
}

function Personal({props,data,player}:{props:Props;data:Review;player:Player}) {
  const profile=props.profiles?.find(p=>String(p.id)===player.id)
  const inferred=playerClass(player,data.events)
  const [job,setJob]=useState(inferred)
  const casts=data.events.filter(e=>e[2]===player.id && e[1]==='cast')
  const options=signatures[job]??{}
  const guesses=Object.keys(options).filter(k=>casts.some(e=>e[5]===options[k]))
  const suggested=job===inferred && profile?.specName || (guesses.length===1?guesses[0]:'')
  const [choice,setChoice]=useState<string|null>(null)
  const build=choice??suggested
  const [override,setRole]=useState<Role|null>(null)
  const role=override??(choice===null&&job===inferred?profile?.recordedRole:undefined)??roleFor(job,build)
  const signature=casts.find(e=>e[5]===options[build])
  const incoming=typeof props.incoming==='string'?props.incoming:''
  const damage=useQuery({queryKey:['incoming',incoming],enabled:!!incoming,retry:false,refetchOnWindowFocus:false,
    queryFn:({signal})=>read<Incoming[]>(incoming,signal),staleTime:60000})
  const rows=typeof props.incoming==='string'?damage.data:props.incoming
  const {total,candidates}=exposure((rows??[]).filter(r=>String(r.playerId)===player.id))
  const gear=gearReview(profile?.gear??[])
  const era=props.site==='fresh'?'TBC':'Forever'
  const [potion,elixir,timing]=loadout(era,role,job==='Warrior'?'Warrior':role==='Ranged'&&job!=='Hunter'?'Spell':'Physical')
  const buffs=unique(data.events.filter(e=>e[3]===player.id && e[0]===0 && e[1]==='gain').map(e=>e[5]))
  const potions=casts.filter(e=>/potion/i.test(e[5]))
  const resetOrCharge=casts.some(e=>/^(Readiness|Cold Snap|Preparation)$/.test(e[5]))
  const notes=hints(data.events,player.id,job,build)
  const uptimes=profile?.uptimes.filter(u=>consumable.test(u.name)&&u.percent!=null)??[]
  const alternatives=candidates.map(c=>(era==='TBC'?'Major':'Greater')+' '+c.school+' Protection Potion')
  const flask=buffs.find(b=>/flask|supreme power|distilled wisdom/i.test(b))
  return <>
    <ReportCard player={player} profiles={props.profiles??[]} data={data} duration={props.duration} fight={props.fight} history={props.history} buffs={uptimes}
      preparation={props.history && props.site==='forever' ? {code:props.history.code,boss:props.boss,encounter:props.encounter,
        job,role,gear:gear.checks,onOpen:props.onHomework}:undefined}/>
    <h4>Review and prepare</h4>
    <p>Check your class, build and role. Suggestions use these settings and may differ from your assignment.</p>
    <div className="review-controls">
      <label>Player class <select value={job} onChange={e=>{setJob(e.target.value);setChoice(null);setRole(null)}}>
        {unique(['Unknown',...Object.keys(signatures),inferred]).map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Build <select aria-label="Build" value={build} onChange={e=>{setChoice(e.target.value);setRole(null)}}>
        <option value="">Unspecified</option>{unique([...Object.keys(options),suggested].filter(Boolean)).map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Coaching role <select value={role} onChange={e=>setRole(e.target.value as Role)}>
        {roles.map(r=><option key={r}>{r}</option>)}</select></label>
    </div>
    {job==='Unknown'?<p>Select your class to get a loadout.</p>:<>
      <div className="coach-grid">
        <section><h4><Target size={17}/> Options for next pull · {era}</h4>
          <strong>{potion}</strong><p>{timing}</p>
          <p>{flask?'Pull buff '+flask+' · compare with '+elixir+' before replacing your current buffs.':elixir+' · check existing long buffs before replacing them.'}</p>
          {candidates.map((c,i)=><p key={c.school}><strong>{alternatives[i]}</strong> · {Math.round(c.share*100)}% of recorded damage ({c.amount.toLocaleString()}). If this damage repeats, reserve your potion cooldown for it instead.</p>)}
          {!total?<p>{damage.isFetching?'Checking incoming damage…':'No personal damage breakdown available.'}</p>:!candidates.length&&<p>Protection potions are suggested from 2,000 damage and 25% of incoming damage in one eligible school. None met both thresholds.</p>}
          <h4>What the log shows</h4>
          <p>Potions · {profile?.potionUses!=null&&<>Reported uses {profile.potionUses} · </>}{potions.map(e=>time(e[0])+' '+e[5]).join(' · ')||'No named potion cast recorded'}</p>
          <p>Pull buffs · {buffs.filter(b=>consumable.test(b)).join(', ')||'No recognized consumable snapshot'}</p>

          <p>{gear.weapon.join(', ')||'Temporary weapon enchant unknown'}</p>
        </section>
        <section><h4>Timing review · {build||job}</h4>
          {signature && <p>{time(signature[0])} · {signature[5]} first cast. Compare this opener with the next target or burst window.</p>}
          {notes.slice(0,5).map((n,i)=><p key={i}>{time(n.at)} · {n.text}</p>)}
          {!signature&&!notes.length&&<p>No matching timing signals. Review the recorded opener in Rotation Inspector.</p>}
          <p>{resetOrCharge?'Reset seen. Review each cooldown window separately. ':' '}Charges and remaining cooldowns are unknown, so no missed casts are inferred.</p>
          <h4>Equipment checks</h4>
          {gear.checks.map((s,i)=><p key={i}>{s}</p>)}
          <p>{profile?.gear.length?(gear.checks.length?'Check these slots against your build.':'No explicitly empty fields flagged.')+' Missing enchant and gem data cannot confirm readiness.':'No gear snapshot available.'}</p>
        </section>
      </div>
      {era==='Forever'&&role!=='Tank'&&<details className="coach-extra"><summary>Compare consumables with ranked players</summary>
      <Comparison key={[job,role,build].join(':')} {...{props,data,job,build,role}}/>
      </details>}
      <details className="coach-extra"><summary>Plan a shopping list</summary>
      <Basket key={[job,role,build,...alternatives].join(':')} potions={[potion,...alternatives]} elixir={elixir} flask={flask} role={role}/>
      </details>
    </>}
  </>
}

function Comparison({props,data,job,build,role}:{props:Props;data:Review;job:string;build:string;role:Role}) {
  const [requested,setRequested]=useState(false)
  const raid=foreverFight(props.boss)
  const boss=props.encounter??raid?.id
  const size=raid?.size??data.size
  const difficulty=typeof props.review==='string'?props.difficulty:3
  const params=new URLSearchParams({site:'forever',boss:String(boss),difficulty:String(difficulty),size:String(size),
    player_class:job,metric:role==='Healer'?'hps':'dps'}).toString()
  const query=useQuery({queryKey:['coach-peers',params],enabled:requested,retry:false,refetchOnWindowFocus:false,
    queryFn:({signal})=>read<Ranked[]>('/api/reports/comparisons/ranked/rotations?'+params,signal),staleTime:300000})
  if (props.site==='fresh'|| !raid || !boss || !size || difficulty==null || role==='Tank')
    return <p>Ranked coaching requires a recognized Forever encounter and a damage or healing role. Tank rankings are unavailable.</p>
  const peers=matchPeers(query.data??[],props.duration,build,role,job)
    .filter(p=>typeof props.review!=='string'||!props.review.includes('/reports/'+p.code+'/'))
  const snapshots=peers.filter(p=>p.buffs)
  const weapons=peers.filter(p=>p.weaponBuff!=null)
  return <section><h4>Ranked Forever preparation</h4>
    <p>Same encounter, class and role, within 25% of your duration{build?' · '+build:''}. Up to three independent ranked kills. Uploads assume standard Forever difficulty.</p>
    {!requested?<button onClick={()=>setRequested(true)}>Compare ranked consumables</button>
      :query.isFetching?'Loading comparisons…':query.isError?'Rankings unavailable.':!peers.length?'No comparable ranked kills in this sample.':
      <><p>{peers.filter(p=>p.casts.some(c=>/potion/i.test(c[1]))).length}/{peers.length} with named potion casts.
        {snapshots.length>0 && <> Food buff {snapshots.filter(p=>p.buffs!.some(b=>/^Well Fed$/i.test(b))).length}/{snapshots.length}.
          Elixir buff {snapshots.filter(p=>p.buffs!.some(b=>/elixir/i.test(b))).length}/{snapshots.length}.</>}
        {weapons.length>0 && <> Temporary weapon enchant {weapons.filter(p=>p.weaponBuff).length}/{weapons.length}.</>}
        {' '}Only available snapshots count. Usage alone cannot establish a performance gain.</p>
      {peers.map(p=><p key={p.code}><a href={'https://forever.warcraftlogs.com/reports/'+p.code+'#fight='+p.fight} target="_blank" rel="noreferrer">{p.spec} · {time(p.duration)} ↗</a>
        {' · '}{p.casts.filter(c=>/potion/i.test(c[1])).map(c=>time(c[0])+' '+c[1]).join(', ')||'No named potion cast'}
        {' · '}{p.buffs?.filter(b=>consumable.test(b)).join(', ')||'No recognized pull buffs'}
        {' · '}{p.weaponBuff?'Temporary weapon enchant recorded':'Weapon buff unconfirmed'}</p>)}</>}
  </section>
}

function Basket({potions,elixir,flask,role}:{potions:string[];elixir:string;flask?:string;role:Role}) {
  const [potion,setPotion]=useState(potions[0])
  const [longBuff,setLongBuff]=useState(elixir)
  const [food,setFood]=useState(role==='Healer'?'Healing or mana food':role==='Tank'?'Survival food':role==='Melee'?'Physical damage food':'Ranged damage food')
  const [weapon,setWeapon]=useState('Compatible weapon buff')
  const [attempts,setAttempts]=useState(5)
  const [edits,setEdits]=useState<Record<string,number>>({})
  const [copied,setCopied]=useState('')
  const list=shopping([potion,longBuff,food.trim(),weapon.trim()],attempts)
  const text=list.map(r=>[edits[r.item]??r.quantity,r.item] as const).filter(([n])=>n>0).map(([n,item])=>n+' × '+item).join('\n')
  return <section><h4><ShoppingBasket size={17}/> Next raid shopping list</h4>
    <p>Budget one per pull. Reduce quantities for buffs that persist, set zero to omit, and skip weapon buffs that conflict with class or party effects.</p>
    <div className="review-controls">
      <label>Planned pulls <input type="number" min="1" max="100" value={attempts} onChange={e=>{setAttempts(Math.max(1,Math.min(100,Math.floor(+e.target.value))));setEdits({});setCopied('')}}/></label>
      <label>Potion choice <select value={potion} onChange={e=>{setPotion(e.target.value);setCopied('')}}>{potions.map(p=><option key={p}>{p}</option>)}</select></label>
      {flask && <label>Long buff <select value={longBuff} onChange={e=>{setLongBuff(e.target.value);setCopied('')}}>
        <option>{elixir}</option><option>{flask}</option></select></label>}
      <label>Food <input type="text" maxLength={80} value={food} onChange={e=>{setFood(e.target.value);setCopied('')}}/></label>
      <label>Weapon buff <input type="text" maxLength={80} value={weapon} onChange={e=>{setWeapon(e.target.value);setCopied('')}}/></label>
    </div>
    <div className="coach-items">{list.map(r=><label key={r.item}><input type="number" min="0" value={edits[r.item]??r.quantity}
      onChange={e=>{setEdits({...edits,[r.item]:Math.max(0,Math.floor(+e.target.value))});setCopied('')}}/> {r.item}</label>)}</div>
    <button disabled={!text} onClick={async()=>{try{await navigator.clipboard.writeText(text);setCopied('Copied')}catch{setCopied(text)}}}>Copy shopping list</button>
    <p role="status">{copied}</p>
  </section>
}
