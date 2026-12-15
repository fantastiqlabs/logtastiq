import { additional, foreverFight } from './forever-raids.ts'
import { raidSamples } from './raid-samples.ts'
import type { BossGuide } from './boss-guides'
import type { Role } from './preparation'

type Ability = [name: string, danger: 'position' | 'tank' | 'raid', summary: string]
function encounter(name: string, summary: string, abilities: Ability[], jobs: Record<Role,string>) {
  const key = name.toLowerCase()
  const guide: BossGuide = {
    aliases: [key], era: 'Forever', raid: 'Hyjal Summit', summary,
    health: 'Varies by tuning', healthNote: 'Check your current report for the encounter version.',
    source: 'https://www.icy-veins.com/wow-forever/' + key.replace(/ /g, '-') + '-boss-guide',
    abilities: abilities.map(([name,danger,summary]) => ({ name,danger,summary })),
  }
  return { key, guide, lesson: { name, steps: abilities.map(([spell]) => spell), jobs } }
}

export const foreverEncounters = [
  encounter('Bandalar', 'Keep the front clear and plan how to handle reflected damage and roots.', [
    ['Wild Slash','tank','Face the Nature cone away from the raid.'],
    ['Thorns Aura','raid','Watch melee health during reflected damage.'],
    ["Heaven\'s Wrath",'position','Leave space around the marked player before the burst.'],
  ], { Tank:'Set a facing marker for Wild Slash.', Healer:'Cover melee during Thorns Aura and call rooted targets.', Melee:'Attack from behind and watch for reflected damage.', Ranged:'Reserve space for the marked player to move away.' }),
  encounter('Ancient of Decay', 'Watch for overlapping Nature damage and reduced healing.', [
    ['Rotting Breath','tank','Plan mitigation for the healing penalty.'],
    ['Mycosis','raid','Monitor sustained spore damage.'],
    ['Spore Explosion','position','Clear the fungi before they explode.'],
  ], { Tank:'Call the healing debuff before taking another hit.', Healer:'Track Mycosis and healing reduction separately.', Melee:'Identify a path away from fungi.', Ranged:'Give marked players a clear route out.' }),
  encounter('Time-Lost Battalion', 'Call target switches and preserve movement through overlapping enemy attacks.', [
    ['Fel Fire','position','Step out of lingering fire.'],
    ['Crush Armor','tank','Check incoming melee pressure after the armor loss.'],
    ['Polymorph','raid','Call out unavailable healers or tanks.'],
  ], { Tank:'Assign pickups and watch armor loss.', Healer:'Arrange backup coverage for Polymorph.', Melee:'Follow the target call and move off fire.', Ranged:'Watch incoming troops and avoid blocking clear ground.' }),
  encounter('Sylvestris Dusksong', 'Follow protection changes between Sylvestris and Stormwraith.', [
    ["Elune\'s Grace",'raid','Switch off a protected target.'],
    ['Rain of Arrows','position','Leave the targeted area promptly.'],
    ['Ricochet','position','Keep space between nearby players.'],
  ], { Tank:'Call target changes as protection moves.', Healer:'Track Charged Shot and damage after Storm Leap.', Melee:'Follow the exposed target without crossing arrows.', Ranged:'Spread for Ricochet and move off arrow impacts.' }),
  encounter('Old Gloomlurker', 'Prepare for threat loss and limited visibility in the mist.', [
    ['Mournful Blow','tank','Have a pickup ready when the target loses threat.'],
    ['Revolting Strike','tank','Track increased physical vulnerability.'],
    ['Gruesome Wail','raid','Plan healing for nearby players.'],
  ], { Tank:'Assign the next pickup after Mournful Blow.', Healer:'Stay in sight of both tanks through the mist.', Melee:'Pause for threat recovery after knockback.', Ranged:'Call new Horrors and check your distance during Wail.' }),
  encounter('Gharalis the Abyssal', 'Choose a safe route away from boiling water before the pull.', [
    ['Vicious Bite','tank','Account for bleeding after the hit.'],
    ['Rotting Spit','raid','Track the Nature damage over time.'],
    ['Boiling Water','position','Move clear of rapidly ticking water damage.'],
  ], { Tank:'Plan a route out of water that keeps healers in range.', Healer:'Cover Bite bleeds while the raid moves.', Melee:'Move early when water becomes dangerous.', Ranged:'Keep an exit route clear of slowed players.' }),
  encounter('Kathris the Haunted', 'Coordinate dispels and plan for repeated Shadow damage.', [
    ['Soul Rip','raid','A dispel can hurt the dispeller and release a Phantasm.'],
    ['Shriek','raid','Prepare for interrupted casts.'],
    ['Haunt','raid','Check overlapping Shadow damage.'],
  ], { Tank:'Call Phantasms created by dispels.', Healer:'Agree on dispel timing and prepare healing before Shriek.', Melee:'Watch for Phantasms crossing your route.', Ranged:'Time casts around Shriek and call Haunt pressure.' }),
  encounter('Anara Chillwind', 'Agree on separate placement areas for Lunar and Umbral effects.', [
    ['Lunar Mark','raid','Plan where the star will form when the mark clears.'],
    ['Collapsing Star','position','Move away from the Arcane damage area.'],
    ['Umbral Venting','position','Keep clear of the nearby Shadow burst.'],
  ], { Tank:'Leave open space for mark placement.', Healer:'Coordinate mark removal with the target.', Melee:'Plan an exit route before a mark expires.', Ranged:'Give Lunar and Umbral targets room to separate.' }),
  encounter('Elder Minderel', 'Watch for changing vulnerabilities and reflected damage.', [
    ['Crystallize','raid','Check for a Fire damage opportunity while frozen.'],
    ['Thorns Aura','raid','Avoid attacking into reflected damage.'],
    ['Cyclonic Winds','raid','Watch for stuns and reduced healing.'],
  ], { Tank:'Call changes in protection and threat.', Healer:'Arrange backup coverage for stunned healers.', Melee:'Watch the aura before committing a burst.', Ranged:'Save Fire casts for a confirmed vulnerability window.' }),
  encounter('Tracker Stillwind', 'Plan how to respond when weapon effects change.', [
    ['Pierce Armor','tank','Cover the loss of armor.'],
    ['Burning Blade','raid','Watch for extra Fire damage.'],
    ['Chilling Blade','raid','Allow extra movement time while slowed.'],
  ], { Tank:'Plan defensive windows for Pierce Armor.', Healer:'Watch physical spikes and recurring Frost damage.', Melee:'Plan movement before slows accumulate.', Ranged:'Keep a route around Freezing Trap.' }),
  encounter('Council of Thorns', 'Call the active target and react to overlapping schools of damage.', [
    ['Hurricane','position','Move out of the sustained Nature damage area.'],
    ['Arcane Weakness','raid','Check incoming Arcane pressure on affected players.'],
    ['Berserk','tank','Plan defensives for accelerated attacks.'],
  ], { Tank:'Call Berserk and assign a backup defensive.', Healer:'Cover the Berserk target and track Arcane vulnerability.', Melee:'Follow target switches and avoid Hurricane.', Ranged:'Call new Treants and move clear of Hurricane.' }),
  encounter('Nythus the Dreambound', 'Coordinate control and burst as Nythus changes state.', [
    ['Emerald Lightning','position','Leave room between potential chain targets.'],
    ['Crushing Brambles','raid','Call out players taking repeated vine damage.'],
    ['Dreamless Waking','raid','Watch for a vulnerable boss before using offensive cooldowns.'],
  ], { Tank:'Prepare for Furious Breach and call movement.', Healer:'Plan raid coverage for Rootbound Agony.', Melee:'Save burst for the vulnerability call.', Ranged:'Spread for lightning while keeping bramble targets in range.' }),
  encounter('The Wild King', 'Use form changes as cues for movement and rescue assignments.', [
    ['Silken Tomb','raid','Call immobilized players immediately.'],
    ['Savage Slam','position','Clear space around the charge target.'],
    ['Chain Lightning','position','Spread before lightning can jump.'],
  ], { Tank:'Call form changes and preserve room for charges.', Healer:'Arrange backup coverage for webbed healers.', Melee:'Leave space near the charge target.', Ranged:'Maintain spread and call Silken Tomb targets.' }),
]

