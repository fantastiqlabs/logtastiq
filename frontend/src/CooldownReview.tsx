import {useMemo, useState} from 'react'
import {coordination} from './cooldowns'
import {LogLink} from './LogLink'
import {stamp, type Attempt} from './progression'
import type {Playback} from './support'

type Props = {data:Playback;pull:Attempt;seek:(at:number)=>void;code:string;site:string}
const time = (ms:number)=>stamp(ms)+'.'+String(Math.floor(ms%1000)).padStart(3,'0')

export function CooldownReview({data,pull,seek,code,site}:Props) {
  const {rows,total,unknownBuffs,unknownDamage} = useMemo(()=>coordination(data,pull.duration),[data,pull.duration])
  const [planned,setPlanned] = useState<Record<string,boolean>>({})
  const names = new Map(data.players.map(p=>[p.id,p.name]))
  const name = (id:string)=>names.get(id) ?? (id?'Actor #'+id:'Unknown caster')
  return <div className="support-spikes"><div>
    <h4>Cooldown coordination · Pull #{pull.id}</h4>
    <p>{rows.length} overlap {rows.length===1?'window':'windows'} · {(total/1000).toFixed(3)} s of replay time. Two or more distinct tracked defensives on one recipient. Simultaneous time counts once across the raid.</p>
    {unknownBuffs && <p><strong>Unknown coverage</strong> · Buff pairs are incomplete or unconfirmed. Only recorded pairs appear below.</p>}
    {unknownDamage && <p><strong>Unknown spikes</strong> · Damage events are missing or incomplete.</p>}
    {rows.length>0 && <p>Mark Planned only for agreed overlaps. Marks last for this view and do not change assignments.</p>}
    {rows.map(row=>{
      const key = [row.target,row.start,row.end].join('/')
      return <details key={key}>
        <summary>{time(row.start)}–{time(row.end)} · {name(row.target)} · {planned[key]?'Planned':'Unknown intent'}</summary>
        <div className="review-controls">
          <button onClick={()=>seek(row.start)}>Jump to overlap · {time(row.start)}</button>
          <label><input type="checkbox" checked={!!planned[key]} onChange={e=>setPlanned({...planned,[key]:e.target.checked})}/> Planned</label>
        </div>
        {row.buffs.map((b,i)=><div key={i}>{b.name} #{b.spell} · {name(b.source)} → {name(b.target)} · {time(b.start)}–{time(b.end)}</div>)}
        <LogLink code={code} site={site} fight={pull.id} tab="buffs" label="Warcraft Logs buffs"/>
      </details>
    })}
  </div></div>
}
