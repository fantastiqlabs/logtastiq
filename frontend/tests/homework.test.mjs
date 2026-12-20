import test from 'node:test'
import assert from 'node:assert/strict'
import {homework} from '../src/homework.ts'
import {activity} from '../src/card.ts'
import {foreverRaids} from '../src/forever-raids.ts'

const base={boss:'Bandalar, Summit Guardian',job:'Mage',role:'Ranged',fight:7,id:'1',
  attempts:[],rotation:activity([], '1',15000),incomplete:[],gear:[]}

test('each Forever boss has role guidance without earlier pulls',()=>{
  for(const {name,id} of foreverRaids){
    const {observed,advice}=homework({...base,boss:name,encounter:id})
    assert.deepEqual(observed,[])
    assert.doesNotMatch(advice[0],/^Agree on positioning/,name)
    assert.match(advice[1],/curse removal/)
  }
  assert.match(homework({...base,encounter:3491}).advice[0],/^Agree on positioning/)
})

test('five-second gaps exclude other casters, auto attacks and partial windows',()=>{
  const rotation=activity([[100,'cast','1','','','Fireball'],[5200,'cast','2','','','Heal'],
    [7000,'cast','1','','','Melee']], '1',14000)
  assert.match(homework({...base,rotation}).observed[0],/0:05–0:10.*1 of 2/)
  assert.deepEqual(homework({...base,rotation,incomplete:['casts'],gear:['Head · empty slot']}).observed,['Head · empty slot'])
})

test('only rostered deaths in the last three completed matching pulls qualify',()=>{
  const death={kind:'death',at:2000,id:'1',ability:'Wild Slash'}
  const pull={id:7,boss:base.boss,difficulty:2,kill:false,roster:[{id:'1'}],duration:5000,events:[]}
  const other={...pull,id:6,events:[death]}
  const attempts=[pull,other,{...other,id:8,difficulty:3},{...other,id:9,boss:'Onyxia'},
    {...other,id:10,roster:[]},{...other,id:11,kill:null},
    {...other,id:12,events:[{...death,id:'2'},{...death,at:5001}]}]
  assert.deepEqual(homework({...base,attempts}).observed,['Review pull #6 · death at 0:02 · Wild Slash'])
  assert.deepEqual(homework({...base,attempts:[...attempts,{...pull,id:13}]}).observed,[])
  assert.deepEqual(homework({...base,attempts:attempts.map(p=>({...p,difficulty:null}))}).observed,[])
})
