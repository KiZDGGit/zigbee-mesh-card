// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,copyFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
if(git('status','--porcelain'))throw new Error('Commit reviewed source changes before packaging; source archive must match the build.');
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const out=new URL('../release/',import.meta.url);
await mkdir(out,{recursive:true});
const source=`zigbee-mesh-card-${version}-source.zip`,install=`zigbee-mesh-card-${version}-install.zip`;
git('archive','--format=zip','--prefix=zigbee-mesh-card/',`--output=${fileURLToPath(new URL(source,out))}`,'HEAD');
await copyFile(new URL('../dist/zigbee-mesh-card.js',import.meta.url),new URL('zigbee-mesh-card.js',out));
// Python stdlib only. ZIP contains an explicit install tree, never arbitrary workspace data.
execFileSync('python3',['-c',
  'from pathlib import Path; import sys,zipfile; root=Path(sys.argv[1]); names=["packages/zigbee_mesh.yaml","card.yaml","www/zigbee-mesh-card.js","LICENSE","NOTICE.md","DISCLAIMER.md","INSTALLATION.md","configure.html"]; z=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED); [(z.write(root/n,n)) for n in names]; z.close()',
  fileURLToPath(new URL('../dist/install/',import.meta.url)),fileURLToPath(new URL(install,out))],{cwd:root});
const files=['zigbee-mesh-card.js',source,install],lines=[];
for(const name of files)lines.push(createHash('sha256').update(await readFile(new URL(name,out))).digest('hex')+'  '+name);
await writeFile(new URL('SHA256SUMS',out),lines.join('\n')+'\n');
console.log(`Prepared release/ for ${version}, source ${git('rev-parse','--short','HEAD')}; not published.`);
