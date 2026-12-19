import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseWindows } from '../src/phase-windows.ts';

test('phaseWindows returns correct windows for basic case', () => {
  const markers = [
    { phase: 1, at: 100 },
    { phase: 2, at: 200 },
    { phase: 1, at: 300 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '1.1', start: 100, end: 200 },
    { key: '2.1', start: 200, end: 300 },
    { key: '1.2', start: 300, end: 500 }
  ]);
});

test('handles unordered input', () => {
  const markers = [
    { phase: 2, at: 200 },
    { phase: 1, at: 100 },
    { phase: 1, at: 300 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '1.1', start: 100, end: 200 },
    { key: '2.1', start: 200, end: 300 },
    { key: '1.2', start: 300, end: 500 }
  ]);
});

test('deduplicates identical markers', () => {
  const markers = [
    { phase: 1, at: 100 },
    { phase: 1, at: 100 },
    { phase: 2, at: 200 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '1.1', start: 100, end: 200 },
    { key: '2.1', start: 200, end: 500 }
  ]);
});

test('ignores negative markers', () => {
  const markers = [
    { phase: 1, at: -50 },
    { phase: 2, at: 100 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '2.1', start: 100, end: 500 }
  ]);
});

test('ignores markers at or beyond duration', () => {
  const markers = [
    { phase: 1, at: 100 },
    { phase: 2, at: 500 },
    { phase: 3, at: 600 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '1.1', start: 100, end: 500 }
  ]);
});

test('returns single "pull" window for no valid markers', () => {
  const markers = [
    { phase: 1, at: 600 },
    { phase: 2, at: 700 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'pull', start: 0, end: 500 }
  ]);
});

test('returns empty array for nonpositive duration', () => {
  const markers = [{ phase: 1, at: 100 }];
  const result1 = phaseWindows(markers, 0);
  const result2 = phaseWindows(markers, -100);

  assert.deepStrictEqual(result1, []);
  assert.deepStrictEqual(result2, []);
});

test('handles repeated phases correctly', () => {
  const markers = [
    { phase: 1, at: 100 },
    { phase: 1, at: 200 },
    { phase: 1, at: 300 }
  ];
  const duration = 500;
  const result = phaseWindows(markers, duration);

  assert.deepStrictEqual(result, [
    { key: 'opening', start: 0, end: 100 },
    { key: '1.1', start: 100, end: 200 },
    { key: '1.2', start: 200, end: 300 },
    { key: '1.3', start: 300, end: 500 }
  ]);
});

import {castGaps,castTimes,castRate,clipGaps,elapsedWindows,referenceWindow} from '../src/phase-windows.ts'
test('window boundaries count a cast once and preserve elapsed coverage',()=>{
  const data={players:[{id:'7'}],incomplete:[],events:[0,29999,30000,40000].map(t=>[t,'cast','7','','','Heal'])}
  data.events.push([5,'cast','7','','','Auto Shot'],[1,'cast','4','','','Heal'])
  const times=castTimes(data,'7',40000)
  const [first,last]=elapsedWindows(40000,30000)
  assert.deepEqual(castRate(times,first),{count:2,rate:4})
  assert.deepEqual(castRate(times,last),{count:1,rate:6})
  assert.equal(referenceWindow(last,39999,[]),null)
  assert.deepEqual(referenceWindow(last,50000,[]),last)
  assert.equal(castTimes({...data,incomplete:['casts']},'7',40000),null)
})
test('phase matching requires the same visit and rejects conflicting markers',()=>{
  const markers=[{phase:'1',at:0},{phase:'2',at:5000},{phase:'1',at:8000}]
  const second=phaseWindows(markers,10000)[2]
  assert.equal(referenceWindow(second,7000,markers),null)
  assert.equal(referenceWindow(second,12000,markers).end,12000)
  assert.equal(phaseWindows([...markers,{phase:'3',at:5000}],10000)[0].key,'pull')
})
test('split cast gaps at death, revive and phase boundaries without duplicating time',()=>{
  const attempt={revives:true,events:[{id:'7',kind:'death',at:4000},{id:'7',kind:'revive',at:10000}]}
  const times=[1000,13000]
  const gaps=castGaps(times,14000,attempt,'7',5000)
  assert.deepEqual(gaps,[{start:1000,end:4000,dead:false},{start:4000,end:10000,dead:true},{start:10000,end:13000,dead:false}])
  const parts=elapsedWindows(14000,7000).flatMap(w=>clipGaps(gaps,w))
  assert.equal(parts.reduce((s,p)=>s+p.end-p.start,0),12000)
  assert.equal(parts.filter(p=>p.dead).length,2)
  assert.equal(castGaps(times,14000,{...attempt,revives:false},'7',5000).some(p=>p.dead),false)
  assert.equal(castGaps([1000,9500],14000,attempt,'7',5000).some(p=>p.dead),false)
})
test('a 187 ms tail cannot turn a single cast into 321 casts per minute',()=>{
  const rows=elapsedWindows(120187,30000)
  assert.equal(rows.length,4)
  assert.equal(rows[3].end,120187)
  assert.equal(castRate([120001],rows[3]).count,1)
  assert.equal(castRate([120001],{start:120000,end:120187}).rate,null)
})
test('a death exactly on a phase boundary never spills into the preceding phase',()=>{
  const [first,second]=phaseWindows([{at:0,phase:1},{at:5000,phase:2}],10000)
  const attempt={revives:true,events:[{id:'7',kind:'death',at:5000}]}
  const gaps=castGaps([1000],10000,attempt,'7',5000)
  assert.deepEqual(clipGaps(gaps,first),[{start:1000,end:5000,dead:false}])
  assert.deepEqual(clipGaps(gaps,second),[{start:5000,end:10000,dead:true}])
  assert.equal(referenceWindow(second,5000,[{at:0,phase:1}]),null)
})
