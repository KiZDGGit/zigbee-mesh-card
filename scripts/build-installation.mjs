// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {createCollector} from '../src/collector.js';
import {createInstallation} from '../src/installation.js';
const root=new URL('../',import.meta.url),out=new URL('dist/install/',root);
await mkdir(new URL('packages/',out),{recursive:true});
await mkdir(new URL('www/',out),{recursive:true});
const install=createInstallation();
await writeFile(new URL('packages/zigbee_mesh.yaml',out),JSON.stringify(install.configuration,null,2)+'\n');
await writeFile(new URL('card.yaml',out),JSON.stringify(install.card,null,2)+'\n');
await copyFile(new URL('dist/zigbee-mesh-card.js',root),new URL('www/zigbee-mesh-card.js',out));
for(const file of ['LICENSE','NOTICE.md','DISCLAIMER.md'])await copyFile(new URL(file,root),new URL(file,out));
await copyFile(new URL('docs/INSTALLATION.md',root),new URL('INSTALLATION.md',out));
const html=await readFile(new URL('scripts/installer.html',root),'utf8');
await writeFile(new URL('configure.html',out),html.replace('/* GENERATORS */',createCollector.toString()+'\n'+createInstallation.toString()));
console.log('Built dist/install/ (ready to copy, optional offline configuration)');
