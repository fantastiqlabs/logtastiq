import type { Review } from './coverage'

type Sample = {id:string; at:number; mana:number|null}
export type ManaReplay = {samples?:Sample[]; incomplete:string[]}
const burst = new Set(['Arcane Power','Presence of Mind','Icy Veins','Combustion','Cold Snap'])
const recovery = new Set(['Evocation','Restore Mana','Replenish Mana','Dark Rune','Demonic Rune'])

export function mage(data:Review, id:string, duration:number, replay?:ManaReplay) {
  const valid = (at:number) => Number.isFinite(at) && at >= 0 && at <= duration
  const partial = data.incomplete.includes('casts')
  const buffGap = data.incomplete.includes('buffs')
  const events = data.players.some(p => p.id === id && p.className === 'Mage')
    ? data.events.filter(e => valid(e[0])).sort((a,b) => a[0]-b[0]) : []
  const casts = events.filter(e => e[1] === 'cast' && e[2] === id)
  const spells = new Map<string,number[]>()
  for (const [at,,,,,spell] of casts) {
    const times = spells.get(spell) ?? []
    times.push(at)
    spells.set(spell,times)
  }
  const mix = Array.from(spells,([spell,times]) => ({spell,times})).sort((a,b) => b.times.length-a.times.length)
  // At zero the stream also includes pull-start aura snapshots without an application time.
  const gains = events.filter(e => e[0] > 0 && e[1] === 'gain' && e[3] === id && ['Bloodlust','Heroism'].includes(e[5]))
  const cooldowns = casts.filter(e => burst.has(e[5])).map(([at,,,,,spell]) => {
    const nearest = partial || buffGap ? undefined : gains.reduce<typeof gains[number]|undefined>(
      (best,g) => !best || Math.abs(g[0]-at) < Math.abs(best[0]-at) ? g : best, undefined)
    return {at,spell,nearest,offset:nearest ? at-nearest[0] : null}
  })
  const mana = (replay?.samples ?? []).filter((s):s is Sample & {mana:number} =>
    s.id === id && valid(s.at) && typeof s.mana === 'number' && s.mana >= 0 && s.mana <= 100
    && data.players.some(p => p.id === id && p.className === 'Mage')).sort((a,b) => a.at-b.at)
  const restores = casts.filter(e => recovery.has(e[5]))
  return {partial,buffGap,mix,count:casts.length,cooldowns,mana,restores}
}
