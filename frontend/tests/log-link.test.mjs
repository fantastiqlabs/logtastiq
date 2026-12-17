import test from 'node:test'
import assert from 'node:assert/strict'
import {logLink} from '../src/log-link.ts'

test('source links preserve report realm, pull, evidence tab and player',()=>{
  const target={site:'forever',code:'4fFn2W8BqZdMAxpa',fight:25,tab:'casts',source:'6'}
  assert.equal(logLink(target),'https://forever.warcraftlogs.com/reports/4fFn2W8BqZdMAxpa#fight=25&type=casts&source=6')
  assert.equal(logLink({...target,site:'fresh',source:'pet.2'}),'https://fresh.warcraftlogs.com/reports/4fFn2W8BqZdMAxpa#fight=25&type=casts')
  assert.equal(logLink({...target,site:'local'}),null)
  assert.equal(logLink({...target,code:'../bad'}),null)
  assert.equal(logLink({...target,fight:undefined}),'https://forever.warcraftlogs.com/reports/4fFn2W8BqZdMAxpa')
})
