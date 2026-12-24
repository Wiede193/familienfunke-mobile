import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {privacyDeliveryEnabled,readOwnPrivacyDelivery} from '../PrivacyDeliveryCore.mjs';
const date='2026-01-01T10:00:00Z';
const make=()=>({request_id:'request-A',state:'available',complete_export:false,expires_at:new Date(Date.now()+60000).toISOString(),payload:{
 schema_version:1,scope:'structured_account_pilot',complete_export:false,
 account:{user_id:'A',email:'synthetic@example.invalid',email_confirmed_at:date,created_at:date},
 visibility:true,verification:{status:'verified',reviewed_at:null},membership:{status:'active',trial_ends_at:null},
 notifications:{notify_matches:true,notify_requests:false,notify_messages:true},
 push_preferences:{push_enabled:false,match_alerts:true,request_alerts:true,message_alerts:false,market_alerts:false},price_alerts:null}});
function fixture({mutate=()=>{},firstOwner='A',secondOwner='A',firstToken='token-A',secondToken=firstToken,rpcError=false,sessionError=false,expireOnRecheck=false}={}){
 const data=make();mutate(data);let reads=0;const calls=[];
 const client={auth:{getSession:async()=>{reads++;calls.push('session');if(expireOnRecheck&&reads===2)data.expires_at='2020-01-01T00:00:00Z';return {data:{session:{user:{id:reads===1?firstOwner:secondOwner},access_token:reads===1?firstToken:secondToken}},error:sessionError?Error():null};}},rpc:async(name,args)=>{calls.push('rpc');assert.equal(name,'ff_privacy_read_delivery');assert.deepEqual(args,{p_request_id:'request-A'});return {data,error:rpcError?Error():null};}};
 return {client,calls,data};
}
const run=client=>readOwnPrivacyDelivery({client,userId:'A',requestId:'request-A'});
const good=fixture();assert.deepEqual(await run(good.client),{payload:good.data.payload,expiresAt:good.data.expires_at});assert.deepEqual(good.calls,['session','rpc','session']);
const nullable=fixture({mutate:d=>{for(const k of ['visibility','verification','membership','notifications','push_preferences','price_alerts'])d.payload[k]=null;}});await run(nullable.client);
for(const opts of [
 {firstOwner:'B'},{secondOwner:'B'},{firstToken:''},{secondToken:'token-new'},{rpcError:true},{sessionError:true},{expireOnRecheck:true},
 ...[
  d=>d.expires_at=new Date(Date.now()+25*3600000).toISOString(),d=>d.request_id='request-B',d=>d.state='revoked',d=>d.complete_export=true,d=>d.expires_at='bad',d=>d.expires_at='2020-01-01T00:00:00Z',
  d=>d.payload.account.user_id='B',d=>d.payload.schema_version=2,d=>d.payload.complete_export=true,d=>d.payload.scope='full',
  d=>d.payload.account.secret='not allowed',d=>d.payload.other_user='B',d=>d.extra='not allowed',
  d=>d.payload.notifications.notify_matches='true',d=>d.payload.membership={status:'active'},d=>d.payload.price_alerts={foreign:'B'},
  d=>delete d.payload.account.email,d=>d.payload.account.created_at='invalid'
 ].map(mutate=>({mutate}))
]){const f=fixture(opts);await assert.rejects(run(f.client));if(opts.firstOwner||opts.firstToken===''||opts.sessionError)assert.ok(!f.calls.includes('rpc'));}
const stage='https://trzficaeaczqpizgydbz.supabase.co';assert.equal(privacyDeliveryEnabled(stage,'1'),true);
assert.equal(privacyDeliveryEnabled(stage,'0'),false);assert.equal(privacyDeliveryEnabled('https://cycqdhjvbikrlzgliloo.supabase.co','1'),false);
const ui=readFileSync(new URL('../PrivacyDeliveryPilot.jsx',import.meta.url),'utf8');
assert.match(ui,/onAuthStateChange\(event=>/);assert.match(ui,/subscription\.unsubscribe\(\)/);assert.match(ui,/Date\.parse\(data\.expiresAt\)>Date\.now\(\)/);
console.log('Privacy delivery: 2 positive fixtures, 24 rejection fixtures, staging and UI guards verified (no HTTP).');
