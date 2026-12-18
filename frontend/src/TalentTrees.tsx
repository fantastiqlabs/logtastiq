import {useState} from 'react'
import catalog from './forever-talents.json'
import {talentSummary, type Ranks} from './talent-tree'
import './talent-trees.css'

type Props = {job:string|null; site:string; ranks:Ranks; peers:Ranks[]; pct:number}
const colors:Record<string,string> = {
  Holy:'#f6cb74', Protection:'#94b5de', Retribution:'#ed9669', Shadow:'#bb85ed',
  Fire:'#ff864d', Frost:'#7cdbff', Arcane:'#d59aff', Restoration:'#6cda96',
  'Beast Mastery':'#daa159', Marksmanship:'#82cc96', Survival:'#85bcdd',
  Elemental:'#71b4fe', Enhancement:'#ecae60', Balance:'#a5acfe', 'Feral Combat':'#ee965c',
  Assassination:'#aed762', Combat:'#e3a266', Subtlety:'#bf92f6', Discipline:'#c2d2fc',
  Affliction:'#a3d66e', Demonology:'#c597fc', Destruction:'#fb885d', Arms:'#ebb070', Fury:'#fa7364'
}

export function TalentTrees({job,site,ranks,peers,pct}:Props){
  const [pinned,setPinned] = useState<number>()
  const [preview,setPreview] = useState<number>()
  if(site!=='forever'||!job||!Object.prototype.hasOwnProperty.call(catalog.classes,job))
    return <p>Talent trees require a recognized WoW Forever class.</p>
  const {branches,nodes,edges} = catalog.classes[job as keyof typeof catalog.classes]
  const {points,unknown,sample,byId} = talentSummary(nodes,ranks,peers)
  const recorded = Object.keys(ranks).length>unknown.length
  const selected = nodes.find(n=>n.id===(preview??pinned)) ?? nodes.find(n=>byId[n.id].rank) ?? nodes[0]
  const rankLabel = (id:number,max:number) => (recorded&&!unknown.includes(id)?byId[id].rank:'—')+'/'+max
  const stat = byId[selected.id]
  const icon = (key:string)=>'/forever-talents/'+key+'.jpg'
  return <div className="talent-view">
    {!recorded&&<p>No readable player build recorded. Ranks are unavailable.</p>}
    {!!unknown.length&&<p role="status">Unmapped selections ({unknown.length}) excluded. Totals may be incomplete.</p>}
    <div className="talent-strip" aria-live="polite">
      <img src={icon(selected.icon)} alt=""/>
      <div><small>{branches[selected.tree]}</small><strong>{selected.name}</strong></div>
      <div><small>Player rank</small><strong>{rankLabel(selected.id,selected.max)}</strong></div>
      <div><small>P{pct} mean rank</small><strong>{stat.mean?.toFixed(1)??'—'}</strong></div>
      <div><small>Peers who picked it</small><strong>{sample?stat.picked+' / '+sample:'—'}</strong></div>
    </div>
    <div className="talent-branches">
      {branches.map((branch,tree)=><div key={branch} className="talent-branch" style={{'--branch':colors[branch]} as React.CSSProperties}>
        <div className="talent-heading">{branch}<b>{recorded?points[tree]+' pts':'—'}</b></div>
        <div className="talent-grid">
          <svg viewBox="0 0 400 700" preserveAspectRatio="none" aria-hidden="true">
            {edges.map(([from,to])=>{
              const a=nodes.find(n=>n.id===from)!, b=nodes.find(n=>n.id===to)!
              if(a.tree!==tree)return null
              const x=50+a.col*100,y=50+a.row*100,dx=(b.col-a.col)*100,dy=(b.row-a.row)*100
              const color=byId[to].rank?'#d7ae60':'#696862'
              return <g key={to+'-'+from} transform={`translate(${x} ${y}) rotate(${dx?0:90})`} fill={color}>
                <path d={`M0 0 H${dx+dy}`} stroke={color} strokeWidth="5"/>
                <path transform={`translate(${dx+dy-48} 0)`} d="M-8 -10 L6 0 L-8 10Z"/>
              </g>
            })}
          </svg>
          {nodes.filter(n=>n.tree===tree).sort((a,b)=>a.row-b.row||a.col-b.col).map(n=>{
            const spent=byId[n.id].rank, label=rankLabel(n.id,n.max)
            return <button type="button" key={n.id} style={{gridColumn:n.col+1,gridRow:n.row+1}}
              className={'talent-icon '+(spent===n.max?'full':spent?'partial':'empty')}
              aria-label={n.name+' · '+label} aria-pressed={pinned===n.id} data-active={selected.id===n.id}
              onMouseEnter={()=>setPreview(n.id)} onMouseLeave={()=>setPreview(undefined)}
              onFocus={()=>setPreview(n.id)} onBlur={()=>setPreview(undefined)} onClick={()=>setPinned(n.id)}>
              <img src={icon(n.icon)} alt=""/><span>{label}</span>
            </button>
          })}
        </div>
      </div>)}
    </div>
    <div className="talent-foot"><span>Hover to preview · Click to pin · {sample?sample+' comparable build'+(sample===1?'':'s'):'No comparable builds'}</span>
      <span>WoW Forever {catalog.build} · Icons © Blizzard via Wowhead</span></div>
  </div>
}
