import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { legends } from '../src/raidLegends.ts'

describe('legends', () => {
  const baseAttempt = (overrides = {}) => ({
    id: 1,
    duration: 120000,
    kill: true,
    rosterComplete: true,
    revives: true,
    roster: [{ id: 'p1', name: 'Player1' }, { id: 'p2', name: 'Player2' }],
    events: [],
    ...overrides
  })

  const death = (id, at, ability) => ({ kind: 'death', id, at, ability })
  const revive = (id, at) => ({ kind: 'revive', id, at })

  it('handles ties for most frequent cause per player', () => {
    const attempts = [
      baseAttempt({
        events: [
          death('p1', 10000, 'Fireball'),
          death('p2', 20000, 'Ice Spike'),
          death('p1', 30000, 'Ice Spike'),
          death('p2', 40000, 'Ice Spike')
        ]
      })
    ]
    const result = legends(attempts)
    assert.strictEqual(result.nemesis.length, 3)
    assert.ok(result.nemesis.some(n => n.id === 'p1' && n.name === 'Fireball'))
    assert.ok(result.nemesis.some(n => n.id === 'p2' && n.name === 'Ice Spike'))
  })

  it('handles repeated deaths after revive', () => {
    const attempts = [
      baseAttempt({
        events: [
          death('p1', 10000, 'Fireball'),
          revive('p1', 15000),
          death('p1', 25000, 'Fireball'),
          death('p2', 30000, 'Ice Spike')
        ]
      })
    ]
    const result = legends(attempts)
    assert.strictEqual(result.nemesis.length, 2)
    assert.ok(result.nemesis.some(n => n.id === 'p1' && n.name === 'Fireball' && n.count === 2))
    assert.equal(result.floor.find(r=>r.id==='p1').ms,100000)
  })

  it('handles multiple pulls', () => {
    const attempts = [
      baseAttempt({ id: 1, events: [death('p1', 10000, 'Fireball')] }),
      baseAttempt({ id: 2, events: [death('p1', 5000, 'Fireball'), death('p2', 10000, 'Ice Spike')] })
    ]
    const result = legends(attempts)
    assert.strictEqual(result.nemesis.length, 2)
    assert.ok(result.nemesis.some(n => n.id === 'p1' && n.name === 'Fireball' && n.pulls === 2))
  })

  it('distinguishes a sole survivor from a final death and a tie',()=>{
    const wipe=(id,...events)=>baseAttempt({id,kill:false,events})
    const a=death('p1',100,'Burn')
    assert.deepEqual(legends([wipe(1,a),wipe(2,death('p2',200,'Burn'),a),
      wipe(3,a,death('p2',100,'Burn')),wipe(4)]).survivors,[
      {id:'p2',pull:1,standing:true},{id:'p2',pull:2,standing:false}
    ])
  })
  it('rejects partial or ambiguous histories and skips unidentified causes',()=>{
    const a=death('p1',100,'Unknown ability')
    for(const extra of [{revives:false},{rosterComplete:false},{events:[a,a]},
      {events:[a,revive('p1',100)]},{events:[death('p1',130000,'Ability 13')]}]){
      const r=legends([baseAttempt({kill:false,events:[a],...extra})])
      assert.deepEqual(r,legends([]))
    }
  })
})
