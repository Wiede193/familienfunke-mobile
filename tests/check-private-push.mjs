import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sql=read('database/ff_private_push.sql'),client=read('PushDevice.js'),screen=read('PushSettings.jsx'),app=read('App.jsx');
assert.match(sql,/enabled boolean not null default false/);
assert.match(sql,/revoke execute on function public\.ff_push_register\(text\),public\.ff_push_register\(text,boolean\)/);
assert.match(sql,/private\.is_active_adult\(u\)/);
assert.match(sql,/private\.not_blocked\(n\.user_id,n\.actor_id\)/);
assert.match(sql,/d\.updated_at<=r\.newest/);
assert.match(sql,/d\.updated_at=r\.device_updated_at/);
assert.match(sql,/DeviceNotRegistered/);
assert.match(sql,/getReceipts/);
assert.match(sql,/body:=jsonb_build_object\('to',d\.expo_token,'title','Familienfunke','body','Du hast Neuigkeiten in der App\.','channelId','familienfunke','ttl',300\)/);
assert.match(sql,/vault\.decrypted_secrets/);
assert.match(client,/requestPermissionsAsync/);
assert.match(client,/getExpoPushTokenAsync\(\{projectId:PROJECT_ID\}\)/);
assert.match(client,/await disablePush\(userId\);\s*const \{error\}=await supabase\.auth\.signOut/);
assert.match(client,/ff_push_unregister/);
assert.match(screen,/accessibilityLabel=\{label\}/);
assert.match(screen,/status&&!status\.delivery_ready/);
assert.match(app,/tab==='push'\?<PushSettings/);
assert.match(app,/signOutWithPush\(me\)/);
assert.ok(JSON.parse(read('package.json')).dependencies['expo-notifications']);
assert.ok(JSON.parse(read('app.json')).expo.plugins.some(p=>Array.isArray(p)&&p[0]==='expo-notifications'));
console.log('Push: explizite Einwilligung, private Gerätezuordnung, Sperren, neutraler Versand und Receipt-Verarbeitung geprüft.');

import {privacySessionPilotEnabled,revokeOwnSessions} from '../PrivacySessionCore.mjs';
const stageUrl='https://trzficaeaczqpizgydbz.supabase.co';
assert.equal(privacySessionPilotEnabled(stageUrl,'1'),true);
assert.equal(privacySessionPilotEnabled(stageUrl,'0'),false);
assert.equal(privacySessionPilotEnabled('https://cycqdhjvbikrlzgliloo.supabase.co','1'),false);
assert.equal(privacySessionPilotEnabled(stageUrl+'.example.invalid','1'),false);
function mock({rpcError=false,wrongOwner=false,switchAccount=false,logoutError=false,initialWrong=false}={}){
 const calls=[];let reads=0;
 const api={auth:{getSession:async()=>{calls.push('session');reads++;return {data:{session:{user:{id:initialWrong||(switchAccount&&reads===2)?'B':'A'},access_token:'synthetic'}}};},signOut:async opts=>{calls.push('logout');assert.deepEqual(opts,{scope:'global'});return {error:logoutError?Error():null};}},rpc:async (name,args)=>{calls.push('prepare');assert.equal(name,'ff_privacy_prepare_global_logout');assert.deepEqual(args,{p_confirmed:true});return {data:{user_id:wrongOwner?'B':'A',mode:'push_revoked',auth_logout_completed:false,devices_removed:2,queued_removed:1},error:rpcError?Error():null};}};
 return {api,calls};
}
{
 const {api,calls}=mock();assert.deepEqual(await revokeOwnSessions({client:api,userId:'A'}),{authLogoutConfirmed:true});assert.deepEqual(calls,['session','prepare','session','logout']);
}
for(const flags of [{rpcError:true},{wrongOwner:true},{switchAccount:true},{initialWrong:true}]){
 const {api,calls}=mock(flags);await assert.rejects(revokeOwnSessions({client:api,userId:'A'}));assert.ok(!calls.includes('logout'));if(flags.initialWrong)assert.ok(!calls.includes('prepare'));
}
{
 const {api,calls}=mock({logoutError:true});await assert.rejects(revokeOwnSessions({client:api,userId:'A'}),/Auth-Abmeldung nicht bestätigt/);assert.ok(calls.includes('logout'));
}
const privacySql=read('database/ff_privacy_review_and_logout_20261205.sql');
for(const guard of ["p_confirmed IS DISTINCT FROM true","WHERE user_id=actor","'auth_logout_completed',false","private.ff_privacy_push_session_allowed()","s.user_id=actor","s.not_after>now()","revoked_before","pg_advisory_xact_lock","ON DELETE CASCADE"])assert.ok(privacySql.includes(guard),guard);
assert.doesNotMatch(privacySql,/DELETE\s+FROM\s+auth\.(sessions|users|refresh_tokens)/i);
assert.ok(read('PrivacyRequests.jsx').includes('onPress={confirmGlobalLogout}'));
console.log('Privacy logout sequencing, wrong account rejection and staging-only guard verified with synthetic mocks.');
assert.ok(screen.includes('disabled={busy||!status?.delivery_ready||!active}'),'Do not ask for native push permission while delivery is disabled');
