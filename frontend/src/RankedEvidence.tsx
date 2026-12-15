import { raidSamples } from './raid-samples'
import { foreverFight } from './forever-raids'
import { useState } from 'react'
import kills from './forever-kills.json'

const items = [
  ['spell','Major Spellblasting Potion','Cast'],
  ['frenzy','Major Frenzy Potion','Cast'],
  ['arcane','Greater Arcane Elixir','Pull buff'],
  ['mongoose','Elixir of the Mongoose','Pull buff'],
] as const

export function RankedEvidence({ raid }: { raid?: string }) {
  const group = raid === 'Onyxia' || raid === 'Barrow Deeps' ? raid : 'Hyjal Summit'
  const samples = group === 'Hyjal Summit' ? kills.map(k => ({...k, size:20})) : raidSamples.filter(k => foreverFight(k.boss)?.raid === group)
  const [boss,setBoss] = useState('')
  const rows = samples.filter(k => !boss || k.boss === boss)
  return <details className="lesson-abilities">
    <summary>What fast Forever groups used · {samples.length} {group} {samples.length === 1 ? 'kill' : 'kills'}</summary>
    <p>Snapshot from December 15, 2026. Public Warcraft Logs speed rankings. {group === 'Hyjal Summit' ? 'Five kills per sampled boss.' : 'One kill per sampled boss. This small sample may be atypical.'} Speed groups may choose different cooldowns from progression groups.</p>
    <div className="review-controls">
      <select aria-label="Ranked encounter" value={boss} onChange={e => setBoss(e.target.value)}>
        <option value="">All sampled encounters</option>
        {[...new Set(samples.map(k => k.boss))].map(name => <option key={name}>{name}</option>)}
      </select>
    </div>
    <div className="review-scroll"><table>
      <thead><tr><th>Item</th><th>Evidence</th><th>Kills with item</th><th>Player appearances</th></tr></thead>
      <tbody>{items.map(([field,name,kind]) => <tr key={field}>
        <td>{name}</td><td>{kind}</td><td>{rows.filter(k => k[field]>0).length}/{rows.length}</td>
        <td>{rows.reduce((n,k) => n+k[field],0)}/{rows.reduce((n,k) => n+k.size,0)}</td>
      </tr>)}</tbody>
    </table></div>
    <p>Each player counts once per item per kill. Only exact cast names and pull-start buffs count. Missing records are possible. These figures describe usage and cannot establish a DPS gain.</p>
    <details><summary>View source fights</summary>
      {rows.map(k => <p key={k.report+k.fight}><a href={`https://forever.warcraftlogs.com/reports/${k.report}#fight=${k.fight}`} target="_blank" rel="noreferrer">{k.boss} · speed rank {k.rank} ↗</a></p>)}
    </details>
  </details>
}
