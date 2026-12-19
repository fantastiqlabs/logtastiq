import test from 'node:test'
import assert from 'node:assert/strict'
import {manaRecipients} from '../src/manaSponsor.ts'

test('recipient ranking retains sources and ties and follows boss selection',()=>{
  const pulls=[{id:3},{id:4}]
  const events=[
    {fight:3,at:1,source:'8',target:'1'},
    {fight:3,at:2,source:'9',target:'2'},
    {fight:4,at:3,source:'7',target:'2'}
  ]
  const rows=manaRecipients(pulls,events)
  assert.deepEqual(rows.map(row=>row.id),['2','1'])
  assert.deepEqual(rows[0].events,events.slice(1))
  assert.deepEqual(manaRecipients([pulls[0]],events).map(row=>row.events.length),[1,1])
  assert.deepEqual(manaRecipients(pulls,[]),[])
})
