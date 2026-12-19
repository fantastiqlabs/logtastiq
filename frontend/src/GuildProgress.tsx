import {useState} from 'react'
import {guildMetrics} from './guild-metrics'
import {encounter,type SavedNight} from './history'
import {LogLink} from './LogLink'

const tabs=['Output','Deaths','Recurring causes','Consumables','Improvements','Records']
export function GuildProgress({nights,boss,site}:{nights:SavedNight[];boss:string;site:string}){
  const [kill,setKill]=useState(true)
  const [field,setField]=useState<'dps'|'hps'>('dps')
  const [tab,setTab]=useState(tabs[0])
  const rows=guildMetrics(nights,boss,kill,field)
  const pulls=nights.flatMap(n=>n.pulls.filter(p=>encounter(p)===boss&&p.kill===kill))
  const unit=field.toUpperCase()
  return <>
    <h4>Player trends</h4>
    <div className="review-controls">
      <label>Outcome <select value={String(kill)} onChange={e=>setKill(e.target.value==='true')}>
        <option value="true">Kills</option><option value="false">Wipes</option></select></label>
      <label>Measure <select value={field} onChange={e=>setField(e.target.value==='dps'?'dps':'hps')}>
        <option value="dps">DPS</option><option value="hps">HPS</option></select></label>
      <strong>{pulls.filter(p=>p.members.some(m=>m.metric)).length} / {pulls.length} pulls with player data</strong>
    </div>
    <div className="review-controls">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    <p>Matched by character ID, realm, class, spec and role. Missing difficulty or player details exclude a sample. Expand a name for pull evidence.</p>
    {tab==='Output'&&<p>Mean {unit} per attended pull by night, oldest first. Each rate uses the full pull duration.</p>}
    {tab==='Records'&&<p>Best {unit} per player. ★ marks guild leaders within each class, spec and role. Requires a confirmed complete night and full player details across matching pulls.</p>}
    {tab==='Improvements'&&<p>Change in mean {unit} over the last two measured nights. ★ marks the largest positive change per class, spec and role.</p>}
    {tab==='Recurring causes'&&<p>Killing blows seen on multiple pulls. Check timing and assignments before drawing conclusions.</p>}
    {tab==='Consumables'&&<p>Pulls with potion use out of pulls reporting a potion count. Opportunity varies by fight length.</p>}
    {!rows.length?<p>No comparable samples. Load player data for this encounter or try another outcome.</p>:
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>Spec · role</th><th>Pulls</th><th>{tab}</th></tr></thead>
        <tbody>{rows.map(r=><tr key={JSON.stringify([r.identity,r.job,r.role,r.spec])}>
          <td><details><summary>{r.name} · {r.job}</summary>{r.samples.map(s=><div key={s.code+'-'+s.fight}>
            <LogLink site={site} code={s.code} fight={s.fight} label={new Date(s.date).toLocaleDateString()+' #'+s.fight}/>
            {s.metric[field]?.toFixed(1)??'—'} {unit} · {s.causes.join(', ')||'No recorded deaths'}
          </div>)}</details></td>
          <td>{r.spec} · {r.role}</td><td>{r.samples.length}</td>
          <td>{tab==='Deaths'?r.deaths+' deaths · '+(r.deaths/r.samples.length).toFixed(2)+' per pull · '+r.samples.filter(s=>!s.causes.length).length+' survived':
            tab==='Recurring causes'?r.repeat.map(([cause,n])=>cause+' × '+n+' pulls').join(', ')||'—':
            tab==='Consumables'?r.potions.length?r.potions.filter(s=>s.metric.potion).length+' / '+r.potions.length:'—':
            tab==='Improvements'?r.gain===null?'—':r.gain+'%'+(r.leader?' ★':''):
            tab==='Records'?r.best===null?'—':r.best.toFixed(1)+' '+unit+(r.record?' ★':''):
            r.means.map(m=>m.mean.toFixed(1)+' ('+m.count+')').join(' → ')||'—'}</td>
        </tr>)}</tbody></table></div>}
  </>
}
