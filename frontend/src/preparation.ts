import type { Incoming } from './mechanics'

export const roles = ['Tank', 'Healer', 'Melee', 'Ranged'] as const
export type Role = typeof roles[number]
export type Era = 'Forever' | 'Classic' | 'TBC'
export type Style = 'Physical' | 'Spell' | 'Warrior'

const schools = ['Physical', 'Holy', 'Fire', 'Nature', 'Frost', 'Shadow', 'Arcane']
const protectable = new Set(schools.slice(2))

export function schoolName(raw: string) {
  const label = raw.trim().toLowerCase()
  const known = schools.find(name => name.toLowerCase() === label)
  if (known) return known
  if (/^(?:0x[0-9a-f]+|\d+)$/.test(label)) {
    const mask = Number(label)
    const exact = schools.find((_, i) => mask === 2 ** i)
    if (exact) return exact
    if (mask > 0 && mask <= 127) return 'Mixed'
  }
  return /[+/]/.test(label) ? 'Mixed' : 'Unknown'
}

export function exposure(rows: Incoming[]) {
  const totals = new Map<string, number>()
  let total = 0
  for (const row of rows) {
    if (!(row.amount > 0)) continue
    const school = schoolName(row.school)
    totals.set(school, (totals.get(school) ?? 0) + row.amount)
    total += row.amount
  }
  const breakdown = [...totals].sort((a,b) => b[1]-a[1]).map(([school, amount]) => ({
    school, amount, share: amount / total,
  }))
  return {
    total, breakdown,
    candidates: breakdown.filter(r => protectable.has(r.school) && r.amount >= 2000 && r.share >= .25),
  }
}

export function loadout(era: Era, role: Role, style: Style) {
  if (era === 'Forever') {
    if (role === 'Healer') return ['Major Mana Potion', 'Greater Mageblood Elixir', 'Plan a mana refill for long pulls. If mana is stable, consider a Major Mender’s Potion for a healing burst instead.']
    if (role === 'Tank') return ['Greater Stoneshield Potion', 'Elixir of the Phalanx', 'Use the armor potion for heavy physical swings. Check whether the next danger is magical before using it.']
    if (style === 'Spell') return ['Major Spellblasting Potion', 'Greater Arcane Elixir', 'Choose a burst window with room to cast. If mana limits your uptime, consider a Major Mana Potion instead.']
    if (style === 'Warrior') return ['Mighty Rage Potion', 'Elixir of the Mongoose', 'Pair the strength boost with your offensive cooldowns while you have room for extra rage.']
    return ['Major Frenzy Potion', 'Elixir of the Mongoose', 'Use an uninterrupted attack window. For a mana-limited hunter, compare this burst with the uptime a mana potion could buy.']
  }
  if (role === 'Healer') return era === 'TBC'
    ? ['Super Mana Potion', 'Elixir of Healing Power', 'Recover mana before sustained raid damage. The elixir improves healing throughout the pull.']
    : ['Major Mana Potion', 'Elixir of Greater Intellect', 'Increase your starting mana pool and save the potion for a long healing stretch.']
  if (role === 'Tank') return era === 'TBC'
    ? ['Ironshield Potion', 'Elixir of Major Defense', 'Both improve armor. Plan the potion for heavy physical swings, especially late in a pull.']
    : ['Greater Stoneshield Potion', 'Elixir of Superior Defense', 'Use armor for physical pressure. Check the damage schools before committing the potion cooldown.']
  if (style === 'Spell') return era === 'TBC'
    ? ['Destruction Potion', "Adept’s Elixir", 'Line up spell damage and crit with a burst window when you can stand still and cast.']
    : ['Major Mana Potion', 'Greater Arcane Elixir', 'Boost spell damage before the pull. Use the potion to keep casting on longer attempts.']
  if (era === 'TBC') return ['Haste Potion', 'Elixir of Major Agility', 'Pair extra attack speed with a cooldown window when you can keep attacking. Agility is especially useful for agility-based builds.']
  return style === 'Warrior'
    ? ['Mighty Rage Potion', 'Elixir of the Mongoose', 'Use the strength and rage boost during a burst window. Avoid spending it near your rage cap.']
    : ['Major Healing Potion', 'Elixir of the Mongoose', 'Boost agility and critical strikes before the pull. Keep a heal available for unexpected damage.']
}
