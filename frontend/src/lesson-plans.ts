import { foreverEncounters } from './forever.ts'
import type { Role } from './preparation'

type Lesson = { name: string; steps: string[]; jobs: Record<Role,string> }
function lesson(name: string, steps: string[], tank: string, healer: string, melee: string, ranged: string): Lesson {
  return { name, steps, jobs: { Tank: tank, Healer: healer, Melee: melee, Ranged: ranged } }
}

export const lessons: Record<string, Lesson> = {
  ...Object.fromEntries(foreverEncounters.map(entry => [entry.key, entry.lesson])),
  magtheridon: lesson('Magtheridon', ['Control Channelers', 'Rotate five cube users for Blast Nova', 'Prepare for debris at 30%'],
    'Mark each Channeler and assign the boss pickup.', 'Cover separated tanks, then plan raid healing for debris.',
    'Set a Dark Mending kick order and name a backup.', 'Check your cube route and backup. Switch to the called Channeler.'),
  gruul: lesson('Gruul', ['Establish two threat leads', 'Spread after Ground Slam', 'Plan mitigation for late Growth stacks'],
    'Keep the off-tank second on threat for Hurtful Strike.', 'Assign separate coverage for the active tank and Hurtful Strike.',
    'Choose a spread direction before Ground Slam. Leave Cave In quickly.', 'Spread around the room and save a clear escape lane for Shatter.'),
  "kael'thas": lesson('Kael’thas', ['Handle the advisors', 'Control weapons and returning advisors', 'Break Shock Barrier before Pyroblast', 'Track phoenixes and eggs'],
    'Mark pickup positions for returning advisors and plan a Pyroblast backup.', 'Keep assigned tanks in range during advisor transitions.',
    'Call the first kick as Shock Barrier breaks.', 'Plan target switches between the barrier, phoenixes and eggs.'),
  'prince malchezaar': lesson('Prince Malchezaar', ['Set a safe tank position', 'Move for Enfeeble and Shadow Nova', 'Reposition as Infernals land'],
    'Agree on a clear route when an Infernal blocks the tank spot.', 'Plan tank coverage before repositioning around Infernals.',
    'Find the nearest safe exit before Enfeeble.', 'Stay outside Shadow Nova with a clear path around Hellfire.'),
  'rage winterchill': lesson('Rage Winterchill', ['Finish the waves', 'Cover Icebolt targets', 'Leave Death and Decay'],
    'Call the movement direction when ground damage reaches the boss.', 'Assign a quick heal to stunned Icebolt targets.',
    'Move out of Death and Decay before resuming attacks.', 'Spread and identify who can help rooted players.'),
  anetheron: lesson('Anetheron', ['Spread for Carrion Swarm', 'Pick up the Infernal', 'Restore healer coverage'],
    'Assign a dedicated Infernal pickup spot.', 'Spread to protect healing coverage and name a backup for Sleep.',
    'Stay clear of the Infernal aura and maintain assigned healing reduction.', 'Spread to reduce Carrion Swarm overlap and switch to the Infernal on call.'),
  "kaz'rogal": lesson('Kaz’rogal', ['Face the boss away', 'Track Mark drains', 'Separate before running dry'],
    'Keep the frontal cleave away from unassigned players.', 'Plan mana recovery ahead of Mark and stay outside War Stomp.',
    'Avoid the frontal arc and plan around the stun.', 'Watch your mana before Mark and move away if a detonation is likely.'),
  azgalor: lesson('Azgalor', ['Spread for Rain of Fire', 'Cover the silence', 'Route Doom targets to add pickup'],
    'Mark the Doomguard pickup and name the off-tank.', 'Prepare tank healing before Howl interrupts casting.',
    'Move immediately out of Rain of Fire and follow the assigned Doom route.', 'Leave space between groups and know where the add tank is.'),
  archimonde: lesson('Archimonde', ['Check Tears of the Goddess', 'Plan fear protection', 'Avoid Doomfire and recover from Air Burst'],
    'Keep melee contact and plan for fear.', 'Assign Grip of the Legion decurses and coverage after Air Burst.',
    'Keep a clear route away from Doomfire and check your Tears keybind.', 'Space out for Air Burst and plan an escape lane before Fear.'),
  ragnaros: lesson('Ragnaros', ['Position for knockbacks', 'Control Sons of Flame', 'Re-establish melee contact'],
    'Mark where to return after Wrath of Ragnaros.', 'Plan tank coverage after knockbacks and during the add wave.',
    'Coordinate the return to melee after knockback.', 'Spread for Lava Burst and agree on add control targets.'),
  'classic onyxia': lesson('Onyxia', ['Ground positioning', 'Track Deep Breath in the air', 'Manage fear and whelps after landing'],
    'Keep your back to the wall and prepare to regain threat on landing.', 'Plan fear coverage and protect the tank on landing.',
    'Attack from the side, clear of the frontal cone and tail.', 'Track her facing in the air and move out of the breath path.'),
  nefarian: lesson('Nefarian', ['Control the doors', 'Handle class calls and Shadowflame', 'Control revived adds at 20%'],
    'Face the dragon away and confirm fear coverage.', 'Name backup healers for disruptive class calls.',
    'Check cloak and class call responses. Avoid the tail.', 'Plan area damage for revived adds and verify cloak requirements.'),
  magmadar: lesson('Magmadar', ['Assign Frenzy coverage', 'Plan for Panic', 'Move out of Lava Bomb'],
    'Call a defensive if Frenzy stays up.', 'Keep a healer available for the tank through Panic.',
    'Move from fire and return after fear without crossing hazards.', 'Assign Tranq Shot order and a backup hunter. Spread for Lava Bomb.'),
}
