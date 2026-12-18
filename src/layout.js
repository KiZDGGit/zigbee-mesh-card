// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
/** Presentation only. Never infer parents or modify topology from visual proximity. */
export function branchMembers(snapshot,id,{ancestors=true}={}) {
  const found=new Set([id]);
  let changed=true;
  while(changed){changed=false;for(const d of snapshot.devices){if(snapshot.parents[d.id]?.id&&found.has(snapshot.parents[d.id].id)&&!found.has(d.id)){found.add(d.id);changed=true;}}}
  if(ancestors){let parent=snapshot.parents[id]?.id;while(parent&&!found.has(parent)){found.add(parent);parent=snapshot.parents[parent]?.id;}}
  return found;
}

export function branchColor(snapshot,id) {
  const d=snapshot.devices.find(n=>n.id===id);
  const parent=snapshot.parents[id]?.id;
  const key=d?.role==='Router'?id:parent||id;
  if(d?.role==='Coordinator')return 'var(--accent)';
  if(d?.role!=='Router'&&snapshot.devices.find(n=>n.id===parent)?.role==='Coordinator')return 'var(--accent)';
  if(!parent&&d?.role!=='Router')return 'var(--muted)';
  let hash=0;for(const ch of key)hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
  const palette=['#257c76','#9360a9','#3a78a6','#9a7627','#ad6260','#608544','#487da0','#a26987'];
  return palette[(hash>>>0)%palette.length];
}

export function layoutBranches(snapshot) {
  const positions=new Map(),placed=new Set();
  const routers=snapshot.devices.filter(d=>d.role==='Router');
  const columnCount=routers.length>10?4:routers.length>4?3:2;
  const coordinators=snapshot.devices.filter(d=>d.role==='Coordinator');
  coordinators.forEach((d,i)=>{positions.set(d.id,{x:150+(columnCount-1)*150+i*170,y:65});placed.add(d.id);});
  const groups=routers.map(router=>({router,children:snapshot.devices.filter(d=>!['Router','Coordinator'].includes(d.role)&&snapshot.parents[d.id]?.id===router.id)}));
  // Tallest branches first, then stable IDs; compact masonry keeps large families together.
  groups.sort((a,b)=>b.children.length-a.children.length||a.router.id.localeCompare(b.router.id));
  const columns=Array(columnCount).fill(185);
  for(const {router,children} of groups){
    const column=columns.indexOf(Math.min(...columns)),x=150+column*300,y=columns[column];
    positions.set(router.id,{x,y});placed.add(router.id);
    children.forEach((child,i)=>{
      const row=Math.floor(i/2),offset=children.length===1?0:(i%2===0?-76:76);
      positions.set(child.id,{x:x+offset,y:y+95+row*88});placed.add(child.id);
    });
    columns[column]+=children.length?180+(Math.ceil(children.length/2)-1)*88:108;
  }
  // Direct coordinator children and unknown/conflicting parents are separate visual sections.
  const rest=snapshot.devices.filter(d=>!placed.has(d.id));
  const base=Math.max(150,...columns)+30;
  rest.forEach((d,i)=>positions.set(d.id,{x:90+(i%Math.max(3,columnCount*2))*145,y:base+Math.floor(i/Math.max(3,columnCount*2))*100}));
  return positions;
}

export function wrapName(value,max=18) {
  const words=String(value).slice(0,240).split(/\s+/),lines=[];
  let current='';
  for(let word of words){
    if(current&&current.length+1+word.length>max){lines.push(current);current='';}
    while(word.length>max){if(current){lines.push(current);current='';}lines.push(word.slice(0,max));word=word.slice(max);}
    if(word)current=current?current+' '+word:word;
  }
  if(current||!lines.length)lines.push(current);
  if(String(value).length>240)lines[lines.length-1]+='…';
  return lines;
}

const overlaps=(a,b)=>a.x<b.x+b.width+4&&a.x+a.width+4>b.x&&a.y<b.y+b.height+4&&a.y+a.height+4>b.y;
export function placeLabels(devices,positions) {
  const labels=new Map(),occupied=[];
  const obstacles=devices.map(d=>{const p=positions.get(d.id),r=d.role==='Coordinator'?36:d.role==='Router'?24:14;return {id:d.id,x:p.x-r,y:p.y-r,width:2*r,height:2*r};});
  const ordered=[...devices].sort((a,b)=>(a.role==='Coordinator'?-2:a.role==='Router'?-1:0)-(b.role==='Coordinator'?-2:b.role==='Router'?-1:0)||a.id.localeCompare(b.id));
  for(const d of ordered){
    const p=positions.get(d.id),r=d.role==='Coordinator'?34:d.role==='Router'?21:11,lines=wrapName(d.name),width=Math.max(30,...lines.map(x=>x.length*7.8)),height=lines.length*16;
    let chosen;
    for(const gap of [8,25,48,80,120,180,260,400]){
      const candidates=[{x:p.x-width/2,y:p.y+r+gap},{x:p.x-width/2,y:p.y-r-gap-height},{x:p.x+r+gap,y:p.y-height/2},{x:p.x-r-gap-width,y:p.y-height/2}];
      chosen=candidates.map(c=>({...c,width,height})).find(c=>!occupied.some(o=>overlaps(c,o))&&!obstacles.some(o=>o.id!==d.id&&overlaps(c,o)));
      if(chosen)break;
    }
    chosen||={x:p.x+24,y:p.y+24,width,height};
    labels.set(d.id,{...chosen,lines,leader:Math.abs(chosen.x+width/2-p.x)>width/2+20||Math.abs(chosen.y-p.y)>r+30});occupied.push(chosen);
  }
  return labels;
}

export function graphBounds(positions,labels=new Map()) {
  const points=[...positions.values()];
  if(!points.length)return {x:0,y:0,width:900,height:850};
  const left=[...points.map(p=>p.x-45),...[...labels.values()].map(l=>l.x)],right=[...points.map(p=>p.x+45),...[...labels.values()].map(l=>l.x+l.width)];
  const top=[...points.map(p=>p.y-45),...[...labels.values()].map(l=>l.y)],bottom=[...points.map(p=>p.y+45),...[...labels.values()].map(l=>l.y+l.height)];
  const x=Math.min(...left)-35,y=Math.min(...top)-35;
  return {x,y,width:Math.max(500,Math.max(...right)-x+35),height:Math.max(450,Math.max(...bottom)-y+35)};
}

export function validatedPins(value) {
  if(!value||value.version!==1||!Array.isArray(value.positions))return new Map();
  return new Map(value.positions.slice(0,2000).filter(row=>Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&row[1]&&Number.isFinite(row[1].x)&&Number.isFinite(row[1].y)&&Math.abs(row[1].x)<=10000&&Math.abs(row[1].y)<=10000));
}
