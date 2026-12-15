export type ReplayHit = { offset: number; kind: 'damage' | 'heal'; ability: string; source: string; amount: number | null }
type Id = number | string
export type Pull = { id: number; boss: string; kill: boolean | null; roster: { id: Id; name: string }[] }
export type RaidDeath = {
  id: Id; player: string; ability: string; fight: string; time: number
  elapsed: number; pull?: number | null; replay?: ReplayHit[]; replayUrl?: string
}

export function reviewPulls(pulls: Pull[], deaths: RaidDeath[]) {
  const players = new Map<Id, { name: string; pulls: number; survived: number; first: number; early: number; deaths: number }>()
  const openings = new Map<string, number>()
  const attempts = pulls.map(pull => {
    const rows = deaths.filter(d => d.pull === pull.id).sort((a, b) => a.time - b.time)
    const first = rows[0]
    if (first && pull.kill === false) openings.set(first.ability, (openings.get(first.ability) ?? 0) + 1)
    const roster = new Map(pull.roster.map(p => [p.id, p.name]))
    for (const d of rows) roster.set(d.id, d.player)
    for (const [id, name] of roster) {
      const score = players.get(id) ?? { name, pulls: 0, survived: 0, first: 0, early: 0, deaths: 0 }
      const index = rows.findIndex(d => d.id === id)
      score.pulls++
      if (index === -1) score.survived++
      if (index === 0) score.first++
      if (index >= 0 && index < 3) score.early++
      score.deaths += rows.filter(d => d.id === id).length
      players.set(id, score)
    }
    return { ...pull, rows, first }
  })
  return {
    attempts,
    openings: [...openings].sort((a, b) => b[1] - a[1]),
    players: [...players.values()].sort((a, b) =>
      b.survived / b.pulls - a.survived / a.pulls || b.pulls - a.pulls || a.name.localeCompare(b.name)),
  }
}

export type DeathOrder = 'first' | 'last' | 'az' | 'za'
export function orderDeaths(rows: RaidDeath[], order: DeathOrder) {
  return [...rows].sort((a,b) => {
    const time = a.elapsed - b.elapsed
    if (order === 'first') return time
    if (order === 'last') return -time
    const name = a.ability.localeCompare(b.ability, undefined, { sensitivity: 'base' })
    return (order === 'az' ? name : -name) || time
  })
}
