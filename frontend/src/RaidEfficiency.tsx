import {LogLink} from './LogLink'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { clock, efficiency, potential, splits, type Night } from './efficiency'
import './efficiency.css'

type Summary = ReturnType<typeof efficiency>
const mean = (values:number[]) => values.length ? clock(values.reduce((a,b)=>a+b,0)/values.length) : '—'
const percent = (value:number,total:number) => {
  if (!total) return '—'
  const rounded = Math.round(100*value/total)
  return value && !rounded ? '<1%' : rounded+'%'
}

function Breakdown({data:r}:{data:Summary}) {
  const parts = [
    ['Boss fights',r.boss,'var(--accent)'],
    ['Trash',r.trash,'var(--theme-accent,#eeb953)'],
    ['Between fights',r.downtime,'var(--idle)']
  ] as const
  return <>
    <div className="pace-bar" aria-hidden="true">{parts.map(([name,value,color]) =>
      <span key={name} style={{flex:value,background:color}}/>)}</div>
    <div className="pace-key">{parts.map(([name,value,color]) =>
      <div key={name}><span style={{background:color}}/>{name}
        <strong>{name==='Trash' && !value ? 'No records' : clock(value)}</strong>
        {value>0 && percent(value,r.total)}</div>)}</div>
  </>
}

function Comparison({night,baseline,current,site}:{night:Night,baseline:Night,current:Summary,site:string}) {
  const prior = efficiency(baseline)
  const previous=splits(baseline),segments=splits(night)
  const rows = [
    ['Raid duration',current.total,prior.total],
    ['Boss fights',current.boss,prior.boss],
    ['Trash',current.trash || null,prior.trash || null],
    ['Between fights',current.downtime,prior.downtime],
    ['Wipe attempts',current.wipes,prior.wipes],
    ['Average reset',current.average,prior.average]
  ] as const
  return <div className="pace-compare">
    <p><strong>{baseline.title}</strong>{baseline.zone && baseline.zone!==baseline.title && " · "+baseline.zone} · {new Date(baseline.start_time).toLocaleDateString()}</p>
    <LogLink code={baseline.code} site={site}/>
    {(night.zone !== baseline.zone || !baseline.zone) && <p>Raid zones differ or are unknown. Check the encounters before comparing times.</p>}
    {(!prior.trash || !current.trash) && <p>Missing trash records can increase apparent downtime.</p>}
    <div className="review-scroll"><table><thead><tr><th>Metric</th><th>This raid</th><th>Comparison</th><th>Difference</th></tr></thead>
      <tbody>{rows.map(([name,a,b])=><tr key={name}><td>{name}</td><td>{a===null?'—':clock(a)}</td>
        <td>{b===null?'—':clock(b)}</td><td>{a===null||b===null?'—':(a>b?'+':a<b?'−':'')+clock(Math.abs(a-b))}</td></tr>)}</tbody>
    </table></div>
    <h4>Time to each confirmed kill</h4>
    <p>Each segment starts at report start or the previous kill. Values show this raid / comparison. Gaps include travel and preparation. Missing trash can inflate gaps.</p>
    <div className="review-scroll"><table><thead><tr><th>Boss</th><th>Kill</th><th>Wipes</th><th>Trash</th><th>Out of combat</th><th>Total</th></tr></thead>
    <tbody>{segments.map((r,i)=>{
      const b=previous[i]
      const match=b?.id===r.id&&previous[i-1]?.id===segments[i-1]?.id
      return <tr key={i}><td>{r.name}</td>{(['kill','wipes','trash','downtime','total'] as const).map(k=><td key={k}>{clock(r[k])} / {match?clock(b[k]):'—'}</td>)}</tr>
    })}</tbody></table></div>
  </div>
}

