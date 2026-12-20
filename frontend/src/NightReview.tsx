import {bingo} from './bingo'
import {ManaSponsor} from './ManaSponsor'
import {legends} from './raidLegends'
import {LogLink} from './LogLink'
import {useMemo,useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {Award as Medal,Download,ScanSearch} from 'lucide-react'
import {stamp,type Attempt} from './progression'
import {deaths,nightAwards,pullAwards,reconstruct,windowStats,type Award,type Evidence} from './investigation'
import './night-review.css'

type Props={code:string;site:string;updated:number;load:(code:string)=>Promise<Attempt[]>;mode:'detective'|'awards';go:(id:number)=>void}
const number=(n:number)=>n.toLocaleString()
function useEvidence(props:Props,p?:Attempt) {
  return useQuery({queryKey:['replay',props.site,props.code,p?.id,p?.duration],enabled:!!p,staleTime:60000,retry:false,
    queryFn:async({signal}):Promise<Evidence>=>{
      const response=await fetch('/api/reports/'+props.code+'/fights/'+p!.id+'/class-review?replay=true&site='+props.site,{signal})
      if(!response.ok)throw Error('Unavailable')
      const data=await response.json()
      if(!data.evidence)throw Error('Missing evidence')
      return data
    }})
}
export function NightReview(props:Props) {
  const [open,setOpen]=useState(false)
  const query=useQuery({queryKey:['progression',props.code,props.updated],queryFn:()=>props.load(props.code),retry:false,staleTime:60000})
  const pulls=query.data?.filter(p=>p.kill!==null)??[]
  return <section className="review night">
    <h3>{props.mode==='detective'?<><ScanSearch/> Wipe Detective</>:<><Medal/> Raid Awards</>}</h3>
    {query.isError?<button onClick={()=>query.refetch()}>Retry report</button>:!query.data?<p>Reading pulls…</p>:!pulls.length?<p>No completed boss pulls.</p>:
      props.mode==='detective'?<Detective {...props} pulls={pulls}/>:
      open?<Awards {...props} pulls={pulls}/>:<><p>Raid and pull awards with a boss breakdown. Names are hidden by default.</p><button onClick={()=>setOpen(true)}>Reveal awards</button></>}
  </section>
}

function Detective(props:Props & {pulls:Attempt[]}) {
  const [choice,setChoice]=useState('')
  const [pick,setPick]=useState(0)
  const key=(p:Attempt)=>p.boss+' · '+(p.difficulty??'standard')
  const wipes=props.pulls.filter(p=>p.kill===false)
  const bosses=[...new Set(wipes.map(key))].sort((a,b)=>wipes.filter(p=>key(p)===b).length-wipes.filter(p=>key(p)===a).length)
  const boss=bosses.includes(choice)?choice:bosses[0]
  const attempts=wipes.filter(p=>key(p)===boss)
  const p=attempts.find(x=>x.id===pick)??attempts[attempts.length-1]
  const kill=props.pulls.find(x=>x.kill&&key(x)===boss)
  const live=useEvidence(props,p)
  const win=useEvidence(props,kill)
  if(!p)return <p>No recorded wipes in this report.</p>
  const {cluster,first,start,end,chain}=reconstruct(p)
  const roles=new Map<string,number>(),causes=new Map<string,number>()
  let clusters=0,missing=0
  for(const x of attempts){
    const r=reconstruct(x)
    if(r.cluster)clusters++
    if(!r.first){missing++;continue}
    const role=x.roster.find(m=>m.id===r.first.id)?.role??'Unknown'
    roles.set(role,(roles.get(role)??0)+1)
    for(const a of new Set(r.chain.map(e=>e.ability)))if(a&&a!=='Unknown ability')causes.set(a,(causes.get(a)??0)+1)
  }
  const repeated=[...causes].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1])
  const player=(id:string)=>p.roster.find(m=>m.id===id)?.name??'Unknown'
  const from=Math.floor(start/1000),to=Math.min(from+15,Math.ceil(end/1000))
  const stats=live.data&&windowStats(live.data,from,to)
  const killEnd=kill?Math.min(to,Math.floor(kill.duration/1000)):0
  const other=win.data&&killEnd>=to-from?windowStats(win.data,killEnd-(to-from),killEnd):null
  return <>
    <div className="review-controls">
      <label>Boss <select aria-label="Wipe boss" value={boss} onChange={e=>{setChoice(e.target.value);setPick(0)}}>
        {bosses.map(b=><option key={b}>{b}</option>)}</select></label>
      <label>Wipe <select aria-label="Wipe attempt" value={p.id} onChange={e=>setPick(+e.target.value)}>
        {attempts.map(x=><option key={x.id} value={x.id}>#{x.id} · {stamp(x.duration)} · {deaths(x).length} deaths</option>)}</select></label>
      <button onClick={()=>props.go(p.id)}>Open pull in Replay</button>
      <LogLink code={props.code} site={props.site} fight={p.id} tab="deaths"/>
    </div>
    <div className="case-summary">
      <div><strong>{attempts.length}</strong>Wipes</div><div><strong>{clusters}</strong>Death clusters</div>
      <div><strong>{missing}</strong>Without recorded deaths</div>
      <div><strong>{[...roles].map(([r,n])=>r+' '+n).join(' · ')||'—'}</strong>First deaths by role</div>
    </div>
    <p>Times start at pull 0:00. The first three distinct players to die within five seconds mark a collapse. The timeline starts up to ten seconds before that group or the first death.</p>
    <div className="case-grid">
      <article><h4>Pull #{p.id} · {stamp(start)}–{stamp(end)}</h4>
        <p>{first?'First death at '+stamp(first.at)+' · '+player(first.id):'No recorded deaths. Showing the end of the pull.'}</p>
        {chain.map((e,i)=><div className="chain-row" key={i}><time>{stamp(e.at)}</time><span>{player(e.id)}{e===cluster?' · cluster starts':''}</span><strong>{e.ability}</strong></div>)}
      </article>
      <article><h4>Recurring killing blows</h4>
        <p>These are clues. The final hit may follow an earlier mistake or a wipe call.</p>
        {repeated.length?repeated.slice(0,5).map(([name,n])=><div key={name} className="recurrence"><span>{name}</span><strong>{n} / {attempts.length} wipes</strong>
          <meter min={0} max={attempts.length} value={n}/></div>):<p>No repeated named killing blows in these windows.</p>}
        {repeated.length>0&&<p>Review {repeated[0][0]} first. Each wipe counts once per ability.</p>}
      </article>
    </div>
    <h4>Raid pressure · {stamp(from*1000)}–{stamp(to*1000)}</h4>
    {live.isError?<button onClick={()=>live.refetch()}>Retry pull evidence</button>:!stats?<p>Loading damage, healing and buffs…</p>:<>
      {(live.data?.incomplete.length||win.data?.incomplete.length)?<p role="alert">Some streams are incomplete. Totals are lower bounds.</p>:null}
      <div className="review-scroll"><table><thead><tr><th>Pull</th><th>Damage taken</th><th>Healing</th><th>Hit seconds without healing</th><th>Tracked buff intervals</th></tr></thead>
        <tbody>{[stats,other].map((r,i)=>r&&<tr key={i}><td>{i?'Kill #'+kill?.id:'Wipe #'+p.id}</td><td>{number(r.damage)}</td><td>{number(r.healing)}</td><td>{r.quiet}</td><td>{r.guards.length}</td></tr>)}</tbody></table></div>
      {kill&&<LogLink code={props.code} site={props.site} fight={kill.id} tab="damage-taken" label="View kill on Warcraft Logs"/>}
      {other && killEnd<to && <p>The kill ended earlier. Its last {to-from} full seconds ({stamp((killEnd-to+from)*1000)}–{stamp(killEnd*1000)}) are shown for context. Mechanics may differ.</p>}
      {!kill?<p>No matching kill in this report.</p>:win.isError?<button onClick={()=>win.refetch()}>Retry kill comparison</button>:!other&&<p>{win.isFetching?'Loading kill…':'The kill was too short for a full comparison.'}</p>}
      <p>Whole-second buckets across the raid. Healing can land before or after a hit. Buff overlap does not prove mitigation.</p>
      <div className="case-grid"><article><h4>Incoming abilities</h4>{stats.spells.slice(0,5).map(([name,n])=><div className="recurrence" key={name}><span>{name}</span><strong>{number(n)}</strong></div>)}</article>
      <article><h4>Tracked defensives</h4>{stats.guards.length?stats.guards.map((b,i)=><div key={i}>{stamp(b.start)}–{stamp(b.end)} · {player(b.target)} · {b.name}</div>):<p>No confirmed intervals in this window. Coverage is unknown for untracked buffs.</p>}</article></div>
      <details><summary>Second-by-second damage and healing</summary>{stats.bins.map(b=><div key={b.second} className="chain-row"><time>{stamp(b.second*1000)}</time><span>{number(b.damage)} damage</span><span>{number(b.healing)} healing</span></div>)}</details>
    </>}
  </>
}

function download(a:Award,winners:string,scope:string) {
  const canvas=document.createElement('canvas')
  canvas.width=1200;canvas.height=660
  const ctx=canvas.getContext('2d')!
  const g=ctx.createLinearGradient(0,0,1200,660)
  g.addColorStop(0,'#122f37');g.addColorStop(1,'#171726')
  ctx.fillStyle=g;ctx.fillRect(0,0,1200,660)
  ctx.strokeStyle='#69d8cf';ctx.lineWidth=3;ctx.strokeRect(30,30,1140,600)
  ctx.save()
  ctx.translate(944,272)
  ctx.globalAlpha=a.ids.length>4 ? 0.12 : 0.84
  ctx.strokeStyle='#ffda82'
  ctx.lineWidth=10
  ctx.lineCap='round'
  ctx.stroke(new Path2D('M-84 -75 H-134 Q-132 10 -55 15 M84 -75 H134 Q132 10 55 15 M0 45 V99 M-62 106 H62'))
  ctx.fillStyle='#ffda82'
  ctx.fill(new Path2D('M-95 -102 H95 Q92 42 0 56 Q-92 42 -95 -102'))
  ctx.fillStyle='#192b34'
  ctx.fill(new Path2D('M0 -77 L11 -47 L43 -47 L17 -27 L27 4 L0 -15 L-27 4 L-17 -27 L-43 -47 L-11 -47 Z'))
  ctx.restore()
  const line=(s:string,y:number,size:number,color:string)=>{
    ctx.fillStyle=color;ctx.font='bold '+size+'px sans-serif';ctx.fillText(s,82,y,y>=200&&y<=490&&a.ids.length<=4?690:1036)
  }
  line('LOGTASTIQ    /    RAID AWARDS     ·     '+scope,113,27,'#69d8cf')
  line(a.title,230,72,'#ffda82')
  const words=winners.split(' · ')
  const perRow=Math.max(6,Math.ceil(words.length/5))
  for(let i=0;i<words.length;i+=perRow)line(words.slice(i,i+perRow).join(' · '),words.length===1?335:300+i/perRow*40,words.length>5?27:40,'white')
  line(a.value,535,36,'#69d8cf')
  line(a.criteria,590,22,'#e5ebf6')
  const link=document.createElement('a')
  link.href=canvas.toDataURL('image/png');link.download='Logtastiq-'+a.title.replace(/ /g,'-')+'.png';link.click()
}

function Awards(props:Props & {pulls:Attempt[]}) {
  const [named,setNamed]=useState(false)
  const [pick,setPick]=useState(0)
  const [fire,setFire]=useState('')
  const [prior,setPrior]=useState('')
  const [error,setError]=useState('')
  const pull=props.pulls.find(x=>x.id===pick)??props.pulls.find(x=>x.kill)??props.pulls[0]
  const live=useEvidence(props,pull)
  const previous=useQuery({queryKey:['award-history',props.site,prior],enabled:!!prior,queryFn:()=>props.load(prior),retry:false})
  const roster=[...new Map(props.pulls.flatMap(p=>p.roster.map(m=>[m.id,m] as const))).values()]
  const alias=(id:string)=>{const i=roster.findIndex(m=>m.id===id);return i<0?'Unknown':named?roster[i].name:'Raider '+String(i+1).padStart(2,'0')}
  const night=useMemo(()=>nightAwards(props.pulls,previous.data??[]),[props.pulls,previous.data])
  const awards=live.data?pullAwards(live.data,fire):[]
  function card(a:Award,scope:string){
    const winners=a.ids.map(alias).join(' · ')
    return <article className="award-card" key={a.title}><h4>{a.title}</h4>
      <strong>{winners||'—'}</strong><span>{a.value}</span><p>{a.criteria}</p>
      {a.ids.length>0&&<button onClick={()=>download(a,winners,scope)}><Download size={14}/> Download PNG</button>}</article>
  }
  return <>
    <div className="review-controls"><label><input type="checkbox" checked={named} onChange={e=>setNamed(e.target.checked)}/> Show names on cards, tables and downloads</label></div>
    <p>Shared places are included. These playful awards describe recorded events, not player skill. Download a card to share it on Discord.</p>
    <h4>Entire raid</h4>
    <form className="review-controls" onSubmit={e=>{
      e.preventDefault()
      const code=String(new FormData(e.currentTarget).get('report')).trim().match(/^(?:https?:\/\/(?:[\w-]+\.)?warcraftlogs\.com\/reports\/)?([a-zA-Z0-9]{16})(?:[/?#].*)?$/i)?.[1]
      if(!code||code===props.code){setError('Enter a different report code or URL.');setPrior('');return}
      setError('');setPrior(code)
    }}><input placeholder="Previous report URL or code" name="report" aria-label="Previous award report" required onChange={()=>{setPrior('');setError('')}}/>
      <button>Find Most Improved</button></form>
    {error&&<p role="alert">{error}</p>}{previous.isFetching&&<p>Comparing nights…</p>}{previous.isError&&<p role="alert">Previous report unavailable.</p>}
    <div className="award-grid">{night.map(a=>card(a,'Entire raid'))}</div>
    <RaidBingo pulls={props.pulls} go={props.go} named={named}/>
    <BossAwards {...props} alias={alias} named={named}/>
    <div className="review-controls"><label>Pull awards <select value={pull.id} onChange={e=>{setPick(+e.target.value);setFire('')}}>
      {props.pulls.map(p=><option key={p.id} value={p.id}>#{p.id} · {p.boss} · {p.kill?'Kill':'Wipe'}</option>)}</select></label>
      {live.data&&<label>Avoidable fire ability <select value={fire} onChange={e=>setFire(e.target.value)}>
        <option value="">Choose an ability</option>{[...new Set(live.data.evidence.hits.map(r=>r[2]))].sort().map(n=><option key={n}>{n}</option>)}</select></label>}
    </div>
    {named&&<LogLink code={props.code} site={props.site} fight={pull.id} tab="summary"/>}
    {live.isError?<button onClick={()=>live.refetch()}>Retry pull</button>:!live.data?<p>Reading pull events…</p>:live.data.incomplete.length?<p>Incomplete pull data. Awards withheld.</p>:
      <div className="award-grid">{awards.map(a=>card(a,'Pull #'+pull.id))}</div>}
  </>
}

function BossAwards(props:Props & {pulls:Attempt[];alias:(id:string)=>string;named:boolean}) {
  const [boss,setBoss]=useState('')
  const pulls=props.pulls.filter(p=>!boss||p.boss===boss)
  const {complete,nemesis,floor,survivors}=legends(pulls)
  const evidence=(fight:number)=>props.named ? <>
    <button onClick={()=>props.go(fight)}>Replay #{fight}</button>{' '}
    <LogLink code={props.code} site={props.site} fight={fight} tab="deaths"/>
  </> : <>Pull #{fight}</>
  return <section className="boss-awards">
    <h4>Boss awards</h4>
    <div className="review-controls"><label>Boss filter <select value={boss} onChange={e=>setBoss(e.target.value)}>
      <option value="">All bosses</option>
      {[...new Set(props.pulls.map(p=>p.boss))].map(b=><option key={b}>{b}</option>)}
    </select></label> {pulls.length===1?'1 pull':pulls.length+' pulls'} · {complete} with complete survival timelines</div>
    {!props.named&&<p>Turn on Show names above to open replays and Warcraft Logs.</p>}
    <details><summary>Nemesis · {nemesis.length===1?'1 match':nemesis.length+' matches'}</summary>
      <p>Most frequent named killing blow per raider, including ties. Unknown causes are excluded.</p>
      {!!nemesis.length&&<div className="review-scroll"><table><thead><tr><th>Raider</th><th>Ability</th><th>Deaths</th><th>Pulls</th><th>First example</th></tr></thead>
        <tbody>{nemesis.map(r=><tr key={r.id+':'+r.name}><td>{props.alias(r.id)}</td><td>{r.name}</td><td>{r.count}</td><td>{r.pulls}</td><td>{evidence(r.first)}</td></tr>)}</tbody></table></div>}
    </details>
    <ManaSponsor {...props} pulls={pulls}/>
    <details><summary>Floor Inspector · {floor.length===1?'1 raider':floor.length+' raiders'}</summary>
      <p>Time from death to resurrection or pull end. Only complete timelines count.</p>
      {!!floor.length&&<div className="review-scroll"><table><thead><tr><th>Raider</th><th>Dead (m:ss)</th><th>Eligible pulls</th><th>First example</th></tr></thead>
        <tbody>{floor.map(r=><tr key={r.id}><td>{props.alias(r.id)}</td><td>{stamp(r.ms)}</td><td>{r.pulls}</td><td>{evidence(r.first)}</td></tr>)}</tbody></table></div>}
    </details>
    <details><summary>Survivor · {survivors.length===1?'1 wipe':survivors.length+' wipes'}</summary>
      <p>Last raider standing on a wipe. Multiple survivors and tied final deaths are excluded.</p>
      {!!survivors.length&&<div className="review-scroll"><table><thead><tr><th>Raider</th><th>Outcome</th><th>Evidence</th></tr></thead>
        <tbody>{survivors.map(r=><tr key={r.pull}><td>{props.alias(r.id)}</td><td>{r.standing?'Alive at end':'Last recorded death'}</td><td>{evidence(r.pull)}</td></tr>)}</tbody></table></div>}
    </details>
  </section>
}

function RaidBingo({pulls,go,named}:{pulls:Attempt[];go:Props['go'];named:boolean}) {
  const {tiles,lines,preview}=useMemo(()=>bingo(pulls),[pulls])
  const [message,setMessage]=useState('')
  async function copy(){
    try {await navigator.clipboard.writeText(preview);setMessage('Copied')}
    catch {setMessage('Select the preview text to copy manually.')}
  }
  return <details className="bingo-card">
    <summary>Raid Bingo · {tiles.filter(t=>t.pull).length}/9 · {lines} {lines===1?'line':'lines'}</summary>
    <p>Complete a row, column or diagonal across the entire raid. Each check shows the first qualifying boss pull. Blank tiles have no confirmed match.</p>
    <div className="raid-bingo">{tiles.map(t=><div key={t.label}>
      <strong>{t.pull?'✓ ':'○ '}{t.label}</strong>
      {t.pull!==null&&(named?<button onClick={()=>go(t.pull!)}>Replay #{t.pull}</button>:<span>Pull #{t.pull}</span>)}
    </div>)}</div>
    <details><summary>Anonymous sharing preview</summary>
      <pre style={{whiteSpace:'pre-wrap'}}>{preview}</pre>
      <button onClick={copy}>Copy Bingo</button> <span role="status">{message}</span>
    </details>
  </details>
}
