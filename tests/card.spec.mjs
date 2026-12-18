// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).hostname==='127.0.0.1')return route.continue();
    throw new Error('Unexpected nonlocal request');
  });
  await page.goto('/demo/');
  await expect(page.locator('zigbee-mesh-card .device')).toHaveCount(18);
});

test('synthetic desktop view renders without runtime errors',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.reload();
  await expect(page.getByText('Datos sintéticos')).toBeVisible();
  await expect(page.locator('zigbee-mesh-card .device.router')).toHaveCount(4);
  await page.screenshot({path:'artifacts/demo-desktop.png',fullPage:true});
  expect(errors).toEqual([]);
});

test('unknown parent and conflicting parents remain visible as uncertainty',async({page})=>{
  await test.step('keyboard selects an unknown-parent device',async()=>{
    await page.locator('[data-node="demo-e10"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.detail')).toContainText('Desconocido · no se infiere');
  });
  await test.step('keyboard focus survives the map redraw',async()=>{
    await expect(page.locator('[data-node="demo-e10"]')).toBeFocused();
  });
  await test.step('another node can be selected after keyboard selection',async()=>{
    await page.locator('[data-node="demo-e12"] .node-body').click();
    await expect(page.locator('.detail')).toContainText('En conflicto:');
  });
});

test('filters actually remove unrelated nodes and never fabricate edges',async({page})=>{
  await page.getByRole('searchbox').fill('terraza');
  await expect(page.locator('.device')).toHaveCount(1);
  await expect(page.locator('.edge')).toHaveCount(0);
  await page.getByRole('searchbox').fill('');
  await page.getByLabel('Filtrar por rol').selectOption('Router');
  await expect(page.locator('.device')).toHaveCount(4);
});

test('invalid update preserves last good snapshot and names are escaped',async({page})=>{
  await page.evaluate(async()=>{
    const {createFixture}=await import('/demo/fixture.js');
    const fixture=createFixture();fixture.topology.nodes[0].friendlyName='<img src=x onerror=alert(1)>';
    const card=document.querySelector('zigbee-mesh-card');card.setSnapshot(fixture);card.setSnapshot({schema_version:2});
  });
  await expect(page.locator('.device')).toHaveCount(18);
  await expect(page.getByRole('alert')).toContainText('no compatible');
  await expect(page.locator('zigbee-mesh-card img')).toHaveCount(0);
});

test('mobile layout, dark theme and simulated refresh work locally',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Cambiar tema'}).click();
  await expect(page.locator('zigbee-mesh-card')).toHaveAttribute('theme','dark');
  const before=await page.locator('zigbee-mesh-card').evaluate(el=>el._snapshot.id);
  await page.getByRole('button',{name:'Simular captura'}).click();
  expect(await page.locator('zigbee-mesh-card').evaluate(el=>el._snapshot.id)).not.toBe(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({path:'artifacts/demo-mobile.png',fullPage:true});
});

test('HA mode never scans on mount or unrelated hass changes',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {createFixture}=await import('/demo/fixture.js');
    const card=document.querySelector('zigbee-mesh-card');card.setConfig({entity:'sensor.synthetic_mesh'});
    let calls=0;const state={attributes:{snapshot:createFixture()}};
    const hass={states:{'sensor.synthetic_mesh':state},callService:()=>{calls++;}};
    card.hass=hass;const snapshot=card._snapshot;
    card.hass={...hass,states:{...hass.states,'sensor.unrelated':{state:'on'}}};
    return {calls,same:snapshot===card._snapshot,disabled:card.shadowRoot.querySelector('[data-action=refresh]').disabled};
  });
  expect(result).toEqual({calls:0,same:true,disabled:true});
});

test('configured refresh is explicit and acquisition errors preserve the displayed snapshot',async({page})=>{
  await page.evaluate(async()=>{
    const {createFixture}=await import('/demo/fixture.js');
    const card=document.querySelector('zigbee-mesh-card'),snapshot=createFixture();snapshot.synthetic=false;
    card.setConfig({entity:'sensor.mesh',acquisition_entity:'sensor.acq',refresh_script:'script.capture'});
    window.calls=[];
    window.mockHass={states:{'sensor.mesh':{attributes:{snapshot}},'sensor.acq':{state:'idle',attributes:{}},'script.capture':{state:'off'}},
      callService:async(...args)=>{window.calls.push(args);}};
    card.hass=window.mockHass;
  });
  expect(await page.evaluate(()=>window.calls)).toEqual([]);
  await page.getByRole('button',{name:'Actualizar captura'}).click();
  expect(await page.evaluate(()=>window.calls)).toEqual([['script','turn_on',{entity_id:'script.capture'}]]);
  await page.evaluate(()=>{
    const card=document.querySelector('zigbee-mesh-card');window.originalSnapshot=card._snapshot;
    window.mockHass.states['sensor.acq']={state:'scanning',attributes:{requested_at:new Date().toISOString()}};
    card.hass={...window.mockHass};
  });
  await expect(page.getByRole('button',{name:'Capturando…'})).toBeDisabled();
  await page.evaluate(()=>{
    window.mockHass.states['sensor.acq']={state:'error',attributes:{requested_at:new Date().toISOString(),error:'Tiempo agotado'}};
    document.querySelector('zigbee-mesh-card').hass={...window.mockHass};
  });
  await expect(page.getByRole('status')).toContainText('Tiempo agotado');
  expect(await page.evaluate(()=>document.querySelector('zigbee-mesh-card')._snapshot===window.originalSnapshot)).toBe(true);
  await expect(page.locator('.device')).toHaveCount(18);
});

