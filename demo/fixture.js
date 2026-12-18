// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
/** Invented addresses, names and measurements. No data from a real home. */
export function createFixture() {
  const node=(id,name,type,extra={})=>({ieeeAddr:`demo-${id}`,friendlyName:name,type,...extra});
  const nodes=[node('coordinator','Coordinador','Coordinator',{definition:{model:'Adaptador de ejemplo'}}),
    node('r1','Enchufe · salón','Router',{area:'Salón',powerSource:'Red eléctrica'}),
    node('r2','Lámpara · estudio','Router',{area:'Estudio',powerSource:'Red eléctrica'}),
    node('r3','Enchufe · pasillo','Router',{area:'Pasillo',powerSource:'Red eléctrica'}),
    node('r4','Repetidor · cocina','Router',{area:'Cocina',powerSource:'Red eléctrica',failed:['lqi']}),
    ...[['e1','Temperatura salón','Salón'],['e2','Movimiento salón','Salón'],['e3','Ventana salón','Salón'],
      ['e4','Puerta principal','Entrada'],['e5','Humedad cocina','Cocina'],['e6','Movimiento pasillo','Pasillo'],
      ['e7','Temperatura estudio','Estudio'],['e8','Botón escritorio','Estudio'],['e9','Ventana cocina','Cocina'],
      ['e10','Sensor terraza','Terraza'],['e11','Sensor habitación','Habitación'],['e12','Botón auxiliar','Entrada']]
      .map(([id,name,area])=>node(id,name,'EndDevice',{area,powerSource:'Batería',availability:id==='e10'?'offline':'unknown'})),
    node('u1','Dispositivo sin tipo','Unknown')];
  const edge=(from,to,lqi,relationship)=>({source:{ieeeAddr:`demo-${from}`},target:{ieeeAddr:`demo-${to}`},lqi,relationship});
  const links=[edge('r1','coordinator',190,2),edge('r2','coordinator',160,2),edge('r3','coordinator',205,2),
    edge('r1','r2',110,2),edge('r2','r3',128,2),edge('r3','r4',42,2),
    ...[['e1','r1',172],['e2','r1',145],['e3','r1',104],['e4','r3',186],['e5','r4',67],
      ['e6','r3',153],['e7','r2',159],['e8','r2',118],['e9','r4',81],['e12','r2',120],['e12','r3',99]]
      .map(([from,to,lqi])=>edge(from,to,lqi,1))];
  return {schema_version:1,id:'synthetic-01',captured_at:new Date().toISOString(),synthetic:true,
    source:'zigbee2mqtt',topology:{nodes,links},scan:{status:'partial',routes:false},
    metadata:{note:'Fixture sintético. No representa una vivienda ni una red reales.'}};
}
