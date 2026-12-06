#!/usr/bin/env node
// Static inventory of direct literal Supabase client calls in tracked application source.
// Never evaluates code or prints arguments other than constrained interface identifiers.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const specs=[
 ['edge',/\.functions\s*\.\s*invoke\s*\(\s*/g],
 ['storage',/\.storage\s*\.\s*from\s*\(\s*/g],
 ['rpc',/\.rpc\s*\(\s*/g],
 ['table',/\.from\s*\(\s*/g]
];
function scan(file,source){
 const rows=[],occupied=[];
 for(const [kind,re] of specs){
  for(const match of source.matchAll(re)){
   const end=match.index+match[0].length;
   if(occupied.includes(end))continue;
   occupied.push(end);
   const id=source.slice(end).match(/^(['"])([a-z][a-z0-9_-]{0,100})\1\s*[,)]/);
   // .from() includes non-Supabase calls; ambiguous dynamic cases need manual review.
   rows.push({file,line:source.slice(0,match.index).split('\n').length,kind,name:id?.[2]??null});
  }
 }
 return rows;
}
const fixture=scan('fixture.js',"db.storage.from('photos'); db.from('profiles'); db.rpc(name); db.functions.invoke('send-message');");
assert.equal(fixture.length,4);
assert.ok(fixture.some(x=>x.kind==='storage'&&x.name==='photos'));
assert.ok(fixture.some(x=>x.kind==='rpc'&&x.name===null));
const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(p=>/\.(?:jsx?|mjs|tsx?)$/.test(p)&&(!p.includes('/')||/^(src|app|components|supabase\/functions)\//.test(p)));
assert.ok(files.length,'No tracked application source found');
const rows=files.flatMap(p=>scan(p,readFileSync(new URL('../'+p,import.meta.url),'utf8')));
const unique=[...new Set(rows.filter(r=>r.name).map(r=>r.kind+':'+r.name))].sort();
assert.ok(rows.some(x=>x.kind==='rpc'&&x.name),'Expected literal RPC references');
console.log(JSON.stringify({scannedFiles:files.length,literalInterfaces:unique,dynamicOrAmbiguous:rows.filter(r=>!r.name),callSites:rows.filter(r=>r.name),limitations:'Static pattern scan only; no runtime, auth or API contract validation; comments/non-client calls may match.'},null,2));
