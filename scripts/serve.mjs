// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const port=Number(process.env.PORT||4174);
const allowed=['/demo/','/src/','/dist/'];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json'};
createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(pathname==='/'){res.writeHead(302,{Location:'/demo/'});res.end();return;}
    if(!['GET','HEAD'].includes(req.method)||!allowed.some(p=>pathname.startsWith(p)))throw new Error('not found');
    let path=resolve(root,'.'+pathname);
    if(!allowed.some(dir=>path===resolve(root,'.'+dir)||path.startsWith(resolve(root,'.'+dir)+sep)))throw new Error('not found');
    // Only the three public trees are served; project files/credentials never are.
    if((await stat(path)).isDirectory())path=resolve(path,'index.html');
    const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Zigbee Mesh demo: http://127.0.0.1:${port}/demo/`));
