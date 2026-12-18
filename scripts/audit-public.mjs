// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
/** Audit tracked content and reachable Git history; does not read ignored private data. */
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const paths=git('ls-files').split('\n').filter(Boolean);
const bad=[];
const patterns=[
  /\/(?:Users|home)\/[a-zA-Z0-9._-]+\//,
  /\b192\.168\.\d{1,3}\.\d{1,3}\b/,
  /\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/,
  /\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b/,
  /\b0x[\da-fA-F]{16}\b/,
  /\b(?:[\da-fA-F]{2}:){5}[\da-fA-F]{2}\b/,
  /\beyJ[\w-]{15,}\.[\w-]{15,}\.[\w-]{10,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
for(const path of paths){
  if(/^(?:\.private|node_modules|artifacts|captures|test-results|dist|release)\//.test(path))bad.push(path+': excluded directory tracked');
  const bytes=await readFile(path);
  if(path.endsWith('.png')){
    if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')bad.push(path+': not a PNG');
    for(let i=8;i+12<=bytes.length;){
      const length=bytes.readUInt32BE(i),type=bytes.subarray(i+4,i+8).toString();
      if(['tEXt','zTXt','iTXt','eXIf'].includes(type))bad.push(path+': unexpected image metadata');
      i+=length+12;
    }
    continue;
  }
  const text=bytes.toString('utf8');
  if(path!=='scripts/audit-public.mjs'&&patterns.some(p=>p.test(text)))bad.push(path+': possible personal/network/secret pattern');
}
const history=git('rev-list','--all');
for(const commit of history.split('\n').filter(Boolean)){
  const data=git('show','--format=fuller','--no-ext-diff','--text',commit);
  if(patterns.some(p=>p.test(data)))bad.push('history '+commit.slice(0,7)+': possible private content');
}
if(bad.length){console.error(bad.join('\n'));process.exit(1);}
console.log(JSON.stringify({tracked_files:paths.length,commits:history?history.split('\n').length:0,pattern_findings:0,image_metadata_findings:0}));
