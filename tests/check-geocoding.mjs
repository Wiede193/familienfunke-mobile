import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(read(p)).toString('base64'));
const {normalizeGeocodes}=await load('supabase/functions/ff-geocode/normalize.js');
const {mergeMapSearchResults}=await load('FamilyMapSearch.js');
const feature=(p,coords=[13.38,52.51])=>({geometry:{type:'Point',coordinates:coords},properties:{countrycode:'DE',...p}});
const hits=normalizeGeocodes({features:[
 feature({name:'Öffentliches Rathaus',street:'Marktplatz',housenumber:'1',postcode:'12345',city:'Beispielstadt',osm_id:1}),
 feature({name:'Beispielstadt',osm_value:'town',osm_id:2}),
 feature({name:'Marktplatz',type:'street',osm_id:3}),
 feature({name:'12345',postcode:'12345',osm_id:4}),
 feature({countrycode:'PL',name:'Fremdland',osm_id:5}),
 feature({name:'Ungültig',osm_id:6},['13.3',52.5]),
 feature({name:'Außerhalb',osm_id:7},[80,30]),
 feature({name:'Öffentliches Rathaus',street:'Marktplatz',housenumber:'1',postcode:'12345',city:'Beispielstadt',osm_id:1})
]});
assert.equal(hits.length,4);
assert.equal(hits[0].title,'Marktplatz 1');
assert.equal(hits[0].kind,'Adresse');
assert.match(hits[0].subtitle,/12345 Beispielstadt/);
assert.equal(hits[1].kind,'Ort');
assert.equal(hits[2].kind,'Straße');
assert.equal(hits[3].title,'12345');
assert.ok(hits.every(x=>x.source==='geocode' && Number.isFinite(x.latitude)));
assert.equal(normalizeGeocodes(null).length,0);
const local=[{id:'local',title:'Familienpark',latitude:52.51,longitude:13.38,source:'curated'}];
assert.equal(mergeMapSearchResults(local,hits)[0].id,'local');
assert.equal(mergeMapSearchResults(local,hits).length,5);
assert.equal(mergeMapSearchResults(local,[{...hits[0],source:'pending'}]).length,1);
assert.equal(mergeMapSearchResults([],Array.from({length:30},(_,i)=>({...hits[0],title:'Straße '+i,id:'geo:'+i}))).length,10);
const edge=read('supabase/functions/ff-geocode/index.ts');
const sql=read('database/ff_geocode_quota.sql');
const app=read('FamilyMap.jsx');
assert.match(edge,/withSupabase\(\{auth:"user", supabaseOptions: clientOptions\}/);
assert.match(edge,/ctx\.supabaseAdmin\.rpc\("ff_geocode_claim"/);
assert.ok(edge.indexOf('ff_geocode_claim')<edge.indexOf('await fetch(url'));
assert.match(edge,/countrycode","DE"/);
assert.match(edge,/AbortSignal\.timeout\(9000\)/);
assert.match(edge,/Cache-Control":"no-store"/);
assert.match(sql,/for update/);
assert.match(sql,/g\.calls>=150/);
assert.match(sql,/u\.calls>=20/);
assert.match(sql,/interval '2 seconds'/);
assert.match(sql,/grant execute on function public\.ff_geocode_claim\(uuid\) to service_role/);
assert.match(app,/onSubmitEditing=\{searchGermany\}/);
assert.match(app,/onPress=\{searchGermany\}/);
assert.match(app,/onChangeText=\{changePlaceQuery\}/);
assert.match(app,/request!==geoRequest\.current/);
assert.match(app,/mergeMapSearchResults\(localMatches,geoResults\)/);
assert.match(app,/match\.source==='geocode'/);
assert.match(app,/searchNearMatch\(selectedSearchMatch\)/);
assert.match(app,/Photon \/ © OpenStreetMap-Mitwirkende/);
assert.match(app,/Bitte keine privaten Wohnadressen/);
console.log('Deutschlandweite Kartensuche: Ergebnisvalidierung, Limits, Kartenintegration und Datenschutz geprüft.');


// Offline candidate tests: no external request or database mutation.
const {boundedJson}=await import('../supabase/functions/_shared/bounded-json.mjs');
assert.deepEqual(await boundedJson(new Response('{"latitude":52}'),64),{latitude:52});
await assert.rejects(boundedJson(new Response('{"x":"12345"}'),4),/oversize/);
await assert.rejects(boundedJson(new Response('{"x":1}',{headers:{'content-length':'999'}}),64),/oversize/);
await assert.rejects(boundedJson(new Response('{"x":"12345"}',{headers:{'content-length':'1'}}),4),/oversize/);
await assert.rejects(boundedJson(new Response(new Uint8Array([0xff,0xff])),64));
await assert.rejects(boundedJson(new Response('not json'),64));
const mapEdge=read('supabase/functions/ff-family-map-search/index.ts');
const mapQuota=read('database/ff_map_search_quota_candidate.sql');
assert.match(mapEdge,/boundedJson\(req,MAX_REQUEST_BYTES\)/);
assert.match(mapEdge,/boundedJson\(res,MAX_RESPONSE_BYTES\)/);
assert.ok(mapEdge.indexOf('ff_map_search_claim')<mapEdge.indexOf('await fetch(endpoint'));
assert.match(mapEdge,/if\(allowed!==true\)return response/);
assert.match(mapEdge,/redirect:"error"/);
assert.match(mapQuota,/private\.is_active_adult\(p_user_id\)/);
assert.match(mapQuota,/for update/);
assert.match(mapQuota,/g\.calls>=150/);
assert.match(mapQuota,/u\.calls>=20/);
assert.match(mapQuota,/revoke all on function public\.ff_map_search_claim\(uuid\) from public,anon,authenticated/);
assert.match(mapQuota,/grant execute on function public\.ff_map_search_claim\(uuid\) to service_role/);
console.log('Map candidate bounded JSON and quota source checks passed; no database or Edge runtime tested.');

const utf8Body = JSON.stringify({text:'Grüße'});
const byteLength = new TextEncoder().encode(utf8Body).length;
assert.deepEqual(await boundedJson(new Response(utf8Body),byteLength),{text:'Grüße'});
await assert.rejects(boundedJson(new Response(utf8Body),byteLength-1),/oversize/);
let cancelled = false;
const stalledBody = new ReadableStream({cancel(){cancelled=true;}});
await assert.rejects(boundedJson(new Response(stalledBody),64,20),/body_timeout/);
assert.equal(cancelled,true);
