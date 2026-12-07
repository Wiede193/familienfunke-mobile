import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sql=read('database/ff_security_hardening_20261121.sql');
const legacy=read('supabase/functions/moderate-market-listing/index.ts');
assert.match(legacy,/status:410/);
assert.doesNotMatch(legacy,/supabaseAdmin|\.update\(|\.insert\(|fetch\(/);
assert.match(sql,/private\.is_active_adult\(participants\.sender_id\)/);
assert.match(sql,/private\.is_active_adult\(participants\.recipient_id\)/);
assert.match(sql,/private\.not_blocked\(participants\.sender_id, participants\.recipient_id\)/);
assert.match(sql,/FF_MSG_LIMIT_5/);
assert.match(sql,/p_limit is null or p_offset is null/);
assert.ok(sql.indexOf('length(p_query)>160')<sql.indexOf('terms:=private.ff_market_normalize_query(p_query)'));
assert.match(sql,/l\.seller_id = ff_market_photos\.seller_id/);
assert.doesNotMatch(sql,/l\.seller_id = l\.seller_id/);
console.log('Sicherheits-Regressionstests: Altendpunkt, Chat-Sperren, Suchlimits, Fotozuordnung.');

const privacy=read('database/ff_privacy_requests_20261201.sql');
const privacyUI=read('PrivacyRequests.jsx');
const ops=read('database/ff_admin_ops_status_20261201.sql');
for(const source of [privacy,ops]){
 assert.match(source,/private\.ff_admin_mfa_required/);
 assert.match(source,/s\.role='owner'/);
 assert.match(source,/auth\.jwt\(\).*aal/);
 assert.match(source,/FROM PUBLIC,anon,authenticated,service_role/);
}
assert.match(privacy,/pg_advisory_xact_lock/);
assert.match(privacy,/user_id\s*=\s*u/);
assert.doesNotMatch(privacy,/DELETE\s+FROM\s+auth\.users/i,'Privacy intake must never delete an account');
assert.match(privacyUI,/eq\('user_id',userId\)/);
assert.match(privacyUI,/onPress:\(\)=>submit\(action\)/);
assert.match(privacyUI,/nicht automatisch gelöscht/);
assert.ok(read('AboutAndHelp.jsx').includes('<PrivacyRequests key={userId} userId={userId}/>'));
assert.ok(read('App.jsx').includes('<TechnicalHelpScreen key={me} userId={me}'));
console.log('Privacy intake, account scoping and owner-only status checks passed');

// Static checks for the staging-only partial export; live SQL acceptance is separate.
{
 const draft=readFileSync(new URL('../database/ff_privacy_export_draft_20261205.sql',import.meta.url),'utf8');
 for(const guard of ["SET search_path TO ''","s.role='owner'","auth.jwt()->>'aal'","s.aal='aal2'","s.user_id=actor","s.not_after>now()","private.ff_admin_mfa_required","p_limit NOT BETWEEN 1 AND 50","r.id=p_request_id","r.status IN ('open','reviewing')","c.user_id=target","l.seller_id=target","f.owner_id=target","'complete_export',false","ENABLE ROW LEVEL SECURITY","FROM PUBLIC,anon,authenticated,service_role"])if(!draft.includes(guard))throw Error('Missing privacy export guard: '+guard);
 if(/SELECT\s+\*/i.test(draft.replace(/^\s*--.*$/gm,'')))throw Error('Privacy export must use explicit field allowlists');
}

{
 const plan=readFileSync(new URL('../database/ff_deletion_plan_preview_20261205.sql',import.meta.url),'utf8');
 for(const guard of ["STABLE SECURITY DEFINER","SET search_path TO ''","s.role='owner'","s.aal='aal2'","s.user_id=actor","s.not_after>now()","r.id=p_request_id","r.status IN ('open','reviewing')","'execution_permitted',false","'direct_fk_blockers'","'third_party_effects'","'residual_candidates'"])if(!plan.includes(guard))throw Error('Missing deletion plan guard: '+guard);
 if(/\b(DELETE\s+FROM|UPDATE\s+(public|private|auth|storage)\.|INSERT\s+INTO|TRUNCATE|DROP\s+TABLE)\b/i.test(plan.replace(/^\s*--.*$/gm,'')))throw Error('Deletion plan must not mutate account data');
}

import {privacyDeliveryEnabled,readOwnPrivacyDelivery} from '../PrivacyDeliveryCore.mjs';
{
 const stage='https://trzficaeaczqpizgydbz.supabase.co';
 assert.equal(privacyDeliveryEnabled(stage,'1'),true);
 assert.equal(privacyDeliveryEnabled(stage,'0'),false);
 assert.equal(privacyDeliveryEnabled('https://cycqdhjvbikrlzgliloo.supabase.co','1'),false);
 const sql=read('database/ff_privacy_delivery_pilot_20261205.sql');
 for(const guard of ["ENABLE ROW LEVEL SECURITY","r.user_id=actor","d.recipient_id=actor","s.user_id=actor","s.aal='aal2'","session_created<=rec.approved_at","interval '15 minutes'","interval '24 hours'","d.revoked_at IS NULL","d.expires_at>clock_timestamp()","sha256(convert_to(payload::text,'UTF8'))","'complete_export',false"])assert.ok(sql.includes(guard),guard);
 const ui=read('PrivacyDeliveryPilot.jsx');assert.ok(ui.includes("AppState.addEventListener('change'")&&ui.includes("seq.current===ticket"));assert.ok(!/AsyncStorage|console\.|FileSystem/.test(ui));
 function fixture({foreign=false,changed=false,rpcError=false}={}){let n=0;return {auth:{getSession:async()=>({data:{session:{user:{id:changed&&++n===2?'B':'A'},access_token:'fixture'}}})},rpc:async(name,args)=>{assert.equal(name,'ff_privacy_read_delivery');assert.deepEqual(args,{p_request_id:'Q'});return {error:rpcError?Error():null,data:{request_id:'Q',state:'available',complete_export:false,expires_at:new Date(Date.now()+60000).toISOString(),payload:{schema_version:1,scope:'structured_account_pilot',complete_export:false,account:{user_id:foreign?'B':'A',email:'synthetic@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',created_at:'2026-01-01T00:00:00Z'},visibility:null,verification:null,membership:null,notifications:null,push_preferences:null,price_alerts:null}}};}};}
 assert.equal((await readOwnPrivacyDelivery({client:fixture(),userId:'A',requestId:'Q'})).payload.account.user_id,'A');
 for(const f of [{foreign:true},{changed:true},{rpcError:true}])await assert.rejects(readOwnPrivacyDelivery({client:fixture(f),userId:'A',requestId:'Q'}));
}

{
 const sql=read('database/ff_privacy_scope_and_fixture_erasure_20261205.sql');
 for(const guard of ["p_section='sent_messages' AND m.sender_id=target","p_section='notifications' AND n.user_id=target","CREATE FUNCTION private.ff_privacy_erase_fixture","private.ff_privacy_erase_fixture_allowlist a ON a.request_id=r.id AND a.user_id=r.user_id","r.status='reviewing'","r.user_id<>actor","REVOKE ALL ON FUNCTION private.ff_privacy_erase_fixture(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role","ENABLE ROW LEVEL SECURITY","'account_deleted',false","family_event_id IS NULL AND partner_event_id IS NULL"])assert.ok(sql.includes(guard),guard);
 assert.doesNotMatch(sql,/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.ff_privacy_erase_fixture/i);
 assert.doesNotMatch(sql,/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+private\.ff_privacy_erase_fixture/i);
}

{
 const media=read('database/ff_privacy_media_inventory_20261205.sql');
 for(const guard of ["STABLE SECURITY DEFINER","SET search_path TO ''","s.role='owner'","s.aal='aal2'","r.id=p_request_id","r.status='reviewing'","uid=target","missing_current_metadata","foreign_reference_conflict","object_owner_mismatch","'physical_files_verified',false","'execution_permitted',false","FROM PUBLIC,anon,authenticated,service_role"])assert.ok(media.includes(guard),guard);
 assert.doesNotMatch(media.replace(/^\s*--.*$/gm,''),/\b(DELETE\s+FROM|UPDATE\s+(public|private|auth|storage)\.|INSERT\s+INTO|TRUNCATE|DROP\s+TABLE)\b/i);
}

 // Build-config regression; actual merged AndroidManifest and device behaviour require native acceptance.
{
 const config=JSON.parse(read('app.json')).expo;
 const blocked=config.android.blockedPermissions||[];
 for(const permission of ['RECORD_AUDIO','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','ACCESS_BACKGROUND_LOCATION']){
  assert.ok(blocked.includes('android.permission.'+permission),'Unneeded Android permission not explicitly blocked: '+permission);
  assert.ok(!(config.android.permissions||[]).includes('android.permission.'+permission),'Conflicting Android permission: '+permission);
 }
 assert.ok(!blocked.includes('android.permission.CAMERA'),'Photo capture must remain available');
 const picker=config.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-image-picker');
 assert.equal(picker?.[1]?.microphonePermission,false);
 console.log('Android permission configuration verified (native manifest/device acceptance pending)');
}
