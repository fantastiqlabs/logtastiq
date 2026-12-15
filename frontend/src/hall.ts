import type { Pull, RaidDeath } from './survival'

type HallFilters = {
  boss?: string
  wipesOnly?: boolean
  beforeCollapse?: boolean
  limit?: number
  ability?: string
}

type HallScore = {
  id: RaidDeath['id']
  name: string
  first: number
  early: number
  deaths: number
  pulls: number
  abilities: string[]
  events: RaidDeath[]
}

// A cluster is a proxy for a possible collapse. Keep the third distinct death
// and hide subsequent events only on attempts explicitly recorded as wipes.
function collapseLimit(rows: RaidDeath[]) {
  const recent = new Map<RaidDeath['id'], number>()
  for (const [index, row] of rows.entries()) {
    for (const [id, time] of recent) {
      if (row.time - time > 10_000) recent.delete(id)
    }
    recent.set(row.id, row.time)
    if (recent.size === 3) return index + 1
  }
  return rows.length
}

export function hallScores(pulls: Pull[], rows: RaidDeath[], filters: HallFilters = {}) {
  const selected = pulls.filter(pull =>
    (!filters.boss || pull.boss === filters.boss) && (!filters.wipesOnly || pull.kill === false))
  const grouped = new Map(selected.map(pull => [pull.id, [] as RaidDeath[]]))
  for (const row of rows) {
    if (row.pull != null) grouped.get(row.pull)?.push(row)
  }

  const players = new Map<RaidDeath['id'], HallScore>()
  const abilities = new Set<string>()
  let excluded = 0
  for (const pull of selected) {
    const deaths = grouped.get(pull.id)!
    for (const row of deaths) abilities.add(row.ability)
    deaths.sort((a, b) => a.time - b.time)
    const cutoff = filters.beforeCollapse && pull.kill === false ? collapseLimit(deaths) : deaths.length
    excluded += deaths.length - cutoff
    const matched = new Set<RaidDeath['id']>()
    for (const [index, row] of deaths.entries()) {
      if (index >= cutoff || (filters.limit && index >= filters.limit)) break
      // Filtering abilities must never promote a later death to first.
      if (filters.ability && row.ability !== filters.ability) continue
      const score: HallScore = players.get(row.id) ?? {
        id: row.id, name: row.player, first: 0, early: 0, deaths: 0, pulls: 0, abilities: [], events: [],
      }
      if (!matched.has(row.id)) {
        score.pulls++
        if (index === 0) score.first++
        if (index < 3) score.early++
        matched.add(row.id)
      }
      score.deaths++
      if (!score.abilities.includes(row.ability)) score.abilities.push(row.ability)
      score.events.push(row)
      players.set(row.id, score)
    }
  }
  const scores = [...players.values()].sort((a, b) =>
    b.deaths - a.deaths || b.first - a.first || b.early - a.early || a.name.localeCompare(b.name))
  return { scores, abilities: [...abilities].sort((a, b) => a.localeCompare(b)), pullCount: selected.length, excluded }
}