export function RaidEfficiency({night,load,site}:{night:Night,load:(code:string)=>Promise<Night>,site:string}) {
  const r = useMemo(()=>efficiency(night),[night])
  const [skipLong,setSkipLong] = useState(true)
  const longCount = r.gaps.filter(g => g >= 600000).length
  const included = skipLong ? r.gaps.filter(g => g < 600000) : r.gaps
  const [target,setTarget] = useState(120)
  const [input,setInput] = useState('')
  const [code,setCode] = useState('')
  const [error,setError] = useState('')
  const compare = useQuery({queryKey:['pace',site,code],queryFn:()=>load(code),enabled:!!code,retry:false})
  if (!r.total || !r.combat) return <section className="review">No timed fights available for this report.</section>
  return <section className="review pace" aria-label="Raid efficiency">
    <div className="eyebrow">ENTIRE RAID</div>
    <h3>Raid efficiency</h3>
    <div className="pace-lead"><strong>{percent(r.combat,r.total)}</strong> in combat · {clock(r.combat)} of {clock(r.total)}</div>
    <Breakdown data={r}/>
    <p>Time outside logged fights includes travel, breaks and gaps in logging.
      {!r.trash && ' No trash fights were recorded. Unlogged trash may appear as downtime.'}</p>
    {r.overlap && <p>Overlapping fights count once in the raid total. Attempt times below are shown individually.</p>}
    <div className="pace-columns">
      <div><h4>Wipe attempts · {clock(r.wipes)}</h4>
        {r.rows.length ? <div className="review-scroll"><table><thead><tr><th>Boss</th><th>Wipes</th><th>Fighting</th><th>Avg. reset</th></tr></thead>
          <tbody>{r.rows.map((row,i)=><tr key={i}><td>{row.name}</td><td>{row.wipes}</td><td>{clock(row.time)}</td><td>{mean(row.gaps)}</td></tr>)}</tbody>
        </table></div> : <p>No recorded boss wipes.</p>}
      </div>
      <div className="pace-target"><h4>Reset time</h4>
        {r.gaps.length ? <>
          <p><strong>{mean(r.gaps)} average</strong> across {r.gaps.length} {r.gaps.length===1?'retry':'retries'} · {clock(r.resets)} total</p>
          <label>Target per reset <strong>{clock(target*1000)}</strong>
            <input type="range" min="30" max="600" step="15" value={target} aria-valuetext={clock(target*1000)} onChange={e=>setTarget(Number(e.target.value))}/></label>
          {longCount>0 && <label className="pace-break"><input type="checkbox" checked={skipLong}
            onChange={e=>setSkipLong(e.target.checked)}/> Exclude resets of 10+ minutes from savings ({longCount})</label>}
          <output>{clock(potential(included,target))} potential savings</output>
          <div className="pace-divider"/>
          <div className="pace-downtime">
            <div className="pace-downtime-item">
              <span className="pace-downtime-label">Target reset time</span>
              <strong>{clock(target*1000)}</strong>
            </div>
            <div className="pace-downtime-item">
              <span className="pace-downtime-label">Excluded breaks</span>
              <strong>{longCount}</strong>
            </div>
            <div className="pace-downtime-item">
              <span className="pace-downtime-label">Total resets</span>
              <strong>{r.gaps.length}</strong>
            </div>
          </div>
          <p>Only time above the target counts. Allow for planned breaks and strategy discussions.</p>
        </> : <p>No consecutive retries recorded.</p>}
        <p>A reset runs from a wipe to the next pull of the same boss, with no other fight in between.</p>
      </div>
    </div>
    <h4>Compare raid nights</h4>
    <form className="review-controls" onSubmit={e=>{
      e.preventDefault()
      const match = input.trim().match(/^(?:https?:\/\/(?:[\w-]+\.)?warcraftlogs\.com\/reports\/)?([a-zA-Z0-9]{16})(?:[/?#].*)?$/i)
      const next = match?.[1] ?? ''
      if (!next || next===night.code) {
        setError(next?'Choose a different report.':'Enter a Warcraft Logs report URL or 16-character code.')
        setCode('')
        return
      }
      setError('')
      if (next===code) void compare.refetch()
      setCode(next)
    }}>
      <input aria-label="Comparison report" placeholder="Previous report URL or code" value={input} onChange={e=>{setInput(e.target.value);setCode('');setError('')}} required/>
      <button disabled={compare.isFetching}>{compare.isFetching?'Loading…':'Compare nights'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {code && compare.isError && <p role="alert">Could not load that report. Check the code and access on {site}.</p>}
    {code && compare.data && <Comparison site={site} night={night} baseline={compare.data} current={r}/>}
  </section>
}
