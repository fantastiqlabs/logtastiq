import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import type {Review} from './coverage'
import type {Incoming} from './mechanics'
import {exposure} from './preparation'
import {gearReview,consumable,type Profile} from './coaching'
import {auditBuffs,supplies} from './readiness'
import {LogLink} from './LogLink'
import {stamp} from './progression'

type Props={code:string;site:string;fight:number;end:number;profiles:Profile[];duration:number;pulls:number;wipes:number}
async function read<T>(path:string,signal:AbortSignal):Promise<T>{
  const res=await fetch(path,{signal})
  if(!res.ok)throw Error('Unavailable')
  return res.json()
}

export default function Readiness(props:Props){
  const {code,site,fight,end,profiles}=props
  const [selected,setSelected]=useState('')
  const [reapply,setReapply]=useState(props.wipes)
  const [copied,setCopied]=useState('')
  const base='/api/reports/'+code+'/fights/'+fight+'/'
  const url=base+'class-review?end='+end+'&site='+site
  const incoming=base+'incoming?end='+end+'&site='+site
  const query=useQuery({queryKey:['class-review',[url]],queryFn:async({signal})=>[await read<Review>(url,signal)],retry:false,staleTime:60000})
  const damage=useQuery({queryKey:['incoming',incoming],queryFn:({signal})=>read<Incoming[]>(incoming,signal),retry:false,staleTime:60000})
  const data=query.data?.[0]
  if(!data)return query.isError?<button onClick={()=>query.refetch()}>Retry readiness</button>:<p>Reading equipment and buffs…</p>
  const rows=data.players.map(p=>{
    const profile=profiles.find(m=>String(m.id)===p.id)
    const gear=gearReview(profile?.gear??[])
    const buffs=auditBuffs(p,data.players,data.events)
    const potions=data.events.filter(e=>e[1]==='cast'&&e[2]===p.id&&/potion/i.test(e[5]))
    const schools=exposure((damage.data??[]).filter(d=>String(d.playerId)===p.id)).candidates
    return {p,profile,gear,buffs,potions,schools}
  })
  const ranged=rows.flatMap(({p,profile})=>{
    const item=profile?.gear.find(i=>i.slot===17)
    return p.className==='Hunter'||profile?.ammo||/rifle|crossbow|weapon_bow|weapon_gun/i.test(String(item?.icon))
      ? [{p,item,ammo:profile?.ammo}]:[]
  })
  const row=rows.find(r=>r.p.id===selected)??rows[0]
  if(!row)return <p>No roster.</p>
  const {p,profile,gear,buffs,potions,schools}=row
  const stock=supplies(props.duration,props.pulls,props.wipes,reapply)
  const observed=buffs.start.filter(s=>consumable.test(s))
  const list=[stock.potions+' × '+(potions[0]?.[5]??'chosen potion'),stock.long+' × one-hour persistent buff',stock.short+' × one-hour buff lost on death']
  return <section className="review readiness"><h3>Readiness · pull #{fight}</h3>
    <p>Gear snapshots for {rows.filter(r=>r.profile?.gear.length).length} of {rows.length} players. Zero checks means no explicit gaps were found. A dash means no matching evidence.</p>
    <p>Select a player for details. Class buffs are suggested when a provider is present and teammates had that buff at pull. Check group assignments first.</p>
    {!!data.incomplete.length&&<p role="alert">Partial streams · {data.incomplete.join(', ')}</p>}
    <div className="review-scroll"><table><thead><tr><th>Player</th><th>Gear checks</th><th>Class buffs to verify</th><th>World buffs at pull</th><th>Named potions</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.p.id}><td><button aria-pressed={p.id===r.p.id} onClick={()=>{setSelected(r.p.id);setCopied('')}}>{r.p.name}</button></td>
        <td>{r.profile?.gear.length?r.gear.checks.length:'—'}</td><td>{r.buffs.check.join(', ')||'—'}</td>
        <td>{r.buffs.world.length||'—'}</td><td>{r.potions.length||'—'}</td></tr>)}</tbody></table></div>
    {!!ranged.length&&<details className="ranged-kit"><summary>Ranged weapons &amp; ammunition · {ranged.length}</summary>
      <p>Pull-start equipment. Ammo is shown only when explicitly identified. Unknown does not mean missing.</p>
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>Ranged weapon</th><th>Enhancement</th><th>Ammo</th><th>Report</th></tr></thead>
        <tbody>{ranged.map(({p,item,ammo})=><tr key={p.id}><td>{p.name}</td>
          <td>{String(item?.name??(item?.id?'Item #'+item.id:'Unknown'))}</td>
          <td>{String(item?.permanentEnchantName??'—')}</td><td>{ammo??'Unknown'}</td>
          <td><LogLink site={site} code={code} fight={fight} source={p.id} tab="summary"/></td></tr>)}</tbody></table></div>
    </details>}
    <h4>{p.name} · {p.className}<LogLink site={site} code={code} fight={fight} source={p.id} tab="buffs"/></h4>
    <div className="case-grid"><article><h4>Gear &amp; protection</h4>
      <p>{gear.checks.join(' · ')||(profile?.gear.length?'No explicit empty fields flagged.':'Gear snapshot unavailable.')}</p>
      <p>{gear.weapon.join(' · ')||'Temporary weapon enhancement unknown.'}</p>
      {!damage.data?<p>{damage.isError?'School data unavailable.':'Reading incoming damage…'}</p>:schools.length?schools.map(s=><p key={s.school}>{s.school} · {Math.round(100*s.share)}% of damage. Review {s.school} protection before the next pull.</p>):<p>No school reached both 2,000 damage and 25% of incoming damage.</p>}
    </article><article><h4>Buff retention &amp; timing</h4>
      <p>World buffs · {buffs.world.join(', ')||'No recognized starter recorded'}</p>
      <p>{buffs.lost.map(e=>stamp(e[0])+' '+e[5]+' removed').join(' · ')||'No recorded loss of a tracked starting world buff.'}</p>
      <p>At pull · {observed.join(', ')||'No recognized consumable snapshot'}</p>
      <p>Potions · {potions.map(e=>stamp(e[0])+' '+e[5]).join(' · ')||'No named cast recorded'}</p>
    </article></div>
    <h4>Pack for a similar night</h4>
    <p>{props.pulls} boss pulls · {props.wipes} wipes · {stock.long} hours rounded up. Estimate one potion per pull and one replacement per selected wipe. Confirm item duration, persistence and cooldowns.</p>
    <label>Wipes needing a replacement <input type="number" min={0} max={props.wipes} value={reapply} onChange={e=>{setReapply(Math.max(0,Math.min(props.wipes,Math.floor(+e.target.value))));setCopied('')}}/></label>
    <ul>{list.map(s=><li key={s}>{s}</li>)}</ul>
    <button onClick={()=>navigator.clipboard.writeText(list.join('\n')).then(()=>setCopied('Copied'),()=>setCopied('Select the list to copy manually.'))}>Copy supply list</button> {copied}
  </section>
}
