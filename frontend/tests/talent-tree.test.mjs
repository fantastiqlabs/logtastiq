import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talentSummary,talentDifferences} from '../src/talent-tree.ts';

test('talentSummary handles empty peers', () => {
  const nodes = [{id: 1, max: 3, tree: 0}, {id: 2, max: 5, tree: 1}, {id: 3, max: 2, tree: 2}];
  const ranks = {1: 2, 2: 3};
  const result = talentSummary(nodes, ranks, []);
  assert.deepStrictEqual(result.points, [2, 3, 0]);
  assert.deepStrictEqual(result.unknown, []);
  assert.strictEqual(result.sample, 0);
  assert.deepStrictEqual(result.byId, {
    1: {rank: 2, mean: null, picked: 0},
    2: {rank: 3, mean: null, picked: 0},
    3: {rank: 0, mean: null, picked: 0}
  });
});

test('talentSummary excludes peers with unknown IDs or ranks above max', () => {
  const nodes = [{id: 1, max: 3, tree: 0}, {id: 2, max: 5, tree: 1}];
  const ranks = {1: 2, 2: 3};
  const peers = [
    {1: 1, 2: 2}, // valid
    {1: 4, 2: 1}, // invalid: id 1 rank > max
    {1: 1, 99: 2}, // invalid: unknown id 99
    {1: 0, 2: 0}  // valid
  ];
  const result = talentSummary(nodes, ranks, peers);
  assert.deepStrictEqual(result.points, [2, 3, 0]);
  assert.deepStrictEqual(result.unknown, []);
  assert.strictEqual(result.sample, 2);
  assert.deepStrictEqual(result.byId, {
    1: {rank: 2, mean: 0.5, picked: 1},
    2: {rank: 3, mean: 1, picked: 1}
  });
});

test('talentSummary handles incomplete peers and unknown IDs in unknown array', () => {
  const nodes = [{id: 1, max: 3, tree: 0}, {id: 2, max: 5, tree: 1}];
  const ranks = {1: 2, 99: 1};
  const peers = [
    {1: 1}, // valid (id 2 missing => 0)
    {1: 3, 2: 6}, // invalid: id 1 rank=3 (<=max), id 2 rank=6 > max
    {99: 1} // invalid: unknown id only
  ];
  const result = talentSummary(nodes, ranks, peers);
  assert.deepStrictEqual(result.points, [2, 0, 0]);
  assert.deepStrictEqual(result.unknown, [99]);
  assert.strictEqual(result.sample, 1);
  assert.deepStrictEqual(result.byId, {
    1: {rank: 2, mean: 1, picked: 1},
    2: {rank: 0, mean: 0, picked: 0}
  });
});

import {readFileSync} from 'node:fs'
const catalog=JSON.parse(readFileSync(new URL('../src/forever-talents.json',import.meta.url)))
test('Forever tree positions, icons and connections cover nine classes',()=>{
  assert.equal(Object.keys(catalog.classes).length,9)
  for(const {branches,nodes,edges} of Object.values(catalog.classes)){
    assert.equal(branches.length,3)
    assert.equal(new Set(nodes.map(n=>n.id)).size,nodes.length)
    assert.equal(new Set(nodes.map(n=>[n.tree,n.col,n.row].join())).size,nodes.length)
    for(const n of nodes){
      assert.ok(branches[n.tree] && n.col>=0 && n.col<4 && n.row>=0 && n.row<7 && n.name && n.max>0)
      assert.equal(readFileSync(new URL('../public/forever-talents/'+n.icon+'.jpg',import.meta.url)).readUInt16BE(),0xffd8)
    }
    for(const [from,to] of edges){
      const a=nodes.find(n=>n.id===from), b=nodes.find(n=>n.id===to)
      assert.equal(a.tree,b.tree)
      assert.ok(a.row<b.row || (a.row===b.row && a.col<b.col))
    }
  }
})
test('missing builds, invalid ranks and cross-class selections do not distort comparisons',()=>{
  const nodes=catalog.classes.Hunter.nodes
  const s=talentSummary(nodes,{129660:6},[{}, {129660:-1},{129660:1.5},{129660:5}, {[catalog.classes.Mage.nodes[0].id]:1}])
  assert.equal(s.sample,1)
  assert.deepEqual(s.unknown,[129660])
  assert.deepEqual(s.points,[0,0,0])
})

test('overlay applies strict pick thresholds and inclusive rank gaps across all classes',()=>{
  for(const {nodes} of Object.values(catalog.classes)){
    const [a,b,c]=nodes.filter(n=>n.max>=2).map(n=>n.id)
    const player={[b]:1,[c]:1}
    const peer={[a]:1,[b]:2}
    const marks=(peers,build=player)=>talentDifferences(talentSummary(nodes,build,peers))
    assert.equal(marks([peer,peer,null,{}, {[a]:99}]).size,0)
    assert.equal(marks([peer,peer,peer],{}).size,0)
    assert.equal(marks([peer,peer,peer],{...player,999999:1}).size,0)
    const result=marks([peer,peer,peer])
    assert.equal(result.get(a),'Popular')
    assert.equal(result.get(b),'Rank gap')
    assert.equal(result.get(c),'Unusual')
    assert.equal(marks([peer,peer,player,{[b]:1}]).size,0)
  }
})
