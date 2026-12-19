import {test} from 'node:test'
import assert from 'node:assert/strict'
import {alignments,partners,comparisonRows} from '../src/comparison.ts'

const a={id:1,boss:'A-B',difficulty:3,kill:false,duration:100,phases:[{at:10,phase:'A'},{at:60,phase:'A'}]}
const b={...a,id:2,kill:true,duration:120,phases:[{at:20,phase:'A'},{at:50,phase:'B'},{at:90,phase:'A'}]}

test('match completed wipes and kills only with known matching difficulty and boss',()=>{
  assert.deepEqual(partners([a,b,{...b,difficulty:4},{...b,boss:'A'},{...b,kill:null},{...b,duration:0}],a),[b])
  assert.deepEqual(partners([{...b,difficulty:null}],{...a,difficulty:null}),[])
})

test('each phase visit has its own starts and stops at the shorter remaining time',()=>{
  assert.deepEqual(alignments(a,b),[
    {label:'Elapsed time',left:0,right:0,duration:100},
    {label:'Phase A · visit 1',left:10,right:20,duration:90},
    {label:'Phase A · visit 2',left:60,right:90,duration:30}
  ])
  assert.equal(alignments(a,{...b,phases:b.phases.slice(0,2)}).length,2)
  assert.equal(alignments(a,{...b,phases:[]}).length,1)
  assert.equal(alignments({...a,phases:[{at:null,phase:'A'}]},b).length,1)
})

test('clip raid deaths, selected casts and recorded spikes to both inclusive boundaries',()=>{
  const pull={roster:[],events:[{kind:'death',at:90},{kind:'death',at:91}]}
  const data={events:[[59,'cast','1'],[60,'cast','1'],[61,'cast','2']],support:{spikes:[{at:70,damage:50,targets:1}]}}
  assert.deepEqual(comparisonRows(pull,data,'1',60,30).map(r=>[r.at,r.kind]),[[60,'Cast'],[70,'Spike'],[90,'Death']])
  assert.deepEqual(comparisonRows(pull,{events:[]},'',0,20),[])
})
