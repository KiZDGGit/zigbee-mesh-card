// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {mkdir,writeFile} from 'node:fs/promises';
import {createCollector} from '../src/collector.js';
const root=new URL('../dist/collector/',import.meta.url),config=createCollector();
await mkdir(root,{recursive:true});
for(const [file,data] of Object.entries({'scripts.yaml':config.scripts,'automations.yaml':config.automation,'manifest.json':config}))
  await writeFile(new URL(file,root),JSON.stringify(data,null,2)+'\n');
console.log('Built dist/collector/ (native HA YAML as JSON subset; no credentials)');
