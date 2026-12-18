// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {browserChannel} from './browser.mjs';

const root=new URL('../',import.meta.url),base='http://127.0.0.1:4174';
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:fileURLToPath(root),stdio:'pipe'});
let serverError='';server.stderr.on('data',data=>{serverError+=data;});
let browser;
try{
  let ready=false;
  for(let i=0;i<60;i++){
    if(server.exitCode!==null)throw new Error('Demo server exited; choose a free port before generating screenshots.');
    try{const response=await fetch(base+'/demo/');if(response.ok){ready=true;break;}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!ready||serverError.includes('EADDRINUSE'))throw new Error('The dedicated demo server could not start.');
  await mkdir(new URL('docs/images/',root),{recursive:true});
  browser=await chromium.launch({channel:browserChannel,headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1100},timezoneId:'UTC',locale:'es-ES',reducedMotion:'reduce'});
  const page=await context.newPage();
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base)return route.continue();
    return route.abort();
  });
  await page.clock.setFixedTime(new Date('2025-01-01T12:00:00Z'));
  await page.goto(base+'/demo/');
  await page.waitForFunction(()=>document.querySelector('zigbee-mesh-card')?._snapshot?.synthetic===true);
  const safe=await page.locator('zigbee-mesh-card').evaluate(card=>
    card._snapshot.synthetic===true&&card._snapshot.devices.every(d=>d.id.startsWith('demo-')));
  if(!safe)throw new Error('Refusing to screenshot data that is not explicitly synthetic.');
  const shot=async(name)=>{
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:fileURLToPath(new URL(`docs/images/${name}.png`,root)),fullPage:true,animations:'disabled'});
  };
  await shot('overview-light');
  await page.getByRole('button',{name:'Cambiar tema'}).click();await shot('overview-dark');
  await page.getByRole('button',{name:'Cambiar tema'}).click();
  await page.locator('[data-node="demo-r1"] .node-body').click();
  await page.getByRole('button',{name:'Ver solo esta rama'}).click();await shot('router-branch');
  await page.getByRole('button',{name:'Toda la red',exact:true}).click();
  await page.getByRole('button',{name:'← Todos los hallazgos'}).click();
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await shot('mobile');
  console.log('Generated 4 screenshots using only the synthetic demo and a fixed fictional date.');
}finally{
  await browser?.close();
  server.kill('SIGTERM');
}
