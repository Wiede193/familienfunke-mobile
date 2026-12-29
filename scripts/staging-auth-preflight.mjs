#!/usr/bin/env node
import {createClient} from '@supabase/supabase-js';
import {assertEmailRegistration,readStagingAccounts,validatePreflightConfig} from '../StagingAcceptanceCore.mjs';
import {runAuthPreflight} from '../StagingAuthPreflight.mjs';
async function main(){
 const {url,key,creds}=validatePreflightConfig(process.env);
 if(process.argv.length===3&&process.argv[2]==='--config-only'){
  console.log('Configuration valid for three synthetic accounts. No login attempted.');
  return;
 }
 if(process.argv.length!==2)throw Error('Unknown arguments');
 await assertEmailRegistration(url,key);
 const clients=creds.map(()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}));
 const result=await runAuthPreflight({creds,clients,onCheck:label=>console.log('PASS '+label)});
 console.log('Read-only Auth preflight: '+result.passed+' checks. No application write, file transfer, moderation or device acceptance.');
}
// Only emit messages from a fixed allowlist; never print raw exceptions or credentials.
const safeErrors=new Set([
 'Email confirmation settings not confirmed',
 'Non-staff beta account required',
 'Explicit FF_STAGE_CONFIRM=STAGING_ONLY is required.',
 'A separate Supabase staging project ref is required.',
 'PRODUCTION is forbidden as a load-test target.',
 'Invalid staging URL.',
 'Staging URL must be the exact HTTPS Supabase project root for FF_STAGE_REF.',
 'Acceptance project is not designated staging',
 'Read-only confirmation missing',
 'Staging publishable key required',
 'Invalid credentials JSON',
 'Three explicitly designated synthetic accounts with exact user IDs required',
 'Distinct test identities required',
 'Authenticated identity differs from designated test account',
 'Exactly three designated accounts required',
 'Distinct authenticated accounts',
 'Two visible actors and hidden control',
 'Test session cleanup not confirmed'
]);
for(let i=1;i<=3;i++){
 for(const suffix of ['login','server identity','server identity matches','email confirmed','profile','verification','membership','approved beta profile','contacts','blocks','fresh contacts and blocks'])safeErrors.add('Account '+i+' '+suffix);
 for(let j=1;j<=3;j++)if(i!==j)for(const suffix of ['profile read','profile visibility','memberships read','memberships isolated','verifications read','verifications isolated'])safeErrors.add('Account '+i+' to '+j+' '+suffix);
}
function explainShape(env){
 let rows;try{rows=readStagingAccounts(env);}catch{return;}
 if(!Array.isArray(rows)||rows.length!==3){console.error('Configuration: expected an array of exactly three test accounts.');return;}
 for(let i=0;i<3;i++){
  const x=rows[i],label='Configuration: account '+(i+1)+' ';
  if(x?.synthetic!==true)console.error(label+'synthetic must be true.');
  if(typeof x?.email!=='string'||!/^[^@\s]+@[^@\s]+$/.test(x.email))console.error(label+'email format invalid.');
  if(typeof x?.password!=='string'||x.password.trim().length<12||/[\r\n]/.test(x.password))console.error(label+'password must have 12 characters after trimming and no line breaks.');
  else if(/^PASSWORT_[123]$/.test(x.password))console.error(label+'password placeholder not replaced.');
  if(typeof x?.user_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.user_id))console.error(label+'user_id format invalid.');
 }
}
main().catch(error=>{
 const message=error?.message;
 console.error('Auth preflight failed: '+(safeErrors.has(message)?message:'Unexpected error (details withheld).'));
 if(message==='Three explicitly designated synthetic accounts with exact user IDs required')explainShape(process.env);
 process.exitCode=1;
});
