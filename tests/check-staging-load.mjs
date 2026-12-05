import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_PROJECT_REF,requireStagingTarget,parseLoadSettings,readonlyScenarios,percentile,summarizeLoad}
 from '../StagingLoadCore.mjs';
const safe='abcdefghijklmno';
const valid={FF_STAGE_CONFIRM:'STAGING_ONLY',FF_STAGE_REF:safe,FF_STAGE_URL:'https://'+safe+'.supabase.co'};
test('production host is explicitly forbidden even if otherwise valid',()=>{
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_REF:PRODUCTION_PROJECT_REF,FF_STAGE_URL:'https://'+PRODUCTION_PROJECT_REF+'.supabase.co'}),/PRODUCTION/);
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_URL:'https://'+PRODUCTION_PROJECT_REF+'.supabase.co'}),/exact HTTPS/);
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_URL:'https://'+safe+'.supabase.co.evil.org'}),/exact HTTPS/);
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_URL:'http://'+safe+'.supabase.co'}),/exact HTTPS/);
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_URL:'https://'+safe+'.supabase.co/rest/v1'}),/exact HTTPS/);
 assert.throws(()=>requireStagingTarget({...valid,FF_STAGE_CONFIRM:''}),/Explicit/);
 assert.equal(requireStagingTarget(valid),'https://'+safe+'.supabase.co');
});
test('separate consent and bounded work rate for larger workloads',()=>{
 assert.deepEqual(parseLoadSettings({}),{concurrency:10,durationSeconds:30,requestsPerSecond:5});
 assert.throws(()=>parseLoadSettings({FF_STAGE_CONCURRENCY:'2000'}),/Higher workload/);
 assert.equal(parseLoadSettings({FF_STAGE_CONCURRENCY:'2000',FF_STAGE_RPS:'20',
 FF_STAGE_HIGH_LOAD_CONFIRM:'HIGH_LOAD_ON_STAGING_ONLY'}).concurrency,2000);
 for(const invalid of ['0','1000','nan','1.5']) {
  assert.throws(()=>parseLoadSettings({FF_STAGE_RPS:invalid}),/RPS/);
 }
});
test('all workload scenarios are read-only and bounded',()=>{
 const s=readonlyScenarios('11111111-1111-4111-8111-111111111111');
 assert.equal(s.length,7);
 assert.ok(s.every(x=>x.rpc.startsWith('ff_')));
 assert.ok(s.every(x=>Object.hasOwn(x.args,'p_limit')));
 assert.ok(s.every(x=>x.args.p_limit<=40));
 assert.equal(s.find(x=>x.name==='my_photos').args.p_owner_id,'11111111-1111-4111-8111-111111111111');
 assert.equal(s.find(x=>x.name==='market_search').args.p_favorites_only,false);
});
test('p95 and errors correctly reject degraded runs',()=>{
 assert.equal(percentile([],0.95),null);
 assert.equal(percentile([100,150,200,400],0.95),400);
 const good=Array.from({length:100},()=>({scenario:'events',status:200,elapsedMs:100}));
 assert.equal(summarizeLoad(good).passed,true);
 assert.equal(summarizeLoad([...good.slice(0,98),{scenario:'events',status:503,elapsedMs:100},{scenario:'events',status:503,elapsedMs:100}]).passed,false);
 assert.equal(summarizeLoad(good.map(s=>({...s,elapsedMs:2400}))).passed,false);
 assert.equal(summarizeLoad([]).passed,false);
});

import {validateAcceptanceConfig,assertSessionIdentity,storageDenied,ACCEPTANCE_PROJECT_REF} from '../StagingAcceptanceCore.mjs';
test('write acceptance requires exact project and explicitly designated synthetic identities',()=>{
 const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
 const creds=ids.map((user_id,i)=>({user_id,email:'fixture'+i+'@example.invalid',password:'fixture-only-long',synthetic:true}));
 const env={FF_STAGE_CONFIRM:'STAGING_ONLY',FF_STAGE_REF:ACCEPTANCE_PROJECT_REF,FF_STAGE_URL:'https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co',FF_STAGE_WRITE_CONFIRM:'FRESH_SYNTHETIC_ACCOUNTS_ONLY',FF_STAGE_PUBLISHABLE_KEY:'sb_publishable_fixture',FF_STAGE_USERS_JSON:JSON.stringify(creds)};
 assert.equal(validateAcceptanceConfig(env).creds.length,3);
 assert.throws(()=>validateAcceptanceConfig({...env,FF_STAGE_REF:safe,FF_STAGE_URL:'https://'+safe+'.supabase.co'}),/not designated/);
 assert.throws(()=>validateAcceptanceConfig({...env,FF_STAGE_USERS_JSON:JSON.stringify(creds.map(x=>({...x,synthetic:false})))}),/explicitly designated/);
 assert.throws(()=>validateAcceptanceConfig({...env,FF_STAGE_USERS_JSON:JSON.stringify([creds[0],creds[0],creds[2]])}),/Distinct/);
 assert.throws(()=>validateAcceptanceConfig({...env,FF_STAGE_WRITE_CONFIRM:''}),/Write confirmation/);
 assert.doesNotThrow(()=>assertSessionIdentity({user:{id:ids[0],email:creds[0].email},session:{access_token:'fixture'}},creds[0]));
 assert.throws(()=>assertSessionIdentity({user:{id:ids[1],email:creds[0].email},session:{access_token:'fixture'}},creds[0]),/differs/);
 for(const status of [400,401,429,500,503])assert.equal(storageDenied({error:{statusCode:String(status)}}),false);
 for(const status of [403,404])assert.equal(storageDenied({error:{statusCode:String(status)}}),true);
 assert.equal(storageDenied({error:null}),false);
});
