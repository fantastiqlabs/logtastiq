export type Incoming = {
  playerId: string | number; player: string; school: string; ability: string; amount: number; hits: number
}
export type CastOutcome = {
  ability: string; source: string; status: 'completed' | 'interrupted' | 'unknown'; interrupted_by?: string; timeMs: number
}

// Only classify exact names on their corresponding encounter. Cleaves and
// assigned soaks are intentionally excluded from the ground effect list.
const ground = new Map([
  ['time-lost battalion', ['fel fire']],
  ['sylvestris dusksong', ['rain of arrows']],
  ['gharalis the abyssal', ['boiling water']],
  ['anara chillwind', ['collapsing star']],
  ['council of thorns', ['hurricane']],
  ['gruul', ['cave in']],
  ["kael'thas", ['flamestrike']],
  ['prince malchezaar', ['hellfire']],
  ['rage winterchill', ['death and decay']],
  ['azgalor', ['rain of fire']],
  ['archimonde', ['doomfire']],
  ['magmadar', ['lava bomb']],
])
export function groundDamage(boss: string, rows: Incoming[]) {
  const names = ground.get(boss.toLowerCase()) ?? []
  return rows.filter(row => names.includes(row.ability.trim().toLowerCase()) && row.amount > 0)
}

function reviewKick(boss: string, cast: CastOutcome) {
  const spell = cast.ability.toLowerCase()
  if (boss === 'magtheridon') return /channeler/i.test(cast.source) && ['dark mending', 'shadow bolt volley'].includes(spell)
  if (boss === "kael'thas") return /kael/i.test(cast.source) && ['fireball','pyroblast'].includes(spell)
  return /illidari council/i.test(boss) && /malande/i.test(cast.source) && spell === 'heal'
}

export function interruptReview(boss: string, casts: CastOutcome[]) {
  const groups = new Map<string, { ability: string; source: string; stopped: number; completed: number; players: string[]; times: number[] }>()
  for (const cast of casts) {
    if (cast.status === 'unknown' || (cast.status !== 'interrupted' && !reviewKick(boss.toLowerCase(), cast))) continue
    const key = JSON.stringify([cast.source,cast.ability])
    const group = groups.get(key) ?? { ability: cast.ability, source: cast.source, stopped: 0, completed: 0, players: [], times: [] }
    if (cast.status === 'completed') {
      group.completed++
      group.times.push(cast.timeMs)
    } else {
      group.stopped++
      if (cast.interrupted_by && !group.players.includes(cast.interrupted_by)) group.players.push(cast.interrupted_by)
    }
    groups.set(key,group)
  }
  return [...groups.values()].sort((a,b) => b.completed - a.completed || b.stopped - a.stopped)
}
