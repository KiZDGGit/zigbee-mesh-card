// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import { normalizeSnapshot, analyzeSnapshot, layoutGraph } from './model.js';
import { styles } from './styles.js';
import { branchMembers, branchColor, layoutBranches, placeLabels, graphBounds, validatedPins } from './layout.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleName={Coordinator:'Coordinador',Router:'Router / repetidor',EndDevice:'Dispositivo final',Unknown:'Tipo desconocido'};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${{
  mesh:'<circle cx="12" cy="12" r="3"/><circle cx="4" cy="5" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="5" cy="20" r="2"/><circle cx="20" cy="19" r="2"/><path d="m6 7 4 3m4 0 4-3M7 18l3-4m4 0 4 3"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
  theme:'<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z"/>',
}[name]||''}</svg>`;

export class ZigbeeMeshCard extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:'open'});this._query='';this._role='all';this._selected=null;
    this._zoom=1;this._pan={x:0,y:0};this._showLqi=false;this._showNeighbors=false;this._showLabels=true;this._mounted=false;
    this._layoutMode='branches';this._pins=new Map();this._layoutHistory=[];this._branchFocus=null;this._suppressClickUntil=0;
    this.shadowRoot.addEventListener('click',event=>this._click(event));
    this.shadowRoot.addEventListener('keydown',event=>{
      const node=event.target.closest?.('[data-node]');
      if(node && ['Enter',' '].includes(event.key)){event.preventDefault();this._select(node.dataset.node,true);}
      if(node&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
        event.preventDefault();this._rememberLayout();const p=this._positions.get(node.dataset.node),step=event.shiftKey?40:10;
        const next={x:Math.max(-10000,Math.min(10000,p.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0))),y:Math.max(-10000,Math.min(10000,p.y+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)))};
        this._positions.set(node.dataset.node,next);this._pins.set(node.dataset.node,next);this._saveLayout();this._select(node.dataset.node,true);
      }
      if(event.key==='Escape')this._select(null);
    });
    this.shadowRoot.addEventListener('input',event=>{
      if(event.target.id==='search'){this._query=event.target.value;this._drawGraph();}
    });
    this.shadowRoot.addEventListener('change',event=>{
      if(event.target.id==='role'){this._role=event.target.value;this._drawGraph();}
      if(event.target.id==='lqi'){this._showLqi=event.target.checked;this._drawGraph();}
      if(event.target.id==='neighbors'){this._showNeighbors=event.target.checked;this._drawGraph();}
      if(event.target.id==='labels'){this._showLabels=event.target.checked;this._drawGraph();}
      if(event.target.id==='layout'){this._layoutMode=event.target.value;this._layoutStorageKey=null;this._loadLayout();this._computePositions();this._fitView();this._drawGraph();this._drawSide();}
    });
    this.shadowRoot.addEventListener('wheel',event=>{
      if(event.ctrlKey && event.target.closest?.('.canvas')){event.preventDefault();this._changeZoom(event.deltaY>0?-.15:.15);}
    },{passive:false});
    this.shadowRoot.addEventListener('pointerdown',event=>this._pointerDown(event));
    this.addEventListener('pointermove',event=>this._pointerMove(event));
    this.addEventListener('pointerup',event=>this._finishDrag(event));
    this.addEventListener('pointercancel',event=>this._finishDrag(event));
    this.addEventListener('lostpointercapture',event=>this._finishDrag(event));
  }
  connectedCallback(){this._render();}
  disconnectedCallback(){clearInterval(this._statusTimer);this._statusTimer=null;cancelAnimationFrame(this._frame);this._finishDrag();}
  setConfig(config){
    if(!config?.entity && !config?.demo)throw new Error('Configura entity con una captura Zigbee Mesh v1.');
    if(config.refresh_script && !/^script\.[a-z0-9_]+$/.test(config.refresh_script))throw new Error('refresh_script debe ser una entidad script.');
    if(this._config && (config.entity!==this._config.entity || !!config.demo!==!!this._config.demo)){
      this._snapshot=this._previous=this._selected=this._entity=this._acquisition=this._captureScript=null;this._error=null;
      this._layoutStorageKey=null;this._branchFocus=null;
    }
    this._config={title:'Tu red, a la vista.',...config};this._render();
  }
  set hass(value){
    this._hass=value;
    const entity=value?.states?.[this._config?.entity];
    const acquisition=value?.states?.[this._config?.acquisition_entity];
    const script=value?.states?.[this._config?.refresh_script];
    const statusChanged=acquisition!==this._acquisition || script!==this._captureScript;
    this._acquisition=acquisition;this._captureScript=script;
    if(entity===this._entity){if(statusChanged)this._updateStatus();return;}
    this._entity=entity;
    if(entity?.attributes?.snapshot)this.setSnapshot(entity.attributes.snapshot);
    else {this._error=this._snapshot?'La entidad ya no aporta una captura. Se conserva la última válida.':null;this._render();}
  }
  getCardSize(){return 10;}
  getGridOptions(){return {columns:24,min_columns:12,rows:12,min_rows:8};}
  setSnapshot(input){
    try{
      const next=normalizeSnapshot(input);
      if(this._snapshot?.id!==next.id)this._previous=this._snapshot;
      this._finishDrag();this._snapshot=next;this._loadLayout();this._computePositions();this._error=null;
      this._findings=analyzeSnapshot(next,{previous:this._previous});
      if(!next.devices.some(d=>d.id===this._selected))this._selected=null;
      if(!next.devices.some(d=>d.id===this._branchFocus))this._branchFocus=null;
      this._fitView();
    }catch(error){this._error=error.message;}
    this._render();
  }
  _mount(){
    this.shadowRoot.innerHTML=`<style>${styles}</style><ha-card><div class="app">
      <header class="top"><div class="brand"><div class="brandmark">${icon('mesh',25)}</div><div><div class="eyebrow">Zigbee Mesh</div><div class="brandname">El mapa de tus conexiones</div></div></div>
      <div class="actions"><button class="button" data-action="theme" aria-label="Cambiar tema">${icon('theme',15)}</button><button class="button primary" data-action="refresh">${icon('refresh',14)}<span>Actualizar captura</span></button></div></header>
      <section class="hero"><h1></h1><p>Una red. Todos sus enlaces. Y lo que todavía no sabemos.</p></section>
      <div class="acquisition hint" role="status" aria-live="polite"></div><div class="error" role="alert" hidden></div><div class="content"></div>
      <footer class="footer"><span>Zigbee Mesh Card <code>0.3.0</code> · Capturas compartidas</span><span>Las posiciones son visuales, no ubicaciones físicas.</span></footer>
      </div></ha-card>`;
    this._mounted=true;
  }
  _render(){
    if(!this.isConnected)return;
    if(!this._mounted)this._mount();
    if(!this._statusTimer)this._statusTimer=setInterval(()=>this._updateStatus(),30000);
    this.shadowRoot.querySelector('h1').textContent=this._config?.title||'Tu red, a la vista.';
    const error=this.shadowRoot.querySelector('.error');error.hidden=!this._error;error.textContent=this._error||'';
    this._updateStatus();
    const area=this.shadowRoot.querySelector('.content');
    if(!this._snapshot){area.innerHTML='<div class="empty"><h2>Esperando una captura</h2><p>No se inicia ningún escaneo al abrir el mapa.<br>Conecta una entidad con el contrato snapshot v1.</p></div>';return;}
    const s=this._snapshot, routers=s.devices.filter(d=>d.role==='Router').length;
    const unknown=s.devices.filter(d=>d.role==='EndDevice' && s.parents[d.id].status!=='reported').length;
    area.innerHTML=`<div class="metrics">
      <div class="metric"><small>Dispositivos</small><strong>${s.devices.length}</strong><span>en esta captura</span></div>
      <div class="metric"><small>Routers</small><strong>${routers}</strong><span>repetidores reportados</span></div>
      <div class="metric"><small>Padres por aclarar</small><strong>${unknown}</strong><span>sin enlace único</span></div>
      <div class="metric"><small>Hallazgos</small><strong>${this._findings.length}</strong><span>para revisar</span></div></div>
      <div class="workbench"><section class="map-panel" aria-label="Mapa Zigbee"><div class="toolbar"><label class="search">${icon('search',15)}<input id="search" type="search" aria-label="Buscar dispositivo" placeholder="Buscar dispositivo…" value="${esc(this._query)}"></label>
      <select id="role" aria-label="Filtrar por rol"><option value="all">Todos los roles</option>${Object.entries(roleName).map(([v,n])=>`<option value="${v}" ${this._role===v?'selected':''}>${n}</option>`).join('')}</select><select id="layout" aria-label="Distribución"><option value="branches" ${this._layoutMode==='branches'?'selected':''}>Agrupar por router</option><option value="roles" ${this._layoutMode==='roles'?'selected':''}>Órbitas por rol</option></select></div>
      <div class="layout-bar"><span>Arrastra los nodos para ordenar la malla.</span><button class="back" data-action="undo-layout">Deshacer</button><button class="back" data-action="reset-layout">Restablecer posiciones</button></div>
      <div class="canvas"><div class="graph"></div><div class="map-tools"><button data-action="out" aria-label="Alejar">−</button><button data-action="reset" aria-label="Restablecer vista">↺</button><button data-action="in" aria-label="Acercar">+</button></div></div>
      <div style="display:flex;flex-wrap:wrap"><label class="toggle"><input id="neighbors" type="checkbox" ${this._showNeighbors?'checked':''}>Todos los vecinos</label><label class="toggle"><input id="labels" type="checkbox" ${this._showLabels?'checked':''}>Todos los nombres</label><label class="toggle"><input id="lqi" type="checkbox" ${this._showLqi?'checked':''}>LQI por enlace</label></div><div class="context" aria-live="polite"></div>
      <div class="map-foot"><div class="legend"><span><i class="swatch coordinator"></i>Coordinador</span><span><i class="swatch router"></i>Router</span><span><i class="swatch"></i>Final</span><span><i class="swatch unknown"></i>Sin tipo</span></div><span>${s.synthetic?'<span class="synthetic">Datos sintéticos</span>':s.scan.status==='partial'?`Captura parcial · ${s.scan.failed_nodes??s.devices.filter(d=>d.failed.length).length} consultas incompletas`:'Captura guardada'}</span></div></section>
      <aside><div class="side-panel"></div><p class="side-note">Captura: ${esc(new Date(s.capturedAt).toLocaleString('es-ES'))}<br>Línea continua: padre reportado. Discontinua: vecino o conflicto. LQI no equivale por sí solo a salud de red.</p></aside></div>`;
    this._drawGraph();this._drawSide();
  }
  _updateStatus(){
    const button=this.shadowRoot.querySelector('[data-action=refresh]'),status=this.shadowRoot.querySelector('.acquisition');
    if(!button)return;
    const acq=this._acquisition,age=(Date.now()-Date.parse(acq?.attributes?.requested_at))/1000;
    const timedOut=acq?.state==='scanning' && age>270 && this._captureScript?.state!=='on';
    const busy=this._requesting || this._captureScript?.state==='on' || (acq?.state==='scanning'&&!timedOut);
    const cooldown=Math.max(0,Math.ceil((this._config?.cooldown_seconds??300)-age));
    const canRefresh=this._config?.demo || (!!this._config?.refresh_script && !!this._hass && this._captureScript?.state==='off');
    button.disabled=!canRefresh || (!this._config?.demo && (busy||cooldown>0));
    button.querySelector('span').textContent=this._config?.demo?'Simular captura':busy?'Capturando…':cooldown>0?`Espera ${Math.ceil(cooldown/60)} min`:'Actualizar captura';
    button.title=this._config?.demo?'Genera otra captura sintética local':'Solicita un escaneo Z2M. Puede reducir temporalmente la respuesta de la red. Abrir esta tarjeta no escanea.';
    if(!status)return;
    status.style.marginBottom='14px';
    status.textContent=this._config?.demo?'':busy?'Consultando la malla. La última captura sigue visible.':timedOut?'La consulta anterior se interrumpió. Puedes solicitar otra captura.':acq?.state==='error'?`Consulta no completada: ${acq.attributes?.error||'sin detalle'}`:!canRefresh?'Recogida no configurada o no disponible. El mapa guardado se puede consultar.':'';
    if(!this._config?.demo && this._snapshot && Date.now()-Date.parse(this._snapshot.capturedAt)>4*3600000)
      status.textContent+=(status.textContent?' ':'')+'La captura tiene más de 4 horas; la topología puede haber cambiado.';
    status.hidden=!status.textContent;
  }
  async _refresh(){
    if(this.shadowRoot.querySelector('[data-action=refresh]')?.disabled)return;
    if(this._config?.demo){this.dispatchEvent(new CustomEvent('zigbee-mesh-refresh-requested',{bubbles:true,composed:true}));return;}
    this._requesting=true;this._updateStatus();
    try{
      await this._hass.callService('script','turn_on',{entity_id:this._config.refresh_script});
    }catch{
      this._error='No se pudo confirmar la solicitud. Comprueba el estado antes de repetirla.';
    }finally{this._requesting=false;this._render();}
  }
  _visibleIDs(){
    const scope=this._branchFocus?branchMembers(this._snapshot,this._branchFocus):null;
    return new Set(this._snapshot.devices.filter(d=>(!scope||scope.has(d.id))&&(this._role==='all'||d.role===this._role)&&(`${d.name} ${d.area||''} ${d.model||''}`).toLocaleLowerCase().includes(this._query.toLocaleLowerCase())).map(d=>d.id));
  }
  _computePositions(){
    this._positions=this._layoutMode==='roles'?layoutGraph(this._snapshot):layoutBranches(this._snapshot);
    for(const [id,p] of this._pins)if(this._positions.has(id))this._positions.set(id,{...p});
  }
  _loadLayout(){
    const network=this._snapshot.devices.filter(d=>d.role==='Coordinator').map(d=>d.id).sort().join(',')||'unknown-network';
    const base=JSON.stringify(['zigbee-mesh-layout-v1',this._hass?.user?.id||'local',this._config?.entity||'demo',network]);
    try{
      if(base!==this._layoutBaseKey){this._layoutBaseKey=base;const mode=localStorage.getItem(base+':mode');this._layoutMode=['branches','roles'].includes(mode)?mode:'branches';}
      const key=base+':'+this._layoutMode;
      if(key===this._layoutStorageKey)return;
      this._layoutStorageKey=key;this._pins=validatedPins(JSON.parse(localStorage.getItem(key)||'null'));this._layoutHistory=[];
      localStorage.setItem(base+':mode',this._layoutMode);this._layoutNotice='';
    }catch{this._pins=new Map();this._layoutNotice='El navegador no permite guardar la disposición.';}
  }
  _saveLayout(){
    try{localStorage.setItem(this._layoutStorageKey,JSON.stringify({version:1,positions:[...this._pins]}));this._layoutNotice='';}
    catch{this._layoutNotice='La disposición no se ha podido guardar en este navegador.';}
  }
  _rememberLayout(){this._layoutHistory.push(new Map(this._pins));if(this._layoutHistory.length>20)this._layoutHistory.shift();}
  _fitView(){
    const ids=this._visibleIDs(),positions=new Map([...this._positions].filter(([id])=>ids.has(id)));
    const devices=this._snapshot.devices.filter(d=>ids.has(d.id));
    this._bounds=graphBounds(positions,this._showLabels?placeLabels(devices,positions):new Map());
    this._zoom=1;this._pan={x:0,y:0};
  }
  _pointerDown(event){
    const svg=event.target.closest?.('.canvas svg');
    if(!svg||!this._snapshot||this._drag||event.button>0)return;
    const element=event.target.closest?.('[data-node],[data-label-node]'),id=element?.dataset.node||element?.dataset.labelNode;
    if(!id&&event.pointerType==='touch'&&this._zoom<=1)return;
    const matrix=svg.getScreenCTM()?.inverse();if(!matrix)return;
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);
    this._drag={id,pointerId:event.pointerId,matrix,point,clientX:event.clientX,clientY:event.clientY,origin:id?{...this._positions.get(id)}:{...this._pan},moved:false};
    if(id)event.preventDefault();
  }
  _pointerMove(event){
    const drag=this._drag;if(!drag||drag.pointerId!==event.pointerId)return;
    if(!drag.moved&&Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<4)return;
    if(!drag.moved){drag.moved=true;if(drag.id){this._rememberLayout();this._selected=drag.id;this._drawSide();}this.setPointerCapture(event.pointerId);}
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(drag.matrix),dx=point.x-drag.point.x,dy=point.y-drag.point.y;
    if(drag.id){
      const p={x:Math.max(-10000,Math.min(10000,drag.origin.x+dx)),y:Math.max(-10000,Math.min(10000,drag.origin.y+dy))};
      this._positions.set(drag.id,p);this._pins.set(drag.id,p);
    }else this._pan={x:drag.origin.x-dx,y:drag.origin.y-dy};
    if(!this._frame)this._frame=requestAnimationFrame(()=>{this._frame=null;this._drawGraph();});
  }
  _finishDrag(event){
    const drag=this._drag;if(!drag||(event&&event.pointerId!==drag.pointerId))return;
    this._drag=null;cancelAnimationFrame(this._frame);this._frame=null;
    if(drag.moved){this._suppressClickUntil=Date.now()+250;if(drag.id){this._saveLayout();this._drawSide();}this._drawGraph();}
    if(this.hasPointerCapture?.(drag.pointerId))this.releasePointerCapture(drag.pointerId);
  }
  _drawGraph(){
    const host=this.shadowRoot.querySelector('.graph');if(!host||!this._snapshot)return;
    const s=this._snapshot,ids=this._visibleIDs();
    const highlighted=this._selected?branchMembers(s,this._selected):new Set();
    if(this._showNeighbors&&this._selected)s.links.forEach(l=>{if(l.source===this._selected)highlighted.add(l.target);if(l.target===this._selected)highlighted.add(l.source);});
    const visibleLinks=s.links.filter(l=>ids.has(l.source)&&ids.has(l.target)&&(l.kind==='parent'||this._showNeighbors));
    const edges=visibleLinks.map(l=>{
      const a=this._positions.get(l.source),b=this._positions.get(l.target);
      const conflict=l.child&&s.parents[l.child]?.status==='conflict';
      const focus=l.kind==='parent'?highlighted.has(l.source)&&highlighted.has(l.target):l.source===this._selected||l.target===this._selected;
      const color=branchColor(s,l.parent||l.target);
      return `<g><line data-source="${esc(l.source)}" data-target="${esc(l.target)}" class="edge ${l.kind==='neighbor'?'neighbor':''} ${conflict?'conflict':''} ${l.lqi!==null&&l.lqi<50?'weak':''} ${this._selected?(focus?'focus':'dim'):''}" style="--branch-color:${color}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"><title>${esc(l.kind==='parent'?'Padre reportado':'Vecino reportado')} · LQI ${l.lqi??'desconocido'}</title></line>${this._showLqi?`<text class="lqi-label" x="${(a.x+b.x)/2}" y="${(a.y+b.y)/2}">${l.lqi??'?'}</text>`:''}</g>`;
    }).join('');
    const devices=s.devices.filter(d=>ids.has(d.id)),labels=placeLabels(devices,this._positions);
    const nodes=devices.map(d=>{
      const p=this._positions.get(d.id),r=d.role==='Coordinator'?34:d.role==='Router'?21:11;
      const selected=this._selected===d.id;
      const shape=d.role==='Router'?`<rect class="node-body" x="-${r}" y="-${r}" width="${r*2}" height="${r*2}" rx="9"/>`:`<circle class="node-body" r="${r}"/>`;
      const glyph=d.role==='Coordinator'?'<g class="node-glyph"><circle r="5"/><path d="M-15-6Q0-21 15-6M-11 0Q0-12 11 0M-5 16v-6h10v6"/></g>':d.role==='Router'?'<g class="node-glyph"><path d="M-9 5H9V-3H-9ZM-5-3v-6M5-3v-6M-5 1h1M1 1h4"/></g>':'';
      return `<g class="device ${d.role.toLowerCase()} ${d.availability==='offline'?'offline':''} ${this._selected&&!highlighted.has(d.id)?'dim':''}" style="--branch-color:${branchColor(s,d.id)}" data-node="${esc(d.id)}" role="button" tabindex="0" aria-label="${esc(d.name)}, ${roleName[d.role]}${this._pins.has(d.id)?', posición guardada':''}" aria-pressed="${selected}" transform="translate(${p.x},${p.y})">${selected?`<circle class="selected-halo" r="${r+9}"/>`:''}${shape}${glyph}${this._pins.has(d.id)?`<circle class="pin-mark" cx="${r-2}" cy="-${r-2}" r="3"/>`:''}<title>${esc(d.name)} · ${roleName[d.role]} · Arrastra para mover</title></g>`;
    }).join('');
    const names=devices.filter(d=>this._showLabels||d.id===this._selected||d.role==='Coordinator').map(d=>{
      const l=labels.get(d.id),p=this._positions.get(d.id),dim=this._selected&&!highlighted.has(d.id);
      return `<g class="label-group ${dim?'dim':''}" data-label-node="${esc(d.id)}">${l.leader?`<line class="label-leader" x1="${p.x}" y1="${p.y}" x2="${l.x+l.width/2}" y2="${l.y+l.height/2}"/>`:''}<rect class="label-bg" x="${l.x-3}" y="${l.y-2}" width="${l.width+6}" height="${l.height+4}" rx="4"/><text class="node-label" x="${l.x+l.width/2}" y="${l.y+12}">${l.lines.map((line,i)=>`<tspan x="${l.x+l.width/2}" dy="${i?16:0}">${esc(line)}</tspan>`).join('')}</text></g>`;
    }).join('');
    const bounds=this._bounds||graphBounds(this._positions,labels),w=bounds.width/this._zoom,h=bounds.height/this._zoom;
    host.innerHTML=`<svg style="touch-action:${this._zoom>1?'none':'pan-y'}" viewBox="${bounds.x+bounds.width/2-w/2+this._pan.x} ${bounds.y+bounds.height/2-h/2+this._pan.y} ${w} ${h}" role="group" aria-label="Topología Zigbee interactiva">${edges}${nodes}${names}</svg>`;
    this.shadowRoot.querySelector('.context').textContent=`${ids.size} de ${s.devices.length} dispositivos · ${visibleLinks.length} de ${s.links.length} enlaces${this._branchFocus?' · Solo rama seleccionada':''} · ${this._layoutNotice||`${this._pins.size} posiciones guardadas en este navegador`} · Vecinos: capa opcional`;
    const undo=this.shadowRoot.querySelector('[data-action=undo-layout]');if(undo)undo.disabled=!this._layoutHistory.length;
    const reset=this.shadowRoot.querySelector('[data-action=reset-layout]');if(reset)reset.disabled=!this._pins.size;
  }
  _drawSide(){
    const host=this.shadowRoot.querySelector('.side-panel');if(!host)return;
    const s=this._snapshot,d=s.devices.find(n=>n.id===this._selected);
    if(!d){host.innerHTML=`<div class="side-top"><div class="eyebrow" style="margin-bottom:10px">Observatorio</div><h2>Entender antes de actuar</h2><p>Hallazgos de esta captura. Selecciona un dispositivo para ver su evidencia.</p></div>${this._findings.map((f,i)=>`<button class="finding ${f.severity}" data-finding="${i}"><i class="finding-dot"></i><div><strong>${esc(f.title)}</strong><p>${esc(f.detail)}</p></div></button>`).join('')||'<div class="detail"><p class="hint">Sin hallazgos con estas reglas. No certifica una red sin problemas.</p></div>'}`;return;}
    const parent=s.parents[d.id];const name=id=>s.devices.find(n=>n.id===id)?.name||id;
    const children=s.devices.filter(n=>s.parents[n.id]?.id===d.id);
    const parentText=d.role==='Coordinator'?'No aplica':parent.status==='reported'?name(parent.id):parent.status==='conflict'?`En conflicto: ${parent.candidates.map(name).join(' / ')}`:'Desconocido · no se infiere';
    const links=s.links.filter(l=>l.source===d.id||l.target===d.id);
    host.innerHTML=`<div class="detail"><button class="back" data-action="back">← Todos los hallazgos</button><h2>${esc(d.name)}</h2><span class="role-tag">${roleName[d.role]}</span>${['Router','Coordinator'].includes(d.role)?`<div class="branch-actions"><button class="button" data-action="focus-branch">Ver solo esta rama</button>${this._branchFocus?'<button class="back" data-action="all-branches">Toda la red</button>':''}</div>`:''}<dl><dt>Padre según la captura</dt><dd>${esc(parentText)}</dd><dt>Modelo</dt><dd>${esc(d.model||'No informado')}</dd><dt>Disponibilidad reportada</dt><dd>${esc({unknown:'Sin dato',online:'Disponible',offline:'No disponible'}[d.availability])}</dd><dt>Zona / alimentación</dt><dd>${esc(d.area||'Sin zona')} · ${esc(d.power||'No informada')}</dd><dt>Identificador</dt><dd>${esc(d.id)}</dd><dt>Posición visual</dt><dd>${this._pins.has(d.id)?'Guardada manualmente en este navegador':'Distribución automática'} · no cambia la red</dd></dl>${['Router','Coordinator'].includes(d.role)?`<h2 style="font-size:12px">Hijos reportados · ${children.length}</h2><div class="children-list">${children.map(child=>`<div class="link-row"><button data-node-link="${esc(child.id)}">${esc(child.name)}</button><span class="chip">${roleName[child.role]}</span></div>`).join('')||'<p class="hint">Ningún hijo reportado en esta captura.</p>'}</div>`:''}<h2 style="font-size:12px;margin-top:18px">Enlaces reportados · ${links.length}</h2><div class="links-list">${links.map(l=>{
      const other=l.source===d.id?l.target:l.source;
      return `<div class="link-row"><div><button data-node-link="${esc(other)}">${esc(name(other))}</button><p class="hint">${esc(name(l.source))} → ${esc(name(l.target))}</p><p class="hint">${l.kind==='parent'?'Relación padre/hijo':'Vecino · sin ruta inferida'}</p></div><span class="chip">LQI ${l.lqi??'?'}</span></div>`;
    }).join('')||'<p class="hint">No hay enlaces reportados. No demuestra aislamiento.</p>'}</div><p class="hint" style="margin-top:14px">El destino de la flecha es quien reporta al vecino. No representa el recorrido de un mensaje.</p></div>`;
  }
  _select(id,restoreFocus=false){
    if(this._branchFocus&&(!id||!branchMembers(this._snapshot,this._branchFocus).has(id))){this._branchFocus=null;this._fitView();}
    this._selected=id;this._drawGraph();this._drawSide();if(restoreFocus)[...this.shadowRoot.querySelectorAll('[data-node]')].find(el=>el.dataset.node===id)?.focus();
  }
  _changeZoom(delta){this._zoom=Math.max(.5,Math.min(4,this._zoom+delta));this._drawGraph();}
  _click(event){
    const target=event.target.closest?.('[data-action],[data-node],[data-label-node],[data-node-link],[data-finding]');if(!target)return;
    if(Date.now()<this._suppressClickUntil&&(target.dataset.node||target.dataset.labelNode))return;
    if(target.dataset.node){this._select(target.dataset.node);return;}
    if(target.dataset.labelNode){this._select(target.dataset.labelNode);return;}
    if(target.dataset.nodeLink){this._select(target.dataset.nodeLink);return;}
    if(target.dataset.finding!==undefined){const id=this._findings[Number(target.dataset.finding)]?.ids[0];if(id)this._select(id);return;}
    switch(target.dataset.action){
      case 'theme':this.setAttribute('theme',this.getAttribute('theme')==='dark'?'light':'dark');break;
      case 'back':this._select(null);break;
      case 'in':this._changeZoom(.2);break;
      case 'out':this._changeZoom(-.2);break;
      case 'reset':this._fitView();this._drawGraph();break;
      case 'reset-layout':this._rememberLayout();this._pins.clear();this._computePositions();this._saveLayout();this._fitView();this._drawGraph();this._drawSide();break;
      case 'undo-layout':if(this._layoutHistory.length){this._pins=this._layoutHistory.pop();this._computePositions();this._saveLayout();this._drawGraph();this._drawSide();}break;
      case 'focus-branch':this._branchFocus=this._selected;this._role='all';this._query='';this._fitView();this._render();break;
      case 'all-branches':this._branchFocus=null;this._fitView();this._render();break;
      case 'refresh':void this._refresh();break;
    }
  }
}
if(!customElements.get('zigbee-mesh-card'))customElements.define('zigbee-mesh-card',ZigbeeMeshCard);
window.customCards=window.customCards||[];
if(!window.customCards.some(card=>card.type==='zigbee-mesh-card'))window.customCards.push({type:'zigbee-mesh-card',name:'Zigbee Mesh Card',description:'Malla Zigbee por capturas, roles y evidencia de enlaces.',preview:false});
