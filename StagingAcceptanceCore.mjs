import {readFileSync} from 'node:fs';
const stagingKey=JSON.parse(readFileSync(new URL('./eas.json',import.meta.url),'utf8')).build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
import {requireStagingTarget} from './StagingLoadCore.mjs';
// This destructive fixture runner is restricted to the currently designated staging project.
export const ACCEPTANCE_PROJECT_REF='trzficaeaczqpizgydbz';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function readStagingAccounts(env){
 let accounts;
 try{accounts=JSON.parse(env.FF_STAGE_USERS_JSON||'');}catch{throw Error('Invalid credentials JSON');}
 // A missing GitHub environment secret is passed as an empty string.
 if(Array.isArray(accounts)&&accounts.length===3&&accounts[2]&&env.FF_STAGE_PASSWORD_C){
  accounts[2]={...accounts[2],password:env.FF_STAGE_PASSWORD_C};
 }
 return accounts;
}
function validateDesignatedAccounts(env){
 const url=requireStagingTarget(env);
 if(env.FF_STAGE_REF!==ACCEPTANCE_PROJECT_REF)throw Error('Acceptance project is not designated staging');
 const key=String(env.FF_STAGE_PUBLISHABLE_KEY||'');
 if(!key.startsWith('sb_publishable_')||key!==stagingKey)throw Error('Staging publishable key required');
 const creds=readStagingAccounts(env);
 if(!Array.isArray(creds)||creds.length!==3||!creds.every(x=>x?.synthetic===true&&typeof x.email==='string'&&/^[^@\s]+@[^@\s]+$/.test(x.email)&&typeof x.password==='string'&&x.password.trim().length>=12&&!/[\r\n]/.test(x.password)&&typeof x.user_id==='string'&&uuid.test(x.user_id)))throw Error('Three explicitly designated synthetic accounts with exact user IDs required');
 if(new Set(creds.map(x=>x.email.toLowerCase())).size!==3||new Set(creds.map(x=>x.user_id.toLowerCase())).size!==3)throw Error('Distinct test identities required');
 return {url,key,creds};
}
export function validateAcceptanceConfig(env){
 if(env.FF_STAGE_WRITE_CONFIRM!=='FRESH_SYNTHETIC_ACCOUNTS_ONLY')throw Error('Write confirmation missing');
 return validateDesignatedAccounts(env);
}
export function validatePreflightConfig(env){
 if(env.FF_STAGE_READ_CONFIRM!=='SYNTHETIC_LOGIN_READ_ONLY')throw Error('Read-only confirmation missing');
 return validateDesignatedAccounts(env);
}
export function assertSessionIdentity(auth,expected){
 if(!auth?.session?.access_token||auth.user?.id?.toLowerCase()!==expected.user_id.toLowerCase()||auth.user?.email?.toLowerCase()!==expected.email.toLowerCase())throw Error('Authenticated identity differs from designated test account');
}
// Storage may deliberately return 404 for protected objects. Never count an
// expired session, 400 malformed request or 5xx service failure as authorization.
export function storageDenied(result){
 const e=result?.error;
 return !!e&&[403,404].includes(Number(e.statusCode??e.status??result.status??0));
}

// Do not run member scenarios with owner, moderation or support privileges.
export async function assertTestMember(client){
 const {data,error}=await client.rpc('ff_staging_member_eligible');
 if(error||data!==true)throw Error('Non-staff beta account required');
}

// CONFIG_ONLY stays offline. A live group run additionally needs confirmed email registration.
export async function assertEmailRegistration(url,key,request=fetch){
 if(url!=='https://'+ACCEPTANCE_PROJECT_REF+'.supabase.co'||key!==stagingKey)throw Error('Acceptance project is not designated staging');
 try{
  const response=await request(url+'/auth/v1/settings',{headers:{apikey:key},redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error();
  const settings=await response.json();
  if(settings?.disable_signup===false&&settings.external?.email===true&&settings.mailer_autoconfirm===false)return;
 }catch{}
 throw Error('Email confirmation settings not confirmed');
}
