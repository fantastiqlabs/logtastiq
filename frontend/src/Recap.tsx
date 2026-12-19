import { Debrief } from './Debrief'
import { Wrapped } from './Wrapped'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trophy, TrendingUp, Flag } from 'lucide-react'
import { count, defaults, discord, filters, members, sharePath, summarize, type Scope } from './recap'
import { stamp, type Attempt } from './progression'
import { HallOfShame } from './HallOfShame'
import './recap.css'

type Go = (id:number, plan?:boolean)=>void
export function ReportRecap({code,updated,load,go,wrappedUrl}:{wrappedUrl:string;code:string;updated:number;load:(c:string)=>Promise<Attempt[]>;go:Go}) {
  const [wrapped,setWrapped] = useState(location.hash==='#wrapped')
  useEffect(()=>{
    const sync = ()=>setWrapped(location.hash==='#wrapped')
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  if (wrapped) return <><a href="#recap">Back to recap</a><Wrapped key={wrappedUrl+updated} url={wrappedUrl} updated={updated}/></>
  return <><a href="#wrapped">Raid Night Wrapped</a><RecapResults {...{code,updated,load,go}}/></>
}

function RecapResults({code,updated,load,go}:{code:string;updated:number;load:(c:string)=>Promise<Attempt[]>;go:Go}) {
  const query = useQuery({queryKey:['progression',code,updated],queryFn:()=>load(code),
    retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,staleTime:60000})
  if (!query.data) return <section className="review recap" aria-live="polite"><h3>Raid recap</h3>
    {query.isError ? <>{query.error.message} <button onClick={()=>query.refetch()}>Retry recap</button></> : 'Reading boss attempts…'}</section>
  return <Recap key={code} code={code} pulls={query.data} go={go} />
}

const unique = (items:string[])=>[...new Set(items)].sort()
function Copy({text,label}:{text:string; label:string}) {
  const [message,setMessage] = useState('')
  return <><button onClick={async()=>{
    try { await navigator.clipboard.writeText(text); setMessage('Copied') }
    catch { setMessage('Select and copy the text manually.') }
  }}>{label}</button> <span role="status">{message}</span>
    {message.startsWith('Select') && <input aria-label={label} readOnly value={text} onFocus={e=>e.target.select()}/>}</>
}

export function Recap({pulls,go,code,local=false}:{pulls:Attempt[];go:Go;code?:string;local?:boolean}) {
  const [scope,setScope] = useState(()=>local ? defaults : filters(pulls,location.hash))
  const [names,setNames] = useState(false)
  const [hall,setHall] = useState(false)
  const [share,setShare] = useState(false)
  const data = useMemo(()=>summarize(pulls,scope),[pulls,scope])
  const {rows,hits,kills,wipes,priorities,winners,improved,players,missing} = data
  const roster = members(pulls)
  const person = players.find(x=>x.member.id===scope.player)
  const gain = improved[0]
  const preview = discord(data,names)
  const url = local ? '' : location.origin+location.pathname+'?site='+
    (new URLSearchParams(location.search).get('site')==='fresh'?'fresh':'forever')+sharePath(pulls,scope)
  function update(key:keyof Scope,value:string) {
    setScope({...scope,[key]:value,...(key==='boss'||key==='result'?{pull:''}:{}),...(key==='job'?{player:''}:{})})
    setNames(false)
  }
  function select(key:keyof Scope,label:string,options:string[],labels?:string[]) {
    return <label>{label}<select aria-label={'Recap '+label} value={scope[key]} onChange={e=>update(key,e.target.value)}>
      <option value="">All</option>
      {options.map((v,i)=><option key={v} value={v}>{labels?.[i]??v}</option>)}
    </select></label>
  }
  const available = pulls.filter(p=>!scope.boss || scope.boss===p.boss)
  const people = roster.filter(m=>!scope.job || m.job===scope.job).sort((a,b)=>a.name.localeCompare(b.name))
  return <section className="review recap" aria-label="Raid recap">
    <header><h3>Raid recap</h3><span>{count(rows.length,'pull')} · {count(kills,'kill')} · {count(wipes,'wipe')} · {count(hits.length,'matching death')}</span>
      {code && rows.length>0 && <Debrief key={JSON.stringify(scope)} data={data} code={code} />}
      <button aria-expanded={share} onClick={()=>{setNames(false);setShare(!share)}}>Share recap</button></header>
    <div className="review-controls">
      {select('boss','Encounter',unique(pulls.map(p=>p.boss)))}
      {select('result','Result',['kills','wipes'],['Kills','Wipes'])}
      {select('pull','Pull',available.map(p=>String(p.id)),available.map(p=>'#'+p.id+' '+p.boss))}
      {select('job','Class',unique(roster.map(m=>m.job)))}
      {select('player','Player',people.map(m=>m.id),people.map(m=>m.name))}
      {select('mechanic','Killing ability',unique(pulls.flatMap(p=>p.events.filter(e=>e.kind==='death').map(e=>e.ability))))}
      <button onClick={()=>{setScope(defaults);setNames(false)}}>Reset</button>
    </div>
    {local && <p>Uploads use the last logged hit within 2.5 seconds as an estimate. Class and roster coverage may be incomplete.</p>}
    {missing>0 && <p>{count(missing,'attempt')} excluded without matching roster data.</p>}
    {!rows.length ? <p>No comparable roster in this selection. Try clearing filters.</p> : <>
      {share && <div className="recap-share"><h4>Discord preview</h4>
        <label><input type="checkbox" checked={names} onChange={e=>setNames(e.target.checked)}/> Include player names</label>
        <pre>{preview}</pre><Copy key={preview} text={preview} label="Copy summary"/>
        {!local && <><p>Report links open the original roster and selected filters. Anyone with access can see names.</p>
          <Copy key={url} text={url} label="Copy filtered link"/></>}
      </div>}
      {person && <p><strong>{person.member.name} · {person.member.job}</strong> · {count(person.pulls,'pull')} · {count(person.deaths,'total death')} · {person.clean}/{person.kills} kills without a recorded death</p>}
      <div className="recap-grid">
        <div><h4><Flag size={17}/>Next raid priorities</h4>
          {!!priorities.length&&<p>Ranked by matching deaths. Repeat deaths count each time. Check wipe calls before changing assignments.</p>}
          {!priorities.length && <p>No matching deaths recorded. Check coverage before drawing conclusions.</p>}
          {priorities.map((bucket,i)=>{
            const h=bucket[0]
            return <div className="recap-action" key={h.ability}>
              <strong>{i+1}. {h.ability}</strong> · {count(bucket.length,'death')} across {count(new Set(bucket.map(e=>e.id)).size,'player')} in {count(new Set(bucket.map(e=>e.pull.id)).size,'pull')}
              <p>{/^unknown ability$/i.test(h.ability)?'Check the combat log for the killing blow.':h.pull.kill===false?'Check the wipe call and defensive timing.':'Review damage and healing before the hit.'}</p>
              <button onClick={()=>go(h.pull.id)}>{h.pull.boss} #{h.pull.id} · {stamp(h.at)} · {h.member.name}</button>
              <button onClick={()=>go(h.pull.id,true)}>Assignments</button>
              {bucket.length>1 && <details><summary>Review all {bucket.length} deaths</summary>
                <div className="review-scroll">{bucket.map((event,index)=>
                  <button key={index} onClick={()=>go(event.pull.id)}>{event.pull.boss} #{event.pull.id} · {stamp(event.at)} · {event.member.name}</button>)}</div>
              </details>}
            </div>
          })}
        </div>
        <div><h4><Trophy size={18}/>{scope.player?'Personal survival':'Survival MVP'}</h4>
          {winners.length ? <><strong>{winners.slice(0,3).map(w=>w.member.name).join(', ')}{winners.length>3?' + '+(winners.length-3):''}</strong>
            <p>{count(winners[0].clean,'kill')} without a recorded death{winners.length>1?' each · tied':''}</p></> : <p>No death-free kills recorded in this selection.</p>}
          <h4><TrendingUp size={18}/>{scope.player?'Survival gain':'Most improved survival'}</h4>
          {gain ? <><strong>{gain.member.name} · +{stamp(gain.gain)}</strong>
            <p>{gain.first.boss} · time before first death, capped at {stamp(gain.end)} on both wipes.</p>
            <button onClick={()=>go(gain.first.id)}>First #{gain.first.id}</button>
            <button onClick={()=>go(gain.last.id)}>Last #{gain.last.id}</button></> :
            <p>No gain measured between first and last wipes on the same boss and difficulty.</p>}
          <p>Survival uses all abilities. Roles, assignments and intentional wipes affect these results.</p>
          <button aria-expanded={hall} onClick={()=>setHall(!hall)}>{hall?'Hide':'Show'} Hall of Shame</button>
        </div>
      </div>
      {hall && <p>Hall of Shame includes the full roster on the selected pulls to preserve death order.</p>}
      {hall && <HallOfShame key={JSON.stringify(scope)} local={local}
        pulls={rows.map(r=>r.p)} initialAbility={scope.mechanic}
        rows={summarize(rows.map(r=>r.p),defaults).hits.map(h=>({id:h.id,player:h.member.name,ability:h.ability,fight:h.pull.boss+" #"+h.pull.id,time:h.at,elapsed:h.at,pull:h.pull.id}))}/>}
    </>}
  </section>
}