test('cooldown from shared acquisition state disables refresh without a browser-local timer',async({page})=>{
  await page.evaluate(async()=>{
    const {createFixture}=await import('/demo/fixture.js');const card=document.querySelector('zigbee-mesh-card');
    card.setConfig({entity:'sensor.mesh',acquisition_entity:'sensor.acq',refresh_script:'script.capture'});
    card.hass={states:{'sensor.mesh':{attributes:{snapshot:createFixture()}},'sensor.acq':{state:'ready',attributes:{requested_at:new Date(Date.now()-60000).toISOString()}},'script.capture':{state:'off'}},callService:()=>{throw new Error('Must not execute');}};
  });
  await expect(page.getByRole('button',{name:/Espera/})).toBeDisabled();
});

test('built module runs independently and dev server hides private paths',async({page,request})=>{
  const response=await request.get('/demo/%2f..%2f.private/access.json');expect(response.status()).toBe(404);
  const existing=await request.get('/demo/%2f..%2fpackage.json');expect(existing.status()).toBe(404);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/demo/host.html');
  await page.evaluate(async()=>{
    await customElements.whenDefined('zigbee-mesh-card');
    document.querySelector('zigbee-mesh-card').setConfig({entity:'sensor.synthetic_mesh'});
  });
  await expect(page.getByText('Esperando una captura')).toBeVisible();
  expect(errors).toEqual([]);
});

async function dragNode(page,id,dx=65,dy=35){
  const box=await page.locator(`[data-node="${id}"] .node-body`).boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width/2+dx,box.y+box.height/2+dy,{steps:10});await page.mouse.up();
}

test('dragged nodes keep their links attached and survive reload and a new snapshot',async({page})=>{
  await page.getByLabel('Todos los vecinos').check();
  const original=await page.locator('[data-node="demo-r1"]').getAttribute('transform');
  await dragNode(page,'demo-r1');
  const moved=await page.locator('[data-node="demo-r1"]').getAttribute('transform');expect(moved).not.toBe(original);
  const attached=await page.locator('zigbee-mesh-card').evaluate(card=>{
    const p=card._positions.get('demo-r1');
    return [...card.shadowRoot.querySelectorAll('.edge')].filter(l=>l.dataset.source==='demo-r1'||l.dataset.target==='demo-r1').every(l=>l.dataset.source==='demo-r1'?+l.getAttribute('x1')===p.x&&+l.getAttribute('y1')===p.y:+l.getAttribute('x2')===p.x&&+l.getAttribute('y2')===p.y);
  });expect(attached).toBe(true);
  await page.getByRole('button',{name:'Simular captura'}).click();
  await expect(page.locator('[data-node="demo-r1"]')).toHaveAttribute('transform',moved);
  await page.reload();await expect(page.locator('[data-node="demo-r1"]')).toHaveAttribute('transform',moved);
});

test('undo, reset positions and keyboard movement preserve topology',async({page})=>{
  const original=await page.locator('[data-node="demo-e1"]').getAttribute('transform');
  await dragNode(page,'demo-e1');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await expect(page.locator('[data-node="demo-e1"]')).toHaveAttribute('transform',original);
  await page.locator('[data-node="demo-e1"]').focus();await page.keyboard.press('ArrowRight');
  expect(await page.locator('[data-node="demo-e1"]').getAttribute('transform')).not.toBe(original);
  await page.getByRole('button',{name:'Restablecer posiciones'}).click();
  await expect(page.locator('[data-node="demo-e1"]')).toHaveAttribute('transform',original);
  const parent=await page.locator('zigbee-mesh-card').evaluate(card=>card._snapshot.parents['demo-e1'].id);
  expect(parent).toBe('demo-r1');
});

test('all names remain visible and router focus isolates reported children only',async({page})=>{
  await expect(page.locator('.node-label')).toHaveCount(18);
  await page.getByLabel('Todos los vecinos').check();await expect(page.locator('.node-label')).toHaveCount(18);
  await page.locator('[data-node="demo-r1"] .node-body').click();
  await expect(page.locator('.children-list [data-node-link]')).toHaveCount(3);
  await page.getByRole('button',{name:'Ver solo esta rama'}).click();
  await expect(page.locator('.device')).toHaveCount(4);
  await expect(page.locator('[data-node="demo-e10"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Toda la red',exact:true}).click();await expect(page.locator('.device')).toHaveCount(18);
});

test('saved positions from another network do not leak into this layout',async({page})=>{
  const original=await page.locator('[data-node="demo-r1"]').getAttribute('transform');
  await dragNode(page,'demo-r1');const moved=await page.locator('[data-node="demo-r1"]').getAttribute('transform');
  await page.evaluate(async()=>{
    const {createFixture}=await import('/demo/fixture.js');const other=createFixture();
    other.topology.nodes[0].ieeeAddr='another-network-coordinator';
    for(const l of other.topology.links)if(l.target.ieeeAddr==='demo-coordinator')l.target.ieeeAddr='another-network-coordinator';
    document.querySelector('zigbee-mesh-card').setSnapshot(other);
  });
  await expect(page.locator('[data-node="demo-r1"]')).toHaveAttribute('transform',original);
  await page.getByRole('button',{name:'Simular captura'}).click();await expect(page.locator('[data-node="demo-r1"]')).toHaveAttribute('transform',moved);
});
