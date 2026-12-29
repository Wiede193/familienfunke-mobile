#!/usr/bin/env node
// Synthetic read-only workload, explicitly authorized on the designated staging project.
// FF_STAGE_USERS_JSON contains exactly three designated test identities, never production credentials.
import {createClient} from '@supabase/supabase-js';
import {requireStagingTarget,parseLoadSettings,readonlyScenarios,summarizeLoad,createReadRateGate} from '../StagingLoadCore.mjs';
import {assertEmailRegistration,validatePreflightConfig,assertTestMember,assertSessionIdentity} from '../StagingAcceptanceCore.mjs';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const boundedFetch=(input,init={})=>fetch(input,{...init,redirect:'error',signal:init.signal?AbortSignal.any([init.signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000)});
async function main(){
 const env=process.env;
 const origin=requireStagingTarget(env);
 const {url,key,creds}=validatePreflightConfig(env);
 if(url!==origin||env.FF_STAGE_LOAD_CONFIRM!=='SYNTHETIC_READ_LOAD_ONLY')throw Error('Load confirmation missing');
 await assertEmailRegistration(url,key);
 const settings=parseLoadSettings(env);
 const scenarioNames=readonlyScenarios(creds[0].user_id).map(s=>s.name);
 const sampleBudget=Math.floor(settings.durationSeconds*1000/Math.ceil(1000/settings.requestsPerSecond));
 if(sampleBudget<scenarioNames.length*10||sampleBudget>12000)throw Error('Read request budget outside approved bounds');
 const clients=[],accounts=[];
 let result,cleanupFailed=false;
 try{
  for(const expected of creds){
   const client=createClient(origin,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:boundedFetch}});
   const {data,error}=await client.auth.signInWithPassword({email:expected.email,password:expected.password});
   if(data?.session?.access_token)clients.push(client);
   if(error)throw Error('Synthetic staging login rejected');
   assertSessionIdentity(data,expected);
   await assertTestMember(client);
   const {data:verified,error:verifyError}=await client.auth.getUser();
   if(verifyError||verified?.user?.id!==expected.user_id||!verified.user.email_confirmed_at||verified.user.email?.toLowerCase()!==expected.email.toLowerCase())throw Error('Server identity not confirmed');
   accounts.push({accessToken:data.session.access_token,userId:expected.user_id});
  }
  async function singleRequest(account,scenario){
   const began=performance.now();let status=0;
   try{
    const response=await fetch(origin+'/rest/v1/rpc/'+scenario.rpc,{
     method:'POST',headers:{apikey:key,Authorization:'Bearer '+account.accessToken,'Content-Type':'application/json'},
     body:JSON.stringify(scenario.args),signal:AbortSignal.timeout(10000),redirect:'error'
    });
    await response.arrayBuffer();
    status=response.status===200&&!response.headers.get('content-type')?.includes('application/json')?0:response.status;
   }catch{}
   return {scenario:scenario.name,status,elapsedMs:Math.round(performance.now()-began)};
  }
  // No load starts if any selected RPC rejects its initial request.
  for(const account of accounts)for(const scenario of readonlyScenarios(account.userId)){
   const probe=await singleRequest(account,scenario);
   if(probe.status!==200)throw Error('Preflight read failed; no load started');
   await sleep(200);
  }
  const samples=[],gate=createReadRateGate({...settings,startedAt:performance.now()});
  let stop=false;
  console.log('Staging-only read test started: '+JSON.stringify({users:accounts.length,...settings,expectedRequests:gate.budget,scenarios:scenarioNames}));
  async function worker(index){
   const account=accounts[index%accounts.length],scenarios=readonlyScenarios(account.userId);
   while(!stop){
    const slot=gate.claim(performance.now());
    if(slot.done)break;
    if(slot.waitMs!==undefined){await sleep(slot.waitMs);continue;}
    const sample=await singleRequest(account,scenarios[slot.ticket%scenarios.length]);
    samples.push(sample);
    // Stop increasing load on explicit throttling, authentication/authorization failure or transport loss.
    if([0,401,403,429].includes(sample.status)||sample.status>=500)stop=true;
   }
  }
  await Promise.all(Array.from({length:Math.min(settings.concurrency,gate.budget)},(_,i)=>worker(i)));
  result=summarizeLoad(samples,{expectedScenarios:scenarioNames,minimumPerScenario:10,minimumRequests:Math.ceil(gate.budget*0.9)});
  console.log('Staging result (aggregate only):\n'+JSON.stringify({...result,targetRequests:gate.budget,stoppedEarly:stop},null,2));
  if(stop||!result.passed)process.exitCode=1;
 }finally{
  for(const client of clients){
   try{const {error}=await client.auth.signOut({scope:'local'});if(error)cleanupFailed=true;}catch{cleanupFailed=true;}
  }
  if(cleanupFailed)throw Error('Test session cleanup not confirmed');
 }
}
main().catch(e=>{
 // Do not emit exception details, which may contain URLs or credentials.
 const allowed=new Set(['Email confirmation settings not confirmed','Non-staff beta account required','Load confirmation missing','Read request budget outside approved bounds','Synthetic staging login rejected','Authenticated identity differs from designated test account','Server identity not confirmed','Preflight read failed; no load started','Test session cleanup not confirmed','Three explicitly designated synthetic accounts with exact user IDs required','Acceptance project is not designated staging','Read-only confirmation missing','Distinct test identities required','PRODUCTION is forbidden as a load-test target.']);
 console.error('Staging load failed: '+(allowed.has(e?.message)?e.message:'Configuration or request failed (details withheld).'));
 process.exitCode=1;
});
