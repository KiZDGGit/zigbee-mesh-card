// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const files=['src/model.js','src/layout.js','src/styles.js','src/zigbee-mesh-card.js'];
const {version}=JSON.parse(await readFile(new URL('package.json',root),'utf8'));
let bundle=`/* Zigbee Mesh Card ${version} — locally generated; no external runtime dependencies. */\n(()=>{\n`;
for(const file of files){
  const source=await readFile(new URL(file,root),'utf8');
  bundle+=source.replace(/^import .* from '\.\/[^']+';\n/gm,'').replace(/^export /gm,'')+'\n';
}
bundle+='})();\n';
await mkdir(new URL('dist/',root),{recursive:true});
await writeFile(new URL('dist/zigbee-mesh-card.js',root),bundle);
console.log(`Built dist/zigbee-mesh-card.js (${Buffer.byteLength(bundle)} bytes)`);
