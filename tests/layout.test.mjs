// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSnapshot} from '../src/model.js';
import {layoutBranches,branchMembers,branchColor,placeLabels,graphBounds,wrapName,validatedPins} from '../src/layout.js';
import {createFixture} from '../demo/fixture.js';

test('router layout groups reported children, preserves all disconnected nodes and is deterministic',()=>{
  const raw=createFixture(),s=normalizeSnapshot(raw),p=layoutBranches(s);
  assert.equal(p.size,s.devices.length);
  for(const id of ['demo-e1','demo-e2','demo-e3'])assert.ok(Math.abs(p.get(id).x-p.get('demo-r1').x)<=76);
  const before=JSON.stringify(s.parents);raw.topology.nodes.reverse();
  assert.deepEqual(layoutBranches(normalizeSnapshot(raw)),p);assert.equal(JSON.stringify(s.parents),before);
  assert.equal(s.parents['demo-e10'].id,null);
});
test('branch isolation follows reported descendants and ancestors, never neighbor LQI',()=>{
  const s=normalizeSnapshot(createFixture()),ids=branchMembers(s,'demo-r1');
  assert.ok(ids.has('demo-e1'));assert.ok(ids.has('demo-e2'));assert.ok(ids.has('demo-e3'));
  assert.ok(!ids.has('demo-r2'));assert.ok(!ids.has('demo-e10'));assert.ok(!ids.has('demo-e12'));
});
test('labels retain full normal names and avoid each other in the synthetic layout',()=>{
  const s=normalizeSnapshot(createFixture()),positions=layoutBranches(s),labels=placeLabels(s.devices,positions);
  assert.equal(labels.size,s.devices.length);
  for(const d of s.devices)assert.equal(labels.get(d.id).lines.join(' '),d.name);
  const list=[...labels.values()];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];assert.ok(!(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y));
  }
  const bounds=graphBounds(positions,labels);
  for(const l of labels.values()){assert.ok(l.x>=bounds.x);assert.ok(l.y+l.height<=bounds.y+bounds.height);}
  assert.equal(wrapName('un_nombre_muy_largo_sin_espacios',12).join(''),'un_nombre_muy_largo_sin_espacios');
});
test('corrupt/nonfinite/out of range stored pins cannot poison the renderer',()=>{
  assert.equal(validatedPins({version:2,positions:[]}).size,0);
  const pins=validatedPins({version:1,positions:[['ok',{x:10,y:20}],['bad',{x:Infinity,y:0}],['far',{x:10001,y:0}],null]});
  assert.deepEqual([...pins.keys()],['ok']);
});
test('router branches keep one color even when the router reports the coordinator as parent',()=>{
  const raw=createFixture();raw.topology.links.push({source:{ieeeAddr:'demo-r1'},target:{ieeeAddr:'demo-coordinator'},relationship:1});
  const s=normalizeSnapshot(raw);assert.equal(branchColor(s,'demo-e1'),branchColor(s,'demo-r1'));
});
