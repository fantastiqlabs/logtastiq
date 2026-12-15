import assert from 'node:assert/strict'
import test from 'node:test'
import { hallScores } from '../src/hall.ts'

const pulls = [false, true, null, false].map((kill, id) => ({
  id, kill, boss: id === 3 ? 'Gruul' : 'Archimonde', roster: [],
}))
const death = (id, time, ability = 'Fire', pull = 0) => ({ id, player: 'Sam', time, ability, pull })

test('ability filters preserve death order, including unsorted input and repeated players', () => {
  const rows = [death(2, 40), death(1, 10, 'Fall'), death(1, 20), death(1, 30)]
  const result = hallScores(pulls, rows, { ability: 'Fire', limit: 3 })
  assert.deepEqual(result.abilities, ['Fall', 'Fire'])
  assert.equal(result.scores.length, 1)
  const [sam] = result.scores
  assert.deepEqual([sam.first, sam.early, sam.deaths, sam.pulls], [0, 1, 2, 1])
  assert.deepEqual(sam.events.map(row => row.time), [20, 30])
  assert.equal(hallScores(pulls, rows, { ability: 'Fire', limit: 1 }).scores.length, 0)
  assert.equal(hallScores(pulls, rows, { ability: 'Fire' }).scores[1].early, 0)
  assert.equal(rows[0].time, 40)
})

test('wipes require explicit false and matching bosses, with ties broken by first deaths', () => {
  const rows = [0, 1, 2, 3, null, 99].map(pull => death('Player-A', 10, 'Fire', pull))
  rows.push(death('Player-B', 1, 'Ice'))
  const result = hallScores(pulls, rows, { boss: 'Archimonde', wipesOnly: true })
  assert.equal(result.pullCount, 1)
  assert.deepEqual(result.scores.map(p => p.id), ['Player-B', 'Player-A'])
  assert.equal(hallScores(pulls, rows).scores[0].pulls, 4)
  assert.equal(hallScores(pulls, [], { wipesOnly: true }).pullCount, 2)
})

test('optional cutoff counts distinct IDs in a rolling 10s window, keeps the third, and affects only wipes', () => {
  const rows = [0, 1, 2].flatMap(pull => [
    death(1, 0, 'Ice', pull), death(1, 2000, 'Ice', pull), death(1, 3000, 'Ice', pull),
    death(2, 6000, 'Ice', pull), death(3, 13000, 'Fire', pull), death(4, 15000, 'Fire', pull),
  ])
  const result = hallScores(pulls, rows, { beforeCollapse: true, ability: 'Fire' })
  assert.equal(result.excluded, 1)
  assert.deepEqual(result.scores.map(p => [p.id, p.deaths]), [[3, 3], [4, 2]])
  assert.equal(hallScores(pulls, rows).excluded, 0)
  const spread = [death(1, 0), death(2, 2000), death(3, 10001), death(4, 13000)]
  assert.equal(hallScores(pulls, spread, { beforeCollapse: true }).excluded, 0)
})
