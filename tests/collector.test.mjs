// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCollector} from '../src/collector.js';

test('capture mutex and nonretained QoS0 request prevent automatic retries',()=>{
  const c=createCollector(),s=c.scripts.zigbee_mesh_capture;
  assert.equal(s.mode,'single');
  const requests=s.sequence.filter(x=>x.action==='mqtt.publish'&&x.data.topic.includes('/bridge/request/'));
  assert.equal(requests.length,1);assert.equal(requests[0].data.qos,0);assert.equal(requests[0].data.retain,false);
  assert.match(requests[0].data.payload,/transaction/);
  assert.ok(s.sequence.find(x=>x.wait_template?.includes('scanning')));
});
test('discovery and script namespaces isolate test collectors from the real network',()=>{
  const c=createCollector({namespace:'mesh_test',baseTopic:'mesh_test/bridge'});
  const json=JSON.stringify(c);
  assert.ok(!json.includes('zigbee2mqtt/bridge/request/'));
  assert.equal(c.snapshotEntity,'sensor.mesh_test_snapshot');
  assert.equal(c.discovery[0].payload.json_attributes[0],'snapshot');
});
test('only successful validated responses can replace retained snapshot',()=>{
  const c=createCollector(),handler=c.scripts.zigbee_mesh_accept_response;
  const choose=handler.sequence.find(x=>x.choose);
  assert.ok(choose.choose[0].sequence.some(x=>x.data?.topic==='zigbee_mesh/v1/snapshot'));
  assert.ok(!choose.default.some(x=>x.data?.topic==='zigbee_mesh/v1/snapshot'));
  assert.match(handler.sequence[0].value_template,/transaction/);
  assert.match(handler.sequence[0].value_template,/240/);
});
test('no startup/time trigger or retained scan request is generated',()=>{
  const c=createCollector();assert.equal(c.automation.length,1);
  assert.deepEqual(c.automation[0].triggers,[{trigger:'mqtt',topic:'zigbee2mqtt/bridge/response/networkmap'}]);
  assert.equal(c.cooldown,300);assert.equal(c.timeout,240);
});
test('unsafe topic patterns and timing are rejected before generating configuration',()=>{
  for(const options of [{namespace:'x/y'},{baseTopic:'zigbee2mqtt/#'},{cooldown:0},{timeout:NaN}])
    assert.throws(()=>createCollector(options));
});
