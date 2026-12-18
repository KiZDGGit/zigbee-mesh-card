// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
/** Pure model: never performs I/O, scans or changes device state. */
export const ROLES = ['Coordinator', 'Router', 'EndDevice', 'Unknown'];
const address = (node) => typeof node === 'string' ? node : node?.ieeeAddr;
const finiteLqi = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 255 ? value : null;

export function normalizeSnapshot(input) {
  if (!input || input.schema_version !== 1) throw new Error('Formato de captura no compatible (schema_version: 1).');
  if (!Number.isFinite(Date.parse(input.captured_at))) throw new Error('La captura necesita una fecha válida.');
  const raw = input.topology;
  if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.links)) throw new Error('La captura necesita nodes y links.');
  if (raw.nodes.length > 2000 || raw.links.length > 20000) throw new Error('Captura demasiado grande para esta versión.');
  const seen = new Set();
  const devices = raw.nodes.map(n => {
    if (!n.ieeeAddr || typeof n.ieeeAddr !== 'string' || seen.has(n.ieeeAddr)) throw new Error('Identificador de dispositivo ausente o duplicado.');
    seen.add(n.ieeeAddr);
    return {
      id:n.ieeeAddr, name:n.friendlyName || n.ieeeAddr,
      role:ROLES.includes(n.type) ? n.type : 'Unknown',
      model:n.definition?.model || n.modelID || null,
      vendor:n.definition?.vendor || n.manufacturerName || null,
      area:n.area || null, power:n.powerSource || null,
      lastSeen:n.lastSeen ?? null,
      availability: ['online','offline'].includes(n.availability) ? n.availability : 'unknown',
      failed:Array.isArray(n.failed) ? n.failed : [],
    };
  }).sort((a,b) => a.id.localeCompare(b.id));
  const links = [];
  const rejected = [];
  raw.links.forEach((link,index) => {
    const source=address(link.source), target=address(link.target);
    if (!seen.has(source) || !seen.has(target) || source === target) { rejected.push(index); return; }
    // Z2M: target's neighbor table reports source. 1 = source is target's child.
    const relationship = link.relationship;
    let child=null,parent=null;
    if (relationship === 1) { child=source; parent=target; }
    else if (relationship === 0) { child=target; parent=source; }
    links.push({id:`${source}>${target}:${index}`,source,target,
      kind:child ? 'parent' : 'neighbor', child,parent,
      lqi:finiteLqi(link.lqi ?? link.linkquality),
      routes:Array.isArray(link.routes) ? link.routes : [],
      evidence:'neighbor_table',relationship:relationship ?? null,
    });
  });
  const parents = {};
  const roleById=new Map(devices.map(d=>[d.id,d.role]));
  const candidatesByChild=new Map();
  links.forEach(l=>{
    if(l.child){if(!candidatesByChild.has(l.child))candidatesByChild.set(l.child,new Set());candidatesByChild.get(l.child).add(l.parent);}
  });
  devices.forEach(device => {
    const candidates=[...(candidatesByChild.get(device.id)||[])];
    const valid=candidates.filter(id => ['Router','Coordinator'].includes(roleById.get(id)));
    // Conflicting records are retained as evidence, never resolved using max LQI.
    parents[device.id]={id:candidates.length===1 && valid.length===1 ? valid[0] : null,
      status:candidates.length>1 ? 'conflict' : valid.length===1 ? 'reported' : 'unknown', candidates};
  });
  return {schemaVersion:1, id:input.id || input.captured_at, capturedAt:input.captured_at,
    synthetic:input.synthetic===true, source:input.source || 'zigbee2mqtt', devices,links,parents,
    rejectedLinks:rejected, scan:input.scan || {}, metadata:input.metadata || {}};
}

