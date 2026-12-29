import {readFileSync} from 'node:fs';
const stagingKey=JSON.parse(readFileSync(new URL('../eas.json',import.meta.url),'utf8')).build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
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
 const env={FF_STAGE_CONFIRM:'STAGING_ONLY',FF_STAGE_REF:ACCEPTANCE_PROJECT_REF,FF_STAGE_URL:'https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co',FF_STAGE_WRITE_CONFIRM:'FRESH_SYNTHETIC_ACCOUNTS_ONLY',FF_STAGE_PUBLISHABLE_KEY:stagingKey,FF_STAGE_USERS_JSON:JSON.stringify(creds)};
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

import {validatePreflightConfig} from '../StagingAcceptanceCore.mjs';
import {runAuthPreflight} from '../StagingAuthPreflight.mjs';
const authFixtures=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'].map((user_id,i)=>({user_id,email:'fixture'+i+'@example.invalid',password:'fixture-only-long',synthetic:true}));
test('read-only preflight has distinct confirmation and exact staging guard',()=>{
 const env={FF_STAGE_CONFIRM:'STAGING_ONLY',FF_STAGE_REF:ACCEPTANCE_PROJECT_REF,FF_STAGE_URL:'https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co',FF_STAGE_READ_CONFIRM:'SYNTHETIC_LOGIN_READ_ONLY',FF_STAGE_PUBLISHABLE_KEY:stagingKey,FF_STAGE_USERS_JSON:JSON.stringify(authFixtures)};
 assert.equal(validatePreflightConfig(env).creds.length,3);
 assert.throws(()=>validatePreflightConfig({...env,FF_STAGE_PUBLISHABLE_KEY:'sb_publishable_wrong'}),/publishable/);
 for(const password of [' '.repeat(15),'fixture-only-long\n']){
  assert.throws(()=>validatePreflightConfig({...env,FF_STAGE_PASSWORD_C:password}),/explicitly designated/);
 }
 const configured={...env,FF_STAGE_PASSWORD_C:'separate-fixture-password',FF_STAGE_USERS_JSON:JSON.stringify([...authFixtures.slice(0,2),{...authFixtures[2],password:'short'}])};
 const expected=[...authFixtures.slice(0,2),{...authFixtures[2],password:configured.FF_STAGE_PASSWORD_C}];
 assert.deepEqual(validatePreflightConfig(configured).creds,expected);
 assert.deepEqual(validateAcceptanceConfig({...configured,FF_STAGE_WRITE_CONFIRM:'FRESH_SYNTHETIC_ACCOUNTS_ONLY'}).creds,expected);
 assert.deepEqual(validatePreflightConfig({...env,FF_STAGE_PASSWORD_C:''}).creds,authFixtures);
 assert.throws(()=>validatePreflightConfig({...env,FF_STAGE_PASSWORD_C:'short'}),/explicitly designated/);
 assert.throws(()=>validatePreflightConfig({...env,FF_STAGE_READ_CONFIRM:''}),/Read-only confirmation/);
 assert.throws(()=>validateAcceptanceConfig(env),/Write confirmation/);
 assert.throws(()=>validatePreflightConfig({...env,FF_STAGE_URL:'https://'+PRODUCTION_PROJECT_REF+'.supabase.co'}),/exact HTTPS/);
});
function mockPreflight({foreignLeak=false,httpError=false,cleanupError=false,wrongIdentity=false}={}){
 const logout=[];
 const clients=authFixtures.map((c,i)=>{
  const user={id:c.user_id,email:c.email,email_confirmed_at:'2026-12-05T00:00:00Z'};
  return {rpc:async name=>{assert.equal(name,"ff_staging_member_eligible");return {data:true,error:null};},auth:{
   signInWithPassword:async args=>{assert.deepEqual(args,{email:c.email,password:c.password});return {data:{user,session:{access_token:'fixture'}}};},
   getUser:async()=>({data:{user:wrongIdentity&&i===0?{...user,id:authFixtures[1].user_id}:user}}),
   signOut:async opts=>{assert.deepEqual(opts,{scope:'local'});logout.push(i);return {error:cleanupError&&i===0?Error():null};}
  },from:table=>({select:()=>({
   limit:async()=>({data:[]}),
   eq:(_column,id)=>{
    const j=authFixtures.findIndex(x=>x.user_id===id);
    const own={profiles:{user_id:id,is_discoverable:i!==2,moderation_status:'approved'},verifications:{status:'verified'},memberships:{status:'beta'}};
    const rows=table==='profiles'&&j!==2?[{user_id:id}]:foreignLeak&&table==='memberships'?[{status:'beta'}]:[];
    const query=Promise.resolve(httpError&&i!==j?{error:Error()}:{data:rows});
    query.single=async()=>({data:own[table]});return query;
   }
  })})};
 });
 return {clients,logout};
}
test('preflight performs 32 checks and cleans local sessions, synthetic mock only',async()=>{
 const {clients,logout}=mockPreflight();
 const result=await runAuthPreflight({creds:authFixtures,clients});
 assert.equal(result.passed,32);
 assert.deepEqual(logout,[0,1,2]);
});
for(const flags of [{foreignLeak:true},{httpError:true},{cleanupError:true},{wrongIdentity:true}]){
 test('preflight fails on '+Object.keys(flags)[0],async()=>{
  const {clients,logout}=mockPreflight(flags);
  await assert.rejects(runAuthPreflight({creds:authFixtures,clients}));
  assert.ok(logout.length>0);
 });
}

