const hyjal: Record<string, number> = {
  'Bandalar, Summit Guardian': 3337, 'Old Gloomlurker': 3338, 'Time-Lost Battalion': 3339,
  'Sylvestris Dusksong': 3340, 'Anara Chillwind': 3341, 'Elder Minderel': 3342, 'Tracker Stillwind': 3343,
  'Ancient of Decay': 3344, 'Gharalis the Abyssal': 3345, 'Kathris the Haunted': 3346,
  'Council of Thorns': 3347, 'Nythus the Dreambound': 3348, 'The Wild King': 3349,
}
export const additional: [number, string, ...string[]][] = [
  [251084, 'Onyxia', 'Flame Breath', 'Tail Sweep', 'Lava Eruption'],
  [3491, 'Chillhowl', 'Blizzard', 'Stalagmite Upheaval', 'Rime Slam'],
  [3486, 'Elder Tangleclaw', 'Flame Nova', 'Chain Lightning', 'Crushing Waters'],
  [3489, 'Khalith the Dreadspinner', 'Ruinous Blight', 'Dreadful Pierce'],
  [3483, 'Well of Sorrow', 'Power Overwhelming', 'Merciless Flood', 'Hydraulic Press'],
  [3484, 'Amethrax', 'Geode Pulse', 'Unstable Amethyst', 'Crystal Breaker'],
  [3487, "Del'lynar Songwood", 'Arcane Orb', 'Runic Tempest', 'Arcane Cascade'],
  [3485, 'Ravus and Darlissa', 'Passion Nova', 'Rake', 'Ravish'],
  [3490, 'Sonya Darkhallow'],
  [3488, 'Umbrinoth'],
]
export const foreverRaids = [
  ...Object.entries(hyjal).map(([name,id]) => ({ id, name, size:20, raid:'Hyjal Summit' })),
  ...additional.map(([id,name]) => id === 251084 ? { id,name,size:40,raid:'Onyxia' } : { id,name,size:10,raid:'Barrow Deeps' }),
]
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export function foreverFight(name: string) {
  const key = normalize(name)
  return foreverRaids.find(f => normalize(f.name) === key || (key === 'bandalar' && f.id === 3337))
}
