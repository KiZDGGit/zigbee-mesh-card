// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInstallation} from '../src/installation.js';

test('startup and reconnect can only announce discovery, never request network scans',()=>{
  const {configuration:c,setupScript,discovery}=createInstallation();
  const init=c.automation.find(a=>a.triggers.some(t=>t.trigger==='homeassistant'));
  assert.deepEqual(init.actions,[{action:setupScript}]);
  const setup=c.script[setupScript.slice(7)];
  assert.equal(setup.sequence.length,2);
  assert.deepEqual(setup.sequence.map(s=>s.data.topic),discovery.map(d=>d.topic));
  for(const [index,s] of setup.sequence.entries()){
    assert.equal(s.action,'mqtt.publish');assert.equal(s.data.retain,true);
    assert.ok(s.data.topic.endsWith('/config'));
    assert.ok(s.data.payload.startsWith('{{ "'));
    const literal=s.data.payload.slice(3,-' | from_json | to_json }}'.length);
    const decoded=JSON.parse(JSON.parse(literal));
    assert.deepEqual(decoded,discovery[index].payload);
    assert.equal(decoded.state_topic.includes('/bridge/request/'),false);
    assert.ok(decoded.value_template.includes('value_json'));
  }
  assert.deepEqual(init.triggers[1],{trigger:'mqtt',topic:'homeassistant/status',payload:'online'});
});

test('custom base topic and namespace stay consistent across package, discovery and card',()=>{
  const {configuration:c,card,discovery,setupScript}=createInstallation({namespace:'mesh_test',baseTopic:'test_z2m',cooldown:600});
  assert.equal(card.entity,'sensor.mesh_test_snapshot');
  assert.equal(card.refresh_script,'script.mesh_test_capture');
  assert.equal(card.cooldown_seconds,600);
  assert.equal(discovery[0].payload.default_entity_id,card.entity);
  assert.equal(discovery[1].payload.default_entity_id,card.acquisition_entity);
  assert.ok(c.script[setupScript.slice(7)]);
  assert.ok(c.script.mesh_test_capture.sequence.some(s=>s.data?.topic==='test_z2m/bridge/request/networkmap'));
  assert.equal(c.automation[0].triggers[0].topic,'test_z2m/bridge/response/networkmap');
  assert.ok(!JSON.stringify(c).includes('zigbee2mqtt/'));
  assert.throws(()=>createInstallation({baseTopic:'bad/+'}));
});
