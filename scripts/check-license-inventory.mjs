#!/usr/bin/env node
// Compare declared npm lockfile license metadata to the checked-in inventory.
// Not a legal license review or a complete native/Edge SBOM.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const lock=read('package-lock.json');
assert.equal(lock.lockfileVersion,3);
const rows=Object.entries(lock.packages).filter(([k])=>k).map(([path,v])=>({path,version:v.version,license:v.license??null,dev:!!v.dev,optional:!!v.optional})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
assert.ok(rows.length&&rows.every(r=>typeof r.version==='string'&&typeof r.license==='string'&&r.license.trim()),'Missing declared package license/version; review before updating inventory');
const inventory=read('docs/license-inventory.json');
assert.equal(inventory.schemaVersion,1);
assert.deepEqual(rows,inventory.packages,'Lockfile license inventory changed: review actual package licenses and update inventory intentionally');
const counts={};
for(const r of rows)counts[r.license]=(counts[r.license]||0)+1;
console.log(JSON.stringify({lockfileEntries:rows.length,declaredLicenses:counts,legalApproval:false}));
