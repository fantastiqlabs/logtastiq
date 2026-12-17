import { ArrowUpRight, Flame, Mountain, Trees, BookOpen } from 'lucide-react'
import { useRef } from 'react'
import { RankedEvidence } from './RankedEvidence'
import { useState } from 'react'
import { BOSS_GUIDES, bossGuideFor, type BossGuide } from './boss-guides'
import { lessons } from './lesson-plans'
import { exposure, loadout, roles, type Era, type Role, type Style } from './preparation'
import type { CastOutcome, Incoming } from './mechanics'

function PackingList({ role, era, rows }: { role: Role; era: Era; rows?: Incoming[] }) {
  const [melee, setMelee] = useState<Style>('Physical')
  const [ranged, setRanged] = useState<Style>('Spell')
  const [potion, elixir, timing] = loadout(era, role, role === 'Melee' ? melee : ranged)
  const { candidates, breakdown, total } = exposure(rows ?? [])
  return <section>
    <h4>Bring next pull</h4>
    <div className="review-controls">
      {role === 'Melee' && <label>Build <select aria-label="Build" value={melee} onChange={e => setMelee(e.target.value as Style)}>
        <option value="Physical">Physical DPS</option><option value="Warrior">DPS warrior</option>
      </select></label>}
      {role === 'Ranged' && <label>Build <select aria-label="Build" value={ranged} onChange={e => setRanged(e.target.value as Style)}>
        <option value="Spell">Spell DPS</option><option value="Physical">Physical ranged</option>
      </select></label>}
    </div>
    <div className="review-stats loadout">
      <div><small>Potion</small><strong>{potion}</strong></div>
      <div><small>Elixir</small><strong>{elixir}</strong></div>
    </div>
    <p>{timing} {era === 'Forever' && 'One flask can accompany your elixirs. Avoid doubling up on the same stat.'} {era === 'TBC' && 'If you use a flask, skip the elixir.'} Check your build, raid rules and available recipes.</p>
    {rows && total > 0 && <>
      <h4>Damage taken this pull · {total.toLocaleString()}</h4>
      {breakdown.map(item => <div className="school-row" key={item.school}>
        <span>{item.school}</span><meter min={0} max={total} value={item.amount} />
        <b>{item.amount.toLocaleString()} · {Math.round(item.share * 100)}%</b>
      </div>)}
      {candidates.map(item => <p className="lesson-callout" key={item.school}>
        <b>Consider a {era === 'TBC' ? 'Major' : 'Greater'} {item.school} Protection Potion.</b> {item.school} accounted for {Math.round(item.share * 100)}% of this player’s incoming damage. If that burst is expected again, reserve the potion cooldown for protection instead of {potion}. Review positioning first.
      </p>)}
      {!candidates.length && <p>No single tracked school meets the protection threshold.</p>}
      <p>Protection suggestions require at least 2,000 damage and 25% of the player’s total from Fire, Frost, Shadow, Nature or Arcane. Mixed and unknown damage only count toward the total. Choose one potion per cooldown.</p>
    </>}
    <p>Role suggestions assume no particular gear, inventory or current buffs. Use the potion and elixir appropriate to your game version. <a href={era === 'Forever' ? 'https://www.wowhead.com/forever/news/how-consumables-stack-in-wow-forever-384115' : era === 'TBC' ? 'https://www.wowhead.com/tbc/guide/raid-consumables-flasks-elixirs-potions-wow-burning-crusade-classic' : 'https://www.icy-veins.com/wow-classic/classic-alchemy-profession-guide'} target="_blank" rel="noreferrer">Consumable reference ↗</a></p>
  </section>
}

