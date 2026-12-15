import test from 'node:test'
import assert from 'node:assert/strict'
import { BOSS_GUIDES } from '../src/boss-guides.ts'
import { lessons } from '../src/lesson-plans.ts'
import { exposure, loadout, roles, schoolName } from '../src/preparation.ts'

test('each library guide has a plan and four separate role assignments', () => {
  for (const guide of BOSS_GUIDES) {
    const lesson = lessons[guide.aliases[0]]
    assert.ok(lesson.steps.length >= 3)
    assert.equal(new Set(roles.map(role => lesson.jobs[role])).size,4)
  }
})

test('WCL string masks and upload names normalize without crediting mixed damage twice', () => {
  assert.equal(schoolName('0x20'),'Shadow')
  assert.equal(schoolName('Shadow/Fire'),'Mixed')
  assert.equal(schoolName('36'),'Mixed')
  const result = exposure([
    {school:'32',amount:1000},{school:'Shadow',amount:1000},
    {school:'36',amount:3000},{school:'Unknown',amount:3000},
  ])
  assert.equal(result.total,8000)
  assert.deepEqual(result.candidates,[{school:'Shadow',amount:2000,share:.25}])
})

test('low volumes, minor schools, physical and holy do not suggest a potion', () => {
  assert.deepEqual(exposure([{school:'Fire',amount:1999}]).candidates,[])
  assert.deepEqual(exposure([{school:'Frost',amount:3000},{school:'Physical',amount:8000},{school:'Holy',amount:6000}]).candidates,[])
  assert.deepEqual(exposure([]).breakdown,[])
})

test('damage, tank and healing consumables respect the selected version and build', () => {
  assert.equal(loadout('TBC','Ranged','Spell')[0],'Destruction Potion')
  assert.equal(loadout('TBC','Ranged','Physical')[0],'Haste Potion')
  assert.equal(loadout('Classic','Melee','Warrior')[0],'Mighty Rage Potion')
  assert.equal(loadout('Classic','Ranged','Spell')[1],'Greater Arcane Elixir')
  assert.equal(loadout('TBC','Tank','Physical')[0],'Ironshield Potion')
  assert.equal(loadout('TBC','Healer','Spell')[0],'Super Mana Potion')
})

test('Forever is first in the library with all 23 encounter entries and its own consumables', () => {
  assert.equal(BOSS_GUIDES[0].aliases[0], 'bandalar')
  assert.equal(BOSS_GUIDES.filter(g => g.era === 'Forever').length, 23)
  assert.equal(loadout('Forever','Ranged','Spell')[0], 'Major Spellblasting Potion')
  assert.equal(loadout('Forever','Melee','Physical')[0], 'Major Frenzy Potion')
  assert.equal(loadout('Forever','Tank','Physical')[1], 'Elixir of the Phalanx')
  assert.equal(loadout('Forever','Healer','Spell')[0], 'Major Mana Potion')
})

import {foreverFight, foreverRaids} from '../src/forever-raids.ts'
import {bossGuideFor} from '../src/boss-guides.ts'
test('Forever ranks and lessons use the correct raid and game version', () => {
  assert.equal(new Set(foreverRaids.map(f=>f.id)).size,23)
  for (const fight of foreverRaids) {
    assert.equal(bossGuideFor(fight.name)?.raid,fight.raid)
    assert.equal(foreverFight(fight.name)?.size, fight.id === 251084 ? 40 : fight.id < 3400 ? 20 : 10)
  }
  assert.equal(bossGuideFor('Onyxia',false)?.era,'Classic')
  assert.equal(foreverFight('Del’lynar Songwood').id,3487)
})