export function analyzeSnapshot(snapshot, {now=Date.now(), previous=null, staleMinutes=240}={}) {
  const findings=[];
  const add=(code,severity,title,detail,ids=[]) => findings.push({code,severity,title,detail,ids});
  const age=now-Date.parse(snapshot.capturedAt);
  if (age > staleMinutes*60000) add('stale','notice','La captura ha envejecido',
    'La topología puede haber cambiado. Su antigüedad no implica una avería de la red.');
  if (age < -60000) add('clock','notice','Revisar la fecha de captura','La captura está en el futuro respecto al reloj de este navegador.');
  const coordinators=snapshot.devices.filter(d=>d.role==='Coordinator');
  if (coordinators.length!==1) add('coordinator','notice','Coordinador sin identificar de forma única','Se esperaba un coordinador en esta captura; no se inventará uno.');
  if (snapshot.rejectedLinks.length) add('dangling','notice','Enlaces incompletos omitidos',
    `${snapshot.rejectedLinks.length} enlaces apuntan a nodos ausentes o a sí mismos. Revisar la respuesta original.`);
  const childrenByRouter=new Map();
  snapshot.devices.filter(d=>d.role==='EndDevice').forEach(d=>{
    const p=snapshot.parents[d.id].id;if(!p)return;
    if(!childrenByRouter.has(p))childrenByRouter.set(p,[]);childrenByRouter.get(p).push(d);
  });
  snapshot.devices.forEach(device => {
    const parent=snapshot.parents[device.id];
    if (device.failed.length) add('scan-failed','warning',`${device.name}: consulta incompleta`,
      `No respondieron: ${device.failed.join(', ')}. No equivale a dispositivo desconectado.`,[device.id]);
    if (parent.status==='conflict') add('parent-conflict','warning',`${device.name}: padres en conflicto`,
      'Varias tablas reportan padres distintos. Se conservan los candidatos sin escoger uno.',[device.id]);
    else if (device.role==='EndDevice' && parent.status==='unknown') add('parent-unknown','notice',`${device.name}: padre desconocido`,
      'No hay una relación padre/hijo válida en la captura. Puede estar dormido; no se conectará al coordinador por defecto.',[device.id]);
    if (previous && parent.id && previous.parents[device.id]?.id && parent.id!==previous.parents[device.id].id)
      add('parent-change','notice',`${device.name}: cambio de padre reportado`,
        'El padre difiere respecto a la captura anterior. Puede ser una reorganización normal.',[device.id]);
    if (device.role==='Router') {
      const children=childrenByRouter.get(device.id)||[];
      if (children.length>=3) add('branch','notice',`${device.name}: ${children.length} hijos reportados`,
        'Esta rama merece atención si falla el router. El mapa no demuestra ausencia de cobertura alternativa.',[device.id,...children.map(d=>d.id)]);
    }
  });
  // Only surface low LQI as a hint with a reproducible threshold, never health scoring.
  const low=snapshot.links.filter(l=>l.lqi!==null && l.lqi<50);
  if (low.length) add('low-lqi','notice',`${low.length} enlaces con LQI inferior a 50`,
    'Umbral orientativo de esta demo, no un diagnóstico. Contrastar fabricante, dirección, mensajes perdidos y varias capturas.',[...new Set(low.flatMap(l=>[l.source,l.target]))]);
  return findings;
}

export function layoutGraph(snapshot) {
  // Deterministic role rings: a physical location or routing hierarchy is never inferred.
  const positions=new Map();
  const groups=[['Coordinator',0],['Router',195],['EndDevice',330],['Unknown',380]];
  groups.forEach(([role,radius]) => {
    const nodes=snapshot.devices.filter(d=>d.role===role);
    nodes.forEach((node,index) => {
      const angle=(index/Math.max(1,nodes.length))*Math.PI*2-Math.PI/2 + (role==='EndDevice' ? .16 : 0);
      const r=role==='Coordinator' && nodes.length>1 ? 60 : radius;
      positions.set(node.id,{x:450+Math.cos(angle)*r,y:425+Math.sin(angle)*r});
    });
  });
  return positions;
}
