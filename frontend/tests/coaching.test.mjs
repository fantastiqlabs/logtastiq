import test from 'node:test'
import assert from 'node:assert/strict'
import {playerClass,signatures} from '../src/coverage.ts'
import {gearReview,hints,matchPeers,roleFor,shopping} from '../src/coaching.ts'

const cast=(spell,at=0)=>[at,'cast','x','y','boss',spell]
test('upload class inference rejects conflicts and isolates the player',()=>{
  for(const [name,specs] of Object.entries(signatures))
    assert.equal(playerClass({id:'x'},[cast(Object.values(specs)[0])]),name)
  assert.equal(playerClass({id:'x'},[cast('Rejuvenation'),cast('Life Tap')]),'Unknown')
  assert.equal(playerClass({id:'z'},[cast('Fireball')]),'Unknown')
})
test('role selection and duration filters reject unmatched ranked kills',()=>{
  assert.equal(roleFor('Priest','Holy'),'Healer')
  assert.equal(roleFor('Druid','Guardian'),'Tank')
  assert.equal(roleFor('Hunter','Survival'),'Ranged')
  const peer={duration:75000,spec:'Holy'}
  assert.deepEqual(matchPeers([peer,{...peer,duration:74999},{...peer,spec:'Shadow'},{...peer,spec:null}],100000,'Holy','Healer','Priest'),[peer])
})
test('unknown item details, optional slots and empty gem arrays do not prove missing upgrades',()=>{
  assert.deepEqual(gearReview([{id:1,slot:4,gems:[]},{slot:16,id:0},{id:2}]).checks,[])
  const g=gearReview([{id:1,slot:4,permanentEnchant:0,gems:[{id:0}]},{slot:15,id:3,temporaryEnchant:25},{slot:8,id:0}])
  assert.equal(g.checks.length,3)
  assert.equal(g.weapon.length,1)
})
test('timing review requires the same actor and DoT target and reports observed resets',()=>{
  const events=[[200,'remove','x','y','boss','Corruption'],[5200,'apply','x','z','add','Corruption']]
  assert.equal(hints(events,'x','Warlock','').length,0)
  events.push([5500,'apply','x','y','boss','Corruption'])
  assert.match(hints(events,'x','Warlock','')[0].text,/5.3s/)
  assert.match(hints([cast('Cold Snap')],'x','Mage','Frost')[0].text,/reset/)
})
test('shopping estimates cap quantities and count a single item once',()=>{
  assert.deepEqual(shopping(['Potion','Potion',''],5),[{item:'Potion',quantity:5}])
  assert.equal(shopping(['Food'],999)[0].quantity,100)
})
