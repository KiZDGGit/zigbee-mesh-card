// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
/** Generate native HA configuration. No credentials or installation-specific data. */
export function createCollector({namespace='zigbee_mesh',baseTopic='zigbee2mqtt',cooldown=300,timeout=240}={}) {
  if(!/^[a-z][a-z0-9_]*$/.test(namespace)||!/^[a-zA-Z0-9_/-]+$/.test(baseTopic)||baseTopic.endsWith('/'))throw new Error('Invalid namespace or base topic');
  if(!Number.isInteger(cooldown)||cooldown<1||!Number.isInteger(timeout)||timeout<1)throw new Error('Invalid timing');
  const topic=`${namespace}/v1`, acquisition=`sensor.${namespace}_acquisition`,snapshot=`sensor.${namespace}_snapshot`;
  const capture=`${namespace}_capture`,accept=`${namespace}_accept_response`, automationId=`${namespace}_response_v1`;
  const tx=`{{ now().strftime('%Y%m%dT%H%M%S%f') }}`;
  const publish=(suffix,payload)=>({action:'mqtt.publish',data:{topic:`${topic}/${suffix}`,payload,qos:1,retain:true}});
  const acquisitionPayload=(state,error='')=>`{{ dict(state='${state}', transaction=transaction, requested_at=requested_at, completed_at=${state==='scanning'?'none':'now().isoformat()'}, error=${JSON.stringify(error)}) | to_json }}`;
  const match=`{{ response is mapping and response.get('transaction') is string and response.get('transaction') and response.get('transaction') == state_attr('${acquisition}', 'transaction') and is_state('${acquisition}', 'scanning') and as_timestamp(now()) - as_timestamp(state_attr('${acquisition}', 'requested_at'), 0) <= ${timeout} }}`;
  const valid=`{% set d = response.get('data', {}) %}
{% set v = d.get('value', {}) if d is mapping else {} %}
{% set ns = namespace(ok=true, ids=[]) %}
{% if response.get('status') != 'ok' or v is not mapping %}{% set ns.ok=false %}
{% else %}
  {% set nodes=v.get('nodes') %}{% set links=v.get('links') %}
  {% if nodes is not sequence or nodes is string or nodes is mapping or links is not sequence or links is string or links is mapping or nodes|length < 1 or nodes|length > 2000 or links|length > 20000 %}
    {% set ns.ok=false %}
  {% else %}
    {% for n in nodes %}
      {% if n is not mapping or n.get('ieeeAddr') is not string or not n.get('ieeeAddr') or n.get('ieeeAddr') in ns.ids %}{% set ns.ok=false %}
      {% else %}{% set ns.ids=ns.ids+[n.get('ieeeAddr')] %}{% endif %}
    {% endfor %}
    {% for l in links %}
      {% if l is not mapping or l.get('source') is not mapping or l.get('target') is not mapping or l.get('source',{}).get('ieeeAddr') is not string or l.get('target',{}).get('ieeeAddr') is not string %}{% set ns.ok=false %}{% endif %}
    {% endfor %}
  {% endif %}
{% endif %}
{{ ns.ok }}`;
  const snapshotPayload=`{% set v=response.data.value %}
{% set failed=namespace(count=0) %}{% for n in v.nodes %}{% if n.get('failed') %}{% set failed.count=failed.count+1 %}{% endif %}{% endfor %}
{% set snap=dict(schema_version=1, id=transaction, captured_at=captured_at, source='zigbee2mqtt', synthetic=false, topology=v, scan=dict(status='partial' if failed.count else 'complete', routes=false, requested_at=requested_at, completed_at=captured_at, failed_nodes=failed.count)) %}
{{ dict(id=transaction, snapshot=snap) | to_json }}`;
  const scripts={
    [capture]:{
      alias:'Zigbee Mesh · Capturar topología',description:'Escaneo manual compartido, con bloqueo y cooldown; no se ejecuta al abrir la tarjeta.',
      mode:'single',max_exceeded:'silent',sequence:[
        {variables:{transaction:tx,requested_at:'{{ now().isoformat() }}',
          previous_requested_at:`{{ state_attr('${acquisition}', 'requested_at') | default('', true) }}`}},
        {condition:'template',value_template:`{{ as_timestamp(now()) - as_timestamp(previous_requested_at, 0) >= ${cooldown} }}`},
        {condition:'template',value_template:`{{ not is_state('${acquisition}', 'scanning') or as_timestamp(now()) - as_timestamp(previous_requested_at, 0) > ${timeout+30} }}`},
        publish('acquisition',acquisitionPayload('scanning')),
        {wait_template:`{{ is_state('${acquisition}', 'scanning') and state_attr('${acquisition}', 'transaction') == transaction }}`,timeout:{seconds:10},continue_on_timeout:false},
        {action:'mqtt.publish',data:{topic:`${baseTopic}/bridge/request/networkmap`,payload:"{{ dict(type='raw', routes=false, transaction=transaction) | to_json }}",qos:0,retain:false}},
        {wait_template:`{{ state_attr('${acquisition}', 'transaction') == transaction and not is_state('${acquisition}', 'scanning') }}`,timeout:{seconds:timeout},continue_on_timeout:true},
        {if:[{condition:'template',value_template:'{{ not wait.completed }}'}],then:[publish('acquisition',acquisitionPayload('error','Tiempo de espera agotado. Se conserva la última captura válida.'))]},
      ]},
    [accept]:{
      alias:'Zigbee Mesh · Procesar respuesta',description:'Solo acepta la transacción activa y conserva la última captura válida ante errores.',
      mode:'queued',max:10,max_exceeded:'silent',fields:{response:{required:true,selector:{object:{}}}},sequence:[
        {condition:'template',value_template:match},
        {variables:{transaction:'{{ response.transaction }}',requested_at:`{{ state_attr('${acquisition}', 'requested_at') }}`,captured_at:'{{ now().isoformat() }}'}},
        {choose:[{conditions:[{condition:'template',value_template:valid}],sequence:[
          publish('snapshot',snapshotPayload),
          {wait_template:`{{ is_state('${snapshot}', transaction) }}`,timeout:{seconds:10},continue_on_timeout:false},
          publish('acquisition',acquisitionPayload('ready')),
        ]}],default:[publish('acquisition',acquisitionPayload('error','Z2M devolvió un error o una topología no válida. Se conserva la captura anterior.'))]},
      ]},
  };
  const automation=[{
    id:automationId,alias:'Zigbee Mesh · Recibir topología',mode:'queued',max:10,max_exceeded:'silent',
    triggers:[{trigger:'mqtt',topic:`${baseTopic}/bridge/response/networkmap`}],
    conditions:[{condition:'template',value_template:`{{ trigger.payload_json is defined and trigger.payload_json is mapping and trigger.payload_json.get('transaction') == state_attr('${acquisition}', 'transaction') and is_state('${acquisition}', 'scanning') }}`}],
    actions:[{action:`script.${accept}`,data:{response:'{{ trigger.payload_json }}'}}],
  }];
  const device={identifiers:[`${namespace}_collector_v1`],name:'Zigbee Mesh Card',manufacturer:'Local project',model:'Snapshot collector v1'};
  const discovery=[
    {topic:`homeassistant/sensor/${namespace}_snapshot_v1/config`,payload:{
      name:'Topología',unique_id:`${namespace}_snapshot_v1`,default_entity_id:snapshot,device,
      state_topic:`${topic}/snapshot`,value_template:'{{ value_json.id }}',
      json_attributes_topic:`${topic}/snapshot`,json_attributes:['snapshot'],icon:'mdi:graph-outline',entity_category:'diagnostic',
    }},
    {topic:`homeassistant/sensor/${namespace}_acquisition_v1/config`,payload:{
      name:'Captura',unique_id:`${namespace}_acquisition_v1`,default_entity_id:acquisition,device,
      state_topic:`${topic}/acquisition`,value_template:'{{ value_json.state }}',
      json_attributes_topic:`${topic}/acquisition`,json_attributes:['transaction','requested_at','completed_at','error'],icon:'mdi:radar',entity_category:'diagnostic',
    }},
  ];
  return {namespace,baseTopic,topic,snapshotEntity:snapshot,acquisitionEntity:acquisition,captureScript:`script.${capture}`,
    automationId,scripts,automation,discovery,templates:{match,valid,snapshotPayload},cooldown,timeout};
}
