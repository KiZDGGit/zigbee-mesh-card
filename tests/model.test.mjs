// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSnapshot,analyzeSnapshot,layoutGraph} from '../src/model.js';
import {createFixture} from '../demo/fixture.js';

const minimal=()=>({schema_version:1,captured_at:'2025-01-01T12:00:00Z',topology:{nodes:[
  {ieeeAddr:'c',type:'Coordinator'},{ieeeAddr:'r',type:'Router'},{ieeeAddr:'e',type:'EndDevice'}],links:[]}});

test('unknown parent is never silently attached to coordinator',()=>{
  const s=normalizeSnapshot(minimal());assert.equal(s.parents.e.status,'unknown');assert.equal(s.parents.e.id,null);
  assert.ok(analyzeSnapshot(s,{now:Date.parse(s.capturedAt)}).some(f=>f.code==='parent-unknown'));
});
test('source child relationship resolves to the reporting router, not LQI maximum',()=>{
  const raw=minimal();raw.topology.links=[{source:{ieeeAddr:'e'},target:{ieeeAddr:'r'},relationship:1,lqi:20},
    {source:{ieeeAddr:'e'},target:{ieeeAddr:'c'},relationship:2,lqi:250}];
  const s=normalizeSnapshot(raw);assert.equal(s.parents.e.id,'r');assert.equal(s.links[1].kind,'neighbor');
});
test('reverse parent relationship is interpreted from reporting table perspective',()=>{
  const raw=minimal();raw.topology.links=[{source:{ieeeAddr:'r'},target:{ieeeAddr:'e'},relationship:0}];
  assert.equal(normalizeSnapshot(raw).parents.e.id,'r');
});
test('conflicting parents remain ambiguous instead of picking best LQI',()=>{
  const raw=minimal();raw.topology.links=[{source:'e',target:'r',relationship:1,lqi:10},{source:'e',target:'c',relationship:1,lqi:250}];
  const s=normalizeSnapshot(raw);assert.equal(s.parents.e.status,'conflict');assert.equal(s.parents.e.id,null);assert.equal(s.links.length,2);
});
test('missing device type and availability stay unknown; missing LQI never becomes zero',()=>{
  const raw=minimal();delete raw.topology.nodes[2].type;raw.topology.links=[{source:'e',target:'r',lqi:'20'}];
  const s=normalizeSnapshot(raw);assert.equal(s.devices.find(d=>d.id==='e').role,'Unknown');assert.equal(s.devices[0].availability,'unknown');assert.equal(s.links[0].lqi,null);
});
test('dangling edges omitted with evidence; duplicate nodes and invalid dates rejected',()=>{
  const raw=minimal();raw.topology.links=[{source:'missing',target:'c'}];assert.deepEqual(normalizeSnapshot(raw).rejectedLinks,[0]);
  raw.topology.nodes.push({ieeeAddr:'c'});assert.throws(()=>normalizeSnapshot(raw),/duplicado/);
  raw.topology.nodes.pop();raw.captured_at='invalid';assert.throws(()=>normalizeSnapshot(raw),/fecha/);
});
test('scan failures are not relabelled as offline, freshness uses capture clock',()=>{
  const raw=minimal();raw.topology.nodes[1].failed=['lqi'];const s=normalizeSnapshot(raw);
  const findings=analyzeSnapshot(s,{now:Date.parse(raw.captured_at)+5*3600000});
  assert.equal(s.devices.find(d=>d.id==='r').availability,'unknown');assert.ok(findings.some(f=>f.code==='scan-failed'));assert.ok(findings.some(f=>f.code==='stale'));
});
test('capture comparison detects changed reported parent only',()=>{
  const raw=minimal();raw.topology.links=[{source:'e',target:'r',relationship:1}];const old=normalizeSnapshot(raw);
  raw.topology.links[0].target='c';const next=normalizeSnapshot(raw);
  assert.ok(analyzeSnapshot(next,{previous:old}).some(f=>f.code==='parent-change'));
});
test('layout is stable under raw node order and covers disconnected nodes',()=>{
  const raw=createFixture(),before=layoutGraph(normalizeSnapshot(raw));raw.topology.nodes.reverse();
  assert.deepEqual(layoutGraph(normalizeSnapshot(raw)),before);assert.equal(before.size,18);
});
