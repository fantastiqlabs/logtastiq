import test from 'node:test'
import assert from 'node:assert/strict'
import { groundDamage, interruptReview } from '../src/mechanics.ts'

test('only exact encounter ground effects qualify', () => {
  const rows = ['Cave In','Shatter','Doomfire','Cave In Unrelated'].map(ability => ({ ability,amount:15 }))
  assert.deepEqual(groundDamage('Gruul',rows),[rows[0]])
  assert.deepEqual(groundDamage('Unknown',rows),[])
})

test('watchlist scopes casts to enemies and excludes special stops and uncertain outcomes', () => {
  const cast = {ability:'Dark Mending',source:'Hellfire Channeler',status:'completed',timeMs:4000}
  const results = interruptReview('Magtheridon',[cast,{...cast,status:'interrupted',interrupted_by:'Lark'},
    {...cast,status:'unknown'},{...cast,source:'Other'},{...cast,ability:'Blast Nova'}])
  assert.equal(results.length,1)
  assert.equal(results[0].stopped,1)
  assert.deepEqual(results[0].times,[4000])
  assert.deepEqual(results[0].players,['Lark'])
})