for (const [id, name, ...spells] of additional) {
  const raid = foreverFight(name)!.raid
  const sample = raidSamples.find(s => s.boss === name)
  const key = name.toLowerCase()
  const first = spells[0] ?? 'the first damage spike'
  const second = spells[1] ?? 'the next large hit'
  const guide: BossGuide = {
    aliases: [key], era: 'Forever', raid,
    summary: sample ? 'Use damage events from a public kill as a starting point. Compare them with your pull before assigning cooldowns.'
      : 'No ranked kill was available for this encounter in the December 15 sample. Use your own timeline to identify mechanics.',
    health: 'Varies by tuning', healthNote: 'Check the current fight for health and phase timing.',
    source: sample ? `https://forever.warcraftlogs.com/reports/${sample.report}#fight=${sample.fight}`
      : `https://forever.warcraftlogs.com/zone/rankings/3003#boss=${id}`,
    abilities: spells.map(spell => ({ name:spell, danger:'raid', summary:'Observed in the source kill. Check hit timing, recipients and overlaps in your own log.' })),
  }
  foreverEncounters.push({ key, guide, lesson: { name, steps: [
    'Locate ' + first, 'Check who took ' + second, 'Compare the timing with deaths and defensives',
  ], jobs: {
    Tank: 'Check whether melee swings overlap ' + first + ' and plan defensive coverage.',
    Healer: 'Check health before and after ' + first + ' to plan healing assignments.',
    Melee: 'Compare your position and cast gaps around ' + second + ' with another melee player.',
    Ranged: 'Review target swaps and movement around ' + first + ' before planning your opener.',
  } } })
}
