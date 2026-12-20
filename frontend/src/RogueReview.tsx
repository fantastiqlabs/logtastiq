import { time } from './coverage'
import { rogue } from './rogue'
import { LogLink } from './LogLink'
import { type Props, useCastResources, SavedAssignments } from './CastResources'

export function RogueReview(props:Props) {
  const {data,id,fight,site,code,share,shares} = props
  const replay = useCastResources(props)
  const {finishers,poisons,combo} = rogue(data,id,fight.duration_ms,replay.data)
  const link = {site,code,fight:fight.fight_id,source:id}
  const costs = combo.filter(s => s.cost != null).length
  const partial = data.incomplete.includes('casts')
  const timestamp = (at:number,tab:'casts'|'debuffs'|'resources') =>
    <LogLink {...link} tab={tab} atMs={fight.start_time_ms+at} label={time(at)}/>
  return <div className="rogue-review">
    <h4>{fight.name} · {time(fight.duration_ms)} <LogLink {...link} tab="casts"/></h4>
    <h4>Combo points <LogLink {...link} tab="resources" label="Resource log"/></h4>
    {replay.data?.incomplete?.includes('casts') && <p>Partial resource history.</p>}
    {combo.length ? <details>
      <summary>Samples · {combo.length} · Recorded costs · {costs}</summary>
      {combo.map((s,i) => <p key={i}>{timestamp(s.at,'resources')} · {s.spell} · Points {s.amount ?? 'unknown'} · Cost {s.cost ?? 'unknown'}</p>)}
    </details> : <p>{replay.isFetching ? 'Loading combo points…' : 'Combo points unavailable. Casts alone cannot confirm spending.'}</p>}
    <h4>Finishers</h4>
    {partial && <p>Partial cast history.</p>}
    {finishers.length ? <details><summary>Recorded casts · {finishers.length} · First at {time(finishers[0][0])}</summary>
      {finishers.map(([at,,,,target,spell],i) => <p key={i}>{timestamp(at,'casts')} · {spell} · {target}</p>)}
    </details> : <p>No recognized finishers recorded.</p>}
    <p>{!partial && share != null && shares.length >= 3
      ? 'Eviscerate share of casts · '+share.toFixed(1)+'% vs '+(shares.reduce((a,b) => a+b,0)/shares.length).toFixed(1)+'% mean across '+shares.length+' same-spec and role samples with recorded Eviscerate casts.'
      : 'Eviscerate comparison requires cast shares and three matching role and spec samples.'}</p>
    <h4>Poison by target</h4>
    {data.incomplete.includes('effects') && <p>Partial debuff history.</p>}
    {poisons.length ? poisons.map(t => {
      const [,,,target,name,spell] = t.events[0]
      return <details key={t.key}>
        <summary>{spell} · {name} #{target} · {t.covered == null ? 'Coverage unavailable' : time(t.covered)+' observed'}</summary>
        {t.shared && <p>Multiple sources. Individual coverage cannot be isolated.</p>}
        {t.events.map(([at,kind],i) => <p key={i}>{timestamp(at,'debuffs')} · {kind}</p>)}
      </details>
    }) : <p>No recognized poison debuffs recorded.</p>}
    <p>Only paired applications and removals count. Debuffs cannot confirm weapon coatings.</p>
    <SavedAssignments {...props}/>
  </div>
}