import {createReadRateGate} from '../StagingLoadCore.mjs';
test('rate gate never catches up delayed slots, stops at deadline',()=>{
 const gate=createReadRateGate({requestsPerSecond:5,durationSeconds:5,startedAt:0});
 assert.equal(gate.budget,25);
 assert.deepEqual(gate.claim(0),{ticket:0});
 assert.deepEqual(gate.claim(0),{waitMs:200});
 assert.deepEqual(gate.claim(1000),{ticket:1});
 assert.deepEqual(gate.claim(1000),{waitMs:200});
 assert.deepEqual(gate.claim(1200),{ticket:2});
 assert.deepEqual(gate.claim(5000),{done:true});
});
test('a fast overall average does not hide a slow or missing scenario',()=>{
 const fast=Array.from({length:100},()=>({scenario:'events',status:200,elapsedMs:50}));
 const slow=Array.from({length:3},()=>({scenario:'market',status:200,elapsedMs:3000}));
 const mixed=summarizeLoad([...fast,...slow],{expectedScenarios:['events','market'],minimumRequests:100});
 assert.equal(mixed.p95Ms,50);
 assert.equal(mixed.byScenario.market.p95Ms,3000);
 assert.equal(mixed.passed,false);
 assert.equal(summarizeLoad(fast,{expectedScenarios:['events','market']}).passed,false);
 assert.equal(summarizeLoad(fast,{expectedScenarios:['events'],minimumRequests:120}).passed,false);
 assert.equal(summarizeLoad(fast,{expectedScenarios:['events'],minimumPerScenario:101}).passed,false);
 assert.equal(summarizeLoad([{scenario:'events',status:302,elapsedMs:50}]).passed,false);
 assert.equal(summarizeLoad([{scenario:'events',status:200,elapsedMs:50}],{expectedScenarios:['events']}).passed,true);
});

import {spawnSync} from 'node:child_process';
test('configuration check validates C without login or credential output',()=>{
 const env={FF_STAGE_CONFIRM:'STAGING_ONLY',FF_STAGE_REF:ACCEPTANCE_PROJECT_REF,FF_STAGE_URL:'https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co',FF_STAGE_READ_CONFIRM:'SYNTHETIC_LOGIN_READ_ONLY',FF_STAGE_PUBLISHABLE_KEY:stagingKey,FF_STAGE_USERS_JSON:JSON.stringify(authFixtures)};
 for(const password of ['short','synthetic-secret-only']){
  const r=spawnSync(process.execPath,['scripts/staging-auth-preflight.mjs','--config-only'],{env:{...env,FF_STAGE_PASSWORD_C:password},encoding:'utf8'});
  assert.equal(r.status,password==='short'?1:0);
  assert.match(r.stdout+r.stderr,password==='short'?/account 3 password/:/No login attempted/);
  for(const value of [password,stagingKey,authFixtures[0].email])assert.ok(!(r.stdout+r.stderr).includes(value));
 }
});

test('staff and unconfirmed eligibility stop before member reads and sign out',async()=>{
 for(const response of [{data:false},{data:null},{data:'true'},{data:true,error:Error()}]){
  const {clients,logout}=mockPreflight();
  clients[0].rpc=async()=>response;
  clients[0].from=()=>assert.fail('No member read allowed');
  await assert.rejects(runAuthPreflight({creds:authFixtures,clients}),/Non-staff beta account required/);
  assert.deepEqual(logout,[0]);
 }
});

import {assertEmailRegistration} from '../StagingAcceptanceCore.mjs';
test('email registration check needs explicit positive settings before sign-in',async()=>{
 const url='https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co';
 await assertEmailRegistration(url,stagingKey,async(target,options)=>{
  assert.equal(target,url+'/auth/v1/settings');assert.equal(options.redirect,'error');
  return {ok:true,json:async()=>({disable_signup:false,external:{email:true},mailer_autoconfirm:false})};
 });
 for(const value of [true,null,undefined,'false']){
  await assert.rejects(assertEmailRegistration(url,stagingKey,async()=>({ok:true,json:async()=>({disable_signup:value,external:{email:true},mailer_autoconfirm:false})})),/Email confirmation/);
 }
 for(const settings of [{disable_signup:false},{disable_signup:false,external:{email:true},mailer_autoconfirm:true},{disable_signup:false,external:{email:false},mailer_autoconfirm:false}]){
  await assert.rejects(assertEmailRegistration(url,stagingKey,async()=>({ok:true,json:async()=>settings})),/Email confirmation/);
 }
 await assert.rejects(assertEmailRegistration(url,stagingKey,async()=>{throw Error('offline');}),/Email confirmation/);
});
