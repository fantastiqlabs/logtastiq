import assert from 'node:assert/strict'
import test from 'node:test'
import { preview } from '../src/wrappedPreview.ts'

const boss = {boss:'Onyxia',difficulty:3,pulls:2,kills:0,fastest_ms:null,fastest_ids:[]}
const night = {pulls:2,kills:0,wipes:2,excluded:1,bosses:[boss],marathon_ms:3000,marathon_ids:[1,2]}

test('Wrapped distinguishes wipes and incomplete nights from records',()=>{
  assert.match(preview({...night,pulls:0,bosses:[]}),/No completed boss pulls/)
  const text = preview(night)
  assert.match(text,/No confirmed kills/)
  assert.match(text,/rehearse on Onyxia/)
  assert.match(text,/1 excluded/)
  assert.match(text,/longest pulls #1, #2 · 3s/)
})

test('Wrapped lists tied kills without roster metadata or active mentions',()=>{
  const text = preview({...night,kills:2,wipes:0,roster:['Secret'],
    bosses:[{...boss,boss:'@everyone',kills:2,fastest_ms:3000,fastest_ids:[1,2]}]})
  assert.match(text,/3s on #1, #2 \(tie\)/)
  assert.doesNotMatch(text,/Secret|@everyone|No confirmed kills/)
})
