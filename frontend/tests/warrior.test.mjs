import test from 'node:test'
import assert from 'node:assert/strict'
import { warrior } from '../src/warrior.ts'
import { logLink } from '../src/log-link.ts'

const effect = (at,kind,id='1',target='9') => [at,kind,id,target,'Boss','Sunder Armor']
const events = [effect(1000,'apply'),effect(2000,'refresh'),effect(3000,'remove')]
const review = {players:[{id:'1',name:'A',className:'Warrior'}],events,incomplete:[]}

test('Sunder pairs by target instance and refresh does not restart coverage', () => {
  const rows = [...events,effect(1500,'apply','1','9.2'),effect(4000,'apply'),effect(4500,'remove')]
  const result = warrior({...review,events:rows},'1',5000)
  assert.deepEqual(result.targets.map(t => t.covered),[2500,null])
  assert.deepEqual(result.executes,[])
})

test('partial, shared, ambiguous or missing intervals cannot establish coverage', () => {
  for(const rows of [events.slice(1),events.slice(0,2),[...events,effect(2000,'refresh','2')],
    [events[0],events[0],events[2]],[events[0],effect(1000,'remove')]]){
    assert.equal(warrior({...review,events:rows},'1',5000).targets[0].covered,null)
  }
  assert.equal(warrior({...review,incomplete:['effects']},'1',5000).targets[0].covered,null)
})

test('Execute and sampled rage retain zero and unknown values within roster and pull', () => {
  const cast = [0,'cast','1','9','Boss','Execute']
  const data = {...review,events:[cast,[50,'cast','2','9','Boss','Execute'],[5001,...cast.slice(1)]]}
  const sample = {id:'1',at:0,percent:0,cost:null,spell:'Execute'}
  const replay = {rage:[sample,{...sample,id:'2'},{...sample,at:-1}],incomplete:[]}
  const result = warrior(data,'1',5000,replay)
  assert.deepEqual(result.executes,[cast])
  assert.deepEqual(result.rage,[sample])
  assert.deepEqual(warrior(data,'1',5000).rage,[])
  assert.deepEqual(warrior({...data,players:[]},'1',5000,replay).rage,[])
})

test('timestamp links narrow the selected player log to a report-relative window', () => {
  const scope = {site:'forever',code:'abc',fight:2,source:'1',tab:'casts'}
  assert.equal(logLink({...scope,atMs:500}),logLink(scope)+'&start=0&end=1500')
  assert.equal(logLink({...scope,atMs:NaN}),logLink(scope))
})
