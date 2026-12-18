// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {createCollector} from './collector.js';

/** One HA package. Startup can announce sensors, but cannot request a scan. */
export function createInstallation(options={}) {
  const c=createCollector(options), setup=`${c.namespace}_setup`;
  const configuration={
    script:{...c.scripts,[setup]:{
      alias:'Zigbee Mesh · Crear sensores',mode:'single',
      description:'Publica únicamente discovery MQTT; no solicita capturas ni modifica el último mapa.',
      sequence:c.discovery.map(({topic,payload})=>({action:'mqtt.publish',data:{
        // Quote the JSON as a Jinja string so HA does not evaluate discovery's
        // value_json templates while executing this script.
        topic,payload:'{{ '+JSON.stringify(JSON.stringify(payload))+' | from_json | to_json }}',qos:1,retain:true,
      }})),
    }},
    automation:[...c.automation,{
      id:`${c.namespace}_discovery_v1`,alias:'Zigbee Mesh · Preparar sensores',mode:'single',
      triggers:[{trigger:'homeassistant',event:'start'},
        {trigger:'mqtt',topic:'homeassistant/status',payload:'online'}],
      actions:[{action:`script.${setup}`}],
    }],
  };
  return {configuration,setupScript:`script.${setup}`,discovery:c.discovery,
    card:{type:'custom:zigbee-mesh-card',entity:c.snapshotEntity,
      acquisition_entity:c.acquisitionEntity,refresh_script:c.captureScript,
      cooldown_seconds:c.cooldown,title:'Mi red Zigbee'}};
}