function Lesson({ guide, rows, casts, fight, forever }: { forever?: boolean; guide?: BossGuide; rows?: Incoming[]; casts?: CastOutcome[]; fight: string }) {
  const [role, setRole] = useState<Role>('Ranged')
  const [era, setEra] = useState<Era>(forever ? 'Forever' : guide?.era ?? 'TBC')
  const [selected, setSelected] = useState('')
  const [done, setDone] = useState<string[]>([])
  const lesson = guide && lessons[guide.aliases[0]]
  const people = new Map(rows?.map(r => [String(r.playerId), r.player]))
  const player = people.has(selected) ? selected : people.keys().next().value
  const hits = rows?.filter(row => String(row.playerId) === player)
  const abilities = new Map<string, { ability: string; amount: number; hits: number }>()
  for (const hit of hits ?? []) {
    const row = abilities.get(hit.ability) ?? { ability: hit.ability, amount: 0, hits: 0 }
    row.amount += hit.amount
    row.hits += hit.hits
    abilities.set(hit.ability, row)
  }
  const largest = [...abilities.values()].sort((a,b) => b.amount - a.amount)[0]
  const tasks = ['Confirm your assignment and backup.', 'Check consumables and keybinds.', 'Agree on the next movement or cooldown call.']
  return <>
    <h4>{lesson?.name ?? fight} {guide && '· ' + guide.raid}</h4>
    <p>{guide?.summary ?? 'No dedicated guide yet. You can still review your incoming damage and prepare for your role.'}</p>
    {lesson && <ol className="lesson-steps">{lesson.steps.map(step => <li key={step}>{step}</li>)}</ol>}
    <div className="review-controls">
      {people.size > 0 && <label>Player <select aria-label="Player" value={player} onChange={e => {setSelected(e.target.value); setDone([])}}>
        {[...people].sort((a,b) => a[1].localeCompare(b[1])).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>}
      <label>Role <select aria-label="Role" value={role} onChange={e => {setRole(e.target.value as Role); setDone([])}}>
        {roles.map(r => <option key={r}>{r}</option>)}
      </select></label>
      <label>Loadout <select aria-label="Loadout" value={era} onChange={e => setEra(e.target.value as Era)}>
        <option value="Forever">WoW Forever</option><option>Classic</option><option>TBC</option>
      </select></label>
    </div>
    <p className="lesson-callout"><b>{role}</b> · {lesson?.jobs[role] ?? ({
      Tank:'Agree on threat handoffs and defensive timings.', Healer:'Assign tank and raid coverage for damage spikes.',
      Melee:'Confirm your interrupt order and a safe exit route.', Ranged:'Check target priorities and plan where to move.',
    })[role]}</p>
    {largest && <p>Largest incoming ability for {player && people.get(player)} · <b>{largest.ability}</b> · {largest.amount.toLocaleString()} damage across {largest.hits} {largest.hits === 1 ? 'hit' : 'hits or ticks'}.</p>}
    {guide && <details className="lesson-abilities"><summary>Ability guide {casts && 'and pull evidence'}</summary>
      {guide.abilities.map(a => {
        const names = a.name.toLowerCase().split(' / ')
        const matching = casts?.filter(c => names.includes(c.ability.toLowerCase())) ?? []
        const damage = hits?.filter(h => names.includes(h.ability.toLowerCase())).reduce((sum, h) => sum + h.amount,0)
        return <div key={a.name}><b>{a.name}</b><p>{a.summary}</p>
          {!!matching.length && <p>{matching.filter(c=>c.status==='completed').length} completions · {matching.filter(c=>c.status==='interrupted').length} recorded stops</p>}
          {!!damage && <p>{people.get(player!)} took {damage.toLocaleString()} damage.</p>}
        </div>
      })}
      <a href={guide.source} target="_blank" rel="noreferrer">Encounter source ↗</a>
    </details>}
    <PackingList role={role} era={era} rows={hits} />
    {era === 'Forever' && <RankedEvidence key={fight} raid={guide?.raid} />}
    <h4>Ready check · {done.length}/{tasks.length}</h4>
    {tasks.map(task => <label className="lesson-task" key={task}><input type="checkbox" checked={done.includes(task)}
      onChange={e => setDone(e.target.checked ? [...done,task] : done.filter(t => t !== task))} /> {task}</label>)}
  </>
}

export function LearningLibrary({modern=false}:{modern?:boolean}) {
  const library = useRef<HTMLDetailsElement>(null)
  const [index,setIndex] = useState(0)
  const [raid,setRaid] = useState('')
  const guide = BOSS_GUIDES[index]
  return <>
    {modern && <section className="guide-shortcuts" aria-label="Forever raid guides">
      <h2><BookOpen aria-hidden="true" size={20}/> Learning Center</h2><p>Prepare without a log</p>
      <div>{([
        ['Onyxia','Up to 40 players',Flame],['Barrow Deeps','10 players',Trees],['Hyjal Summit','20 players',Mountain],
      ] as const).map(([name,size,Icon])=><button key={name} onClick={()=>{
        setRaid(name)
        setIndex(BOSS_GUIDES.findIndex(g=>g.era==='Forever' && g.raid===name))
        if(library.current){
          library.current.open=true
          library.current.querySelector('select')?.focus({preventScroll:true})
          library.current.scrollIntoView({block:'start'})
        }
      }}><Icon aria-hidden="true" size={24}/><span><strong>{name}</strong><small>{size} · {BOSS_GUIDES.filter(g=>g.era==='Forever' && g.raid===name).length} {name==='Onyxia'?'boss':'bosses'}</small></span><ArrowUpRight aria-hidden="true" size={16}/></button>)}</div>
    </section>}
    <details className="review learning" ref={library}>
    <summary>{modern?'Browse all encounters and versions':'Learning Center · Prepare without a log'}</summary>
    <div className="review-controls">
      <label>Raid <select aria-label="Raid" value={raid} onChange={e => {
        const value = e.target.value
        setRaid(value)
        setIndex(BOSS_GUIDES.findIndex(g => !value || g.raid === value && g.era === 'Forever'))
      }}>
        <option value="">All raids and versions</option>
        {['Onyxia', 'Barrow Deeps', 'Hyjal Summit'].map(name => <option key={name} value={name}>{name} · {name === "Onyxia" ? "up to 40" : name === "Barrow Deeps" ? "10" : "20"} players</option>)}
      </select></label>
      <label>Encounter <select aria-label="Encounter" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {BOSS_GUIDES.map((g,i) => (!raid || g.raid === raid && g.era === 'Forever') && <option key={i} value={i}>{g.era} · {g.raid} · {lessons[g.aliases[0]]?.name ?? g.aliases[0]}</option>)}
    </select></label></div>
    <Lesson key={index} guide={guide} fight={guide.aliases[0]} />
  </details></>
}

export function PullLesson({ forever, fight, rows, casts }: { forever: boolean; fight: string; rows?: Incoming[]; casts: CastOutcome[] }) {
  return <Lesson forever={forever} fight={fight} guide={bossGuideFor(fight, forever)} rows={rows} casts={casts} />
}
