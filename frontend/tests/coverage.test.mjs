import test from 'node:test'
import assert from 'node:assert/strict'
import {coverage} from '../src/coverage.ts'
const events = [[10,'apply','A','X','','C'],[20,'apply','B','X','','C'],[30,'remove','A','X','','C'],
  [40,'apply','A','Y','','C'],[45,'refresh','A','Y','','C'],[60,'dispel','Z','Y','','C']]
test('assignments isolate providers, targets and windows', () => {
  const a = coverage(events,'X','C','A',15,50)
  assert.equal(a.covered,15)
  assert.match(a.evidence.join(), /overlap/)
  const y = coverage(events,'Y','C','A',0,80)
  assert.equal(y.covered,20)
  assert.match(y.evidence.join(), /switched/)
  assert.equal(coverage([], 'X','C','A',0,80).covered,0)
})
test('refresh without application is partial', () => {
  assert.ok(coverage(events.slice(4),'Y','C','A',0,80).uncertain)
})
