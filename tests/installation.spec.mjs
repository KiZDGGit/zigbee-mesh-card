// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('offline configurator downloads matching package and card without external requests',async({page})=>{
  const external=[];
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).protocol==='file:')return route.continue();
    external.push(route.request().url());return route.abort();
  });
  await page.goto(new URL('../dist/install/configure.html',import.meta.url).href);
  await page.getByLabel('Topic base de Zigbee2MQTT').fill('demo_z2m');
  await page.getByLabel('Prefijo de entidades').fill('demo_mesh');
  await page.getByRole('button',{name:'Preparar archivos'}).click();
  const packageDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar paquete YAML'}).click();
  const pkg=await packageDownload;
  expect(pkg.suggestedFilename()).toBe('demo_mesh.yaml');
  const config=JSON.parse(await readFile(await pkg.path(),'utf8'));
  expect(config.automation[0].triggers[0].topic).toBe('demo_z2m/bridge/response/networkmap');
  expect(config.script.demo_mesh_setup.sequence).toHaveLength(2);
  const cardDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar tarjeta YAML'}).click();
  const card=JSON.parse(await readFile(await (await cardDownload).path(),'utf8'));
  expect(card.entity).toBe('sensor.demo_mesh_snapshot');
  await page.getByLabel('Topic base de Zigbee2MQTT').fill('bad/#');
  await expect(page.locator('#result')).toBeHidden();
  await page.getByRole('button',{name:'Preparar archivos'}).click();
  await expect(page.getByRole('alert')).toContainText('Revisa el topic');
  expect(external).toEqual([]);
});
