import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bookmarkKey,parseBookmarks,nextLabel} from '../src/bookmarks.ts'
test('bookmarks stay within a remote report, realm and pull',()=>{
  const code='0123456789abcdef'
  const key=bookmarkKey('forever',code,1,false)
  assert.ok(key)
  assert.equal(bookmarkKey('forever',code,1,true),null)
  assert.equal(bookmarkKey('forever',undefined,1,false),null)
  assert.ok(![bookmarkKey('fresh',code,1,false),bookmarkKey('forever',code,2,false),bookmarkKey('forever',code.toUpperCase(),1,false)].includes(key))
})
test('ignore corrupt, duplicate and out-of-bounds moments, including after updates',()=>{
  for(const raw of ['{','{}','null',null])assert.deepEqual(parseBookmarks(raw,100),[])
  const data=[null,{},...[-1,100,0,100,101,'10'].map(at=>({label:' A ',at,extra:true})),{label:' ',at:1},{label:'x'.repeat(49),at:2}]
  assert.deepEqual(parseBookmarks(JSON.stringify(data),100),[{at:0,label:'A'},{at:100,label:'A'}])
  const rows=parseBookmarks(JSON.stringify(Array.from({length:20},(_,i)=>({at:i,label:'Bookmark '+(i+1)}))),100)
  assert.equal(rows.length,12)
  assert.equal(nextLabel(rows.slice(1)),'Bookmark 1')
})
