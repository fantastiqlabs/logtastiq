import {RogueReview} from './RogueReview'
import {PriestReview} from './PriestReview'
import {PaladinReview} from './PaladinReview'
import {ShamanReview} from './ShamanReview'
import {WarlockReview} from './WarlockReview'
import {HunterReview} from './HunterReview'
import {MageReview} from './MageReview'
import {WarriorReview} from './WarriorReview'
import {DruidReview} from './DruidReview'
import {inspectorGroups} from './class-inspector'
import {PhaseReview} from './PhaseReview'
import {RoleReview} from './RoleReview'
import {TalentTrees} from './TalentTrees'
import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {deficits,castShare,table,type ProfilePull,type Reference} from './deficits'
import {debuffTime} from './debuffTime'
import {matches,type Member,average} from './averages'
import {knownSpec, sameSpec} from './rotation'
import {Rotation} from './Rotation'
import type {Review} from './coverage'
import {LogLink} from './LogLink'
import {stamp} from './progression'
import './rotation-desk.css'

const fmt=(n:number|null|undefined)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString(undefined,{maximumFractionDigits:1})
type ReplayJump=(player:number,at:number)=>void
type Props={replay?:ReplayJump;pct:number;setPct:(n:number)=>void;pull:ProfilePull;players:Member[];code:string;site:string;refs:Reference[];loading:boolean;source:string;initial?:string}
type Row=ReturnType<typeof deficits>[number]
function Analysis({refs,row,pull,code,site,pct,replay}:{refs:Reference[];replay?:ReplayJump;row:Row;pull:ProfilePull;code:string;site:string;pct:number}){
  const {player:p,peers,damage,build}=row
  const id=p.id, f=pull.fight
  const target={site,code,fight:f.fight_id,source:id}
  const url='/api/reports/'+code+'/fights/'+f.fight_id+'/class-review?end='+f.end_time_ms+'&site='+site
  const query=useQuery({queryKey:['class-review',[url]],queryFn:async({signal})=>{
    const res=await fetch(url,{signal})
    if(!res.ok)throw Error('Cast history unavailable')
    return [await res.json() as Review]
  },retry:false,staleTime:900000})
  const data=query.data?.[0]
  const person=data?.players.find(a=>a.id===String(id))
  const [section,choose]=useState('Rotation')
  const spell=(n:number)=>pull.abilities?.find(a=>Number(a.gameID)===n)?.name??(n?'Spell #'+n:'Unknown')
  const deaths=pull.events.deaths as {data?:{targetID:number;timestamp:number;killingAbilityGameID:number}[];nextPageTimestamp?:number}
  const fatal=deaths?.data?.filter(e=>e.targetID===id)
  const dots=pull.events.boss_debuffs as {data?:Parameters<typeof debuffTime>[0];nextPageTimestamp?:number;incomplete?:boolean}
  const aura=dots?.data&&!dots.nextPageTimestamp&&!dots.incomplete?debuffTime(dots.data,id,f.start_time_ms,f.duration_ms):null
  const mine=castShare(pull,id)
  const mixes=peers.flatMap(v=>{const mix=castShare(v.ref,v.id);return mix?[mix]:[]})
  const keys=[...new Set([...(mine?.keys()??[]),...mixes.flatMap(m=>[...m.keys()])])].sort((a,b)=>(mine?.get(b)??0)-(mine?.get(a)??0))
  const trees=peers.map(r=>r.build.ranks)
  const stats=build?.stats??{}
  const active=damage?.activeTime
  const targetDamage=damage?.targets?.reduce((sum,t)=>sum+t.total,0)
  const bossDamage=damage?.targets?.filter(t=>t.type==='Boss').reduce((sum,t)=>sum+t.total,0)
  const classTabs=new Map(Object.entries({Warlock: 'Warlock', Hunter: 'Hunter', Mage: 'Mage', Warrior: 'Warrior Mechanics', Druid: 'Druid Mechanics', Rogue: 'Rogue Mechanics', Priest: 'Priest Mechanics', Paladin: 'Paladin Mechanics', Shaman: 'Shaman Mechanics'}))
  const classTab=site==='forever'&&p.subType?classTabs.get(p.subType):undefined
  const tabs=['Rotation',...(classTab?[classTab]:[]),'Phases','Targets','Cast mix','Debuffs','Talents','Gear & consumes']
  return <article className="player-study">
    <h4>{p.name} · {p.specName} {p.subType} <LogLink {...target} tab="summary"/></h4>
    <p className="fatal-first">{!fatal?'Death data unavailable':fatal.length?fatal.map(e=>stamp(e.timestamp-f.start_time_ms)+' · Killed by '+spell(e.killingAbilityGameID)).join(' / '):deaths?.nextPageTimestamp?'Incomplete death events':'No recorded deaths'} <LogLink {...target} tab="deaths"/></p>
    <div className="review-stats"><div>DPS<strong>{fmt(row.dps)}</strong></div><div>P{pct} group mean<strong>{fmt(row.goal)}</strong></div>
      <div>DPS gap<strong>{fmt(row.gap)}</strong></div><div>Damage active time<strong>{active!=null&&active>=0&&active<=f.duration_ms?fmt(100*active/f.duration_ms)+'%':'—'}</strong></div></div>
    <p>{fatal?.length?'Review the killing blow and lost time first.':row.gap!==null&&row.gap<0?'Check forced movement, target assignments and gaps before changing your opener.':'Check target swaps and cooldown timing against the encounter plan.'}</p>
    <div className="review-controls">{tabs.map(t=><button key={t} aria-pressed={t===section} onClick={()=>choose(t)}>{t}</button>)}</div>
    {section==='Priest Mechanics'&&(data&&person?.className==='Priest'
      ? <PriestReview player={p} role={build?.role} {...{data,pull,site,code,refs}}/>
      : <p>{query.isFetching?'Loading Priest events…':'Priest events unavailable for this player.'}</p>)}
    {section==='Shaman Mechanics'&&(data&&person?.className==='Shaman'
      ? <ShamanReview player={p} role={build?.role} {...{data,pull,site,code,refs}}/>
      : <p>{query.isFetching?'Loading Shaman events…':'Shaman events unavailable for this player.'}</p>)}
    {section==='Warlock'&&(data&&person?<WarlockReview data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Warlock events…':'Warlock events unavailable for this player.'}</p>)}
    {section==='Hunter'&&(data&&person?<HunterReview data={data} id={person.id} fight={f} ammo={p.ammo} {...{site,code}}/>:<p>{query.isFetching?'Loading Hunter events…':'Hunter events unavailable for this player.'}</p>)}
    {section==='Mage'&&(data&&person?<MageReview data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Mage events…':'Mage events unavailable for this player.'}</p>)}
    {section==='Paladin Mechanics'&&(data&&person?.className==='Paladin'?<PaladinReview
      share={mine?.get('Judgement')}
      shares={peers.flatMap(v => {
        if(!sameSpec(p.specName,v.ref.player_specs[v.id]) || !build?.role || v.build.role!==build.role)return []
        const share=castShare(v.ref,v.id)?.get('Judgement')
        return share == null ? [] : [share]
      })}
      data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Paladin events…':'Paladin events unavailable for this player.'}</p>)}
    {section==='Warrior Mechanics'&&(data&&person?<WarriorReview
      share={mine?.get('Execute')}
      shares={peers.flatMap(v => {
        if(!sameSpec(p.specName,v.ref.player_specs[v.id]) || !build?.role || v.build.role!==build.role)return []
        const share=castShare(v.ref,v.id)?.get('Execute')
        return share == null ? [] : [share]
      })}
      data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Warrior events…':'Warrior events unavailable for this player.'}</p>)}
    {section==='Rogue Mechanics'&&(data&&person?.className==='Rogue'?<RogueReview
      share={mine?.get('Eviscerate')}
      shares={peers.flatMap(v => {
        if(!sameSpec(p.specName,v.ref.player_specs[v.id]) || !build?.role || v.build.role!==build.role)return []
        const share=castShare(v.ref,v.id)?.get('Eviscerate')
        return share == null ? [] : [share]
      })}
      data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Rogue events…':'Rogue events unavailable for this player.'}</p>)}
    {section==='Druid Mechanics'&&(data&&person?.className==='Druid'?<DruidReview
      share={mine?.get('Rejuvenation')}
      shares={peers.flatMap(v => {
        if(!sameSpec(p.specName,v.ref.player_specs[v.id]) || !build?.role || v.build.role!==build.role)return []
        const share=castShare(v.ref,v.id)?.get('Rejuvenation')
        return share == null ? [] : [share]
      })}
      data={data} id={person.id} fight={f} {...{site,code}}/>:<p>{query.isFetching?'Loading Druid events…':'Druid events unavailable for this player.'}</p>)}
    {section==='Rotation'&&(data&&person?<Rotation roster={[person]} samples={[{id:f.fight_id,boss:f.name,duration:f.duration_ms,encounter:f.encounter_id,difficulty:f.difficulty,site,url,data}]}/>:<p>{query.isFetching?'Loading cast timeline…':'Cast history unavailable.'} <LogLink {...target} tab="casts"/></p>)}
    {section==='Phases'&&(data?<PhaseReview replay={replay} data={data} {...{site,code,id,peers,pct}} fight={f.fight_id} duration={f.duration_ms}/>:<p>{query.isFetching?'Loading cast history…':'Cast history unavailable.'}</p>)}
    {section==='Targets'&&<>
      {targetDamage&&bossDamage!==undefined?<div className="review-stats"><div>Boss damage<strong>{fmt(bossDamage)}</strong></div><div>Other targets<strong>{fmt(targetDamage-bossDamage)}</strong></div></div>:null}
      <p>Recorded target damage. Non-boss damage can include priority adds and does not prove simultaneous cleave. <LogLink {...target} tab="damage-done"/></p>
      {damage?.targets?.length?<table><thead><tr><th>Target</th><th>Type</th><th>Damage</th><th>Share</th></tr></thead><tbody>{[...damage.targets].sort((a,b)=>b.total-a.total).map((t,i)=><tr key={i}><td>{t.name}</td><td>{t.type}</td><td>{fmt(t.total)}</td><td>{damage.total?fmt(100*t.total/damage.total)+'%':'—'}</td></tr>)}</tbody></table>:<p>Target breakdown unavailable.</p>}</>}
    {section==='Cast mix'&&<><p>Share of listed casts · {mixes.length} comparable players. Each player counts once. <LogLink {...target} tab="casts"/></p>
      <table><thead><tr><th>Ability</th><th>Player %</th><th>P{pct} group %</th><th>Gap (pp)</th></tr></thead><tbody>{keys.map(k=>{
        const v=mine?mine.get(k)??0:null, mean=average(mixes.map(m=>m.get(k)??0)).value
        return <tr key={k}><td>{k}</td><td>{fmt(v)}</td><td>{fmt(mean)}</td><td>{fmt(v!==null&&mean!==null?v-mean:null)}</td></tr>
      })}</tbody></table>{!keys.length&&<p>No ability counts recorded.</p>}</>}
    {section==='Debuffs'&&<><p>Observed debuff uptime as a share of the full pull. Adds may only be present briefly.</p>
      {aura?.length?<table><thead><tr><th>Debuff</th><th>Target</th><th>Uptime</th></tr></thead><tbody>{aura.map((a,i)=><tr key={i}><td>{spell(a.ability)}</td><td>{pull.enemy_actors?.find(e=>e.id===a.target)?.name??'#'+a.target} {a.instance||''}</td><td>{fmt(a.percent)}%</td></tr>)}</tbody></table>:<p>{aura?'No attributed debuff applications.':'Debuff events incomplete or unavailable.'}</p>}</>}
    {section==="Talents"&&<TalentTrees job={p.subType} ranks={build?.ranks??{}} peers={trees} pct={pct} site={site}/>}
    {section==='Gear & consumes'&&<><p>Raw Warcraft Logs values. Ratings are shown as recorded. A dash means unreported.</p>
      <table><tbody>{[...new Set(['Item Level','Hit','Crit','Spell Penetration',...Object.keys(stats)])].map(k=><tr key={k}><th>{k}</th><td>{fmt(stats[k]?.min)}{stats[k]?.min!==stats[k]?.max?' – '+fmt(stats[k]?.max):''}</td></tr>)}</tbody></table>
      <p>Observed consumables · {p.consumables?.join(', ')||'No named consumables recorded'} <LogLink {...target} tab="buffs"/></p></>}
    {!!peers.length&&<details><summary>Reference players ({peers.length})</summary>{peers.map(v=><LogLink key={v.ref.report_code+'-'+v.ref.fight.fight_id+'-'+v.id} site={site} code={v.ref.report_code} fight={v.ref.fight.fight_id} source={v.id} tab="casts" label={(v.ref.player_specs[v.id]??'Unknown')+' · '+v.ref.report_code+' · '+fmt(v.dps)+' DPS'}/>)}</details>}
  </article>
}

export default function RotationDesk({replay,pct,setPct,pull,players,refs,site,code,source,loading,initial}:Props){
  const [selected,select]=useState(initial??'')
  const [broader,broaden]=useState(false)
  const [role,filter]=useState('dps')
  const seen=new Set([code+'-'+pull.fight.fight_id])
  const valid=refs.filter(r=>{
    const key=r.report_code+'-'+r.fight.fight_id
    if(seen.has(key)||!matches(pull,r))return false
    seen.add(key)
    return true
  })
  const groups=inspectorGroups(players,pull.fight.friendly_players)
  const rows=deficits(pull,groups.flatMap(([,members])=>members),valid,pct,broader && !selected)
  const active=rows.find(r=>String(r.player.id)===selected)
  const display=rows.filter(r=>role==='all'||r.build?.role===role)
  return <section className="review rotation-desk">
    <div className="review-controls"><h3>Rotation Inspector</h3>
      {site==='forever' && (groups.length ? <label>Class Inspector <select value={active?selected:''}
        onChange={e=>{select(e.target.value)}}>
        <option value="">Choose a player</option>
        {groups.map(([job,members])=><optgroup key={job} label={job}>
          {members.map(p=><option key={p.id} value={p.id}>{p.name} · {p.specName || 'Spec unavailable'} · #{p.id}</option>)}
        </optgroup>)}
      </select></label> : <p role="status">Class Inspector unavailable. No players identified on this pull.</p>)}
      {(active||role==="dps"||role==="all")&&<label>Target percentile <select value={pct} onChange={e=>setPct(+e.target.value)}>{[50,65,75,80,90,95].map(n=><option key={n} value={n}>P{n}</option>)}</select></label>}
      {!active&&<label>Match <select aria-label="Match rotation peers" value={broader?'class':'spec'} onChange={e=>broaden(e.target.value==='class')}>
        <option value="spec">Same spec &amp; role</option><option value="class">Same class &amp; role</option></select></label>}
      {active?<button onClick={()=>select('')}>{role==='healers'||role==='tanks'?'Back to role review':'Back to DPS gaps'}</button>:<label>Role <select value={role} onChange={e=>filter(e.target.value)}><option value="dps">Damage</option><option value="tanks">Tanks</option><option value="healers">Healers</option><option value="all">All players</option></select></label>}
    </div>
    {!active&&broader&&<p role="status">DPS overview includes different specs. Player reviews always match specialization and role.</p>}
    {active&&site==='forever'&&(!active.player.subType||!active.build?.role||!knownSpec(active.player.specName))&&
      <p role="status">Matched comparison unavailable. Class, role or specialization is missing. Review recorded targets and casts for this pull.</p>}
    {active&&active.player.subType&&active.build?.role&&knownSpec(active.player.specName)&&active.goal===null&&pull.fight.kill===true&&!loading&&<p>Fewer than three kills with matching class, spec and role. Try another reference group under Compare.</p>}
    {active&&active.peers.length>0&&<p>Reference builds · {[...new Set(active.peers.map(v=>v.ref.player_specs[v.id]??'Unknown'))].join(', ')} · {active.peers.length} selected from {active.n} players</p>}
    {active?<Analysis refs={valid} key={active.player.id} row={active} {...{pull,site,code,pct,replay}}/>:role==='healers'||role==='tanks'?<>
      {loading&&<p>Loading matched kills…</p>}
      {pull.fight.kill!==true&&<p>Only confirmed kills can be compared. Showing this pull only.</p>}
      <RoleReview players={players} key={role+pull.fight.fight_id} role={role} rows={display} refs={valid} {...{pull,site,code,broader,select}}/>
    </>:<>
      <h4>DPS gaps · {pull.fight.name}</h4>
      <p>{pull.fight.kill!==true?'Select a confirmed kill to compare DPS. Individual casts are still available.':loading?'Loading comparable kills…':source+' · '+valid.length+' confirmed kills. Largest relative shortfall first.'}</p>
      <p>Open a player to check deaths, activity, casts and build. Peers shows selected / eligible players. A single peer is one example. A dash means no reliable comparison.</p>
      <details><summary>How P{pct} is calculated</summary><p>In the sample chosen under Compare, match {broader?'class and role':'class, specialization and role'} across at least three kills. Average the players within 10 percentile points of P{pct}, including ties. With sparse samples use the closest rank. Active % uses damage active time. A one-player group is a single example. This is a local sample and assignments can differ.</p></details>
      <div className="review-scroll"><table><thead><tr><th>Player</th><th>DPS</th><th>P{pct} group</th><th>vs group</th><th>Gap %</th><th>Peers</th><th>Active %</th><th>Deaths</th><th>Review</th></tr></thead>
        <tbody>{display.map(r=>{
          const e=pull.events.deaths as {data?:{targetID:number}[];nextPageTimestamp?:number}
          return <tr key={r.player.id}><td><strong>{r.player.name}</strong><small>{r.player.specName} {r.player.subType}</small></td>
            <td>{fmt(r.dps)}</td><td>{fmt(r.goal)}</td><td>{fmt(r.gap)}</td><td className={r.relative===null?'':r.relative<0?'shortfall':'surplus'}>{fmt(r.relative)}</td>
            <td>{r.peers.length} / {r.n}</td><td>{r.damage?.activeTime!=null&&r.damage.activeTime>=0&&r.damage.activeTime<=pull.fight.duration_ms?fmt(100*r.damage.activeTime/pull.fight.duration_ms):'—'}</td><td>{!e?.nextPageTimestamp?e?.data?.filter(d=>d.targetID===r.player.id).length??'—':'—'}</td>
            <td><button aria-label={'Analyze '+r.player.name} onClick={()=>select(String(r.player.id))}>Analyze →</button></td></tr>
        })}</tbody></table></div>
      {!display.length&&<button onClick={()=>filter('all')}>Show all players</button>}
    </>}
  </section>
}
