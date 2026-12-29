import {privacySessionPilotEnabled} from './PrivacySessionCore.mjs';
// Same exact staging gate, separate opt-in for sensitive disclosure.
export const privacyDeliveryEnabled=(url,flag)=>privacySessionPilotEnabled(url,flag);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const nullable=(x,test)=>x===null||test(x);
const bool=x=>typeof x==='boolean';
const shortText=x=>typeof x==='string'&&x.length>0&&x.length<=320;
const timestamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const group=(x,spec)=>x===null||(exact(x,Object.keys(spec))&&Object.entries(spec).every(([k,test])=>test(x[k])));
const optionalBool=x=>nullable(x,bool);
function validPayload(p,userId){
 return exact(p,['schema_version','scope','complete_export','account','visibility','verification','membership','notifications','push_preferences','price_alerts'])
  &&p.schema_version===1&&p.scope==='structured_account_pilot'&&p.complete_export===false
  &&exact(p.account,['user_id','email','email_confirmed_at','created_at'])
  &&p.account.user_id===userId&&shortText(p.account.email)&&timestamp(p.account.email_confirmed_at)&&timestamp(p.account.created_at)
  &&optionalBool(p.visibility)&&optionalBool(p.price_alerts)
  &&group(p.verification,{status:shortText,reviewed_at:x=>nullable(x,timestamp)})
  &&group(p.membership,{status:shortText,trial_ends_at:x=>nullable(x,timestamp)})
  &&group(p.notifications,{notify_matches:optionalBool,notify_requests:optionalBool,notify_messages:optionalBool})
  &&group(p.push_preferences,{push_enabled:optionalBool,match_alerts:optionalBool,request_alerts:optionalBool,message_alerts:optionalBool,market_alerts:optionalBool});
}
export async function readOwnPrivacyDelivery({client,userId,requestId}){
 if(!client||!userId||!requestId)throw Error('Anmeldung und Antrag erforderlich');
 const sessionToken=async()=>{
  const {data,error}=await client.auth.getSession();
  const token=data?.session?.access_token;
  if(error||data?.session?.user?.id!==userId||typeof token!=='string'||!token)throw Error('Anmeldung hat sich geändert');
  return token;
 };
 const before=await sessionToken();
 const {data,error}=await client.rpc('ff_privacy_read_delivery',{p_request_id:requestId});
 if(error||!exact(data,['request_id','state','complete_export','expires_at','payload'])||data.request_id!==requestId||data.state!=='available'||data.complete_export!==false||
  !validPayload(data.payload,userId)||!timestamp(data.expires_at)||Date.parse(data.expires_at)<=Date.now()||
  Date.parse(data.expires_at)>Date.now()+24*60*60*1000)throw Error('Teilpaket nicht verfügbar');
 if(await sessionToken()!==before)throw Error('Anmeldung hat sich geändert');
 if(Date.parse(data.expires_at)<=Date.now())throw Error('Teilpaket nicht verfügbar');
 return {payload:data.payload,expiresAt:data.expires_at};
}
