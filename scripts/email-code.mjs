import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {createClient} from '@supabase/supabase-js';
import {sendEmailCode,confirmEmailCode} from '../EmailCode.js';

const api='http://127.0.0.1:54321',mail='http://127.0.0.1:54324';
const newAuth=()=>createClient(api,'synthetic-local-client',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}).auth;
const users=['family','family-b','family-c'].map(name=>({address:name+'@example.invalid',auth:newAuth()}));
const {address,auth}=users[0];
function state(){
 return execFileSync('docker',['exec',process.argv[2],'psql','-U','postgres','-d','postgres','-Atc',
  "select count(*),count(p.user_id),count(m.user_id),count(v.user_id),count(u.email_confirmed_at),count(*) filter(where p.moderation_status='pending' and p.is_discoverable=false and m.status='beta' and v.status='unverified') from auth.users u left join public.profiles p on p.user_id=u.id left join public.memberships m on m.user_id=u.id left join public.verifications v on v.user_id=u.id where u.email in ('family@example.invalid','family-b@example.invalid','family-c@example.invalid')"],{encoding:'utf8'}).trim();
}
const seen=new Set();
async function receive(step,recipient){
 for(let i=0;i<30;i++){
  const index=await fetch(mail+'/api/v1/messages');
  if(!index.ok)throw Error('Local Mailpit API unavailable');
  const messages=(await index.json()).messages;
  const item=messages.find(m=>!seen.has(m.ID)&&m.To.some(to=>to.Address===recipient));
  if(item){
   seen.add(item.ID);
   const detail=await (await fetch(mail+'/api/v1/message/'+item.ID)).json();
   assert.deepEqual(detail.To.map(to=>to.Address),[recipient]);
   assert.equal(detail.Cc?.length||0,0);
   assert.equal(detail.Bcc?.length||0,0);
   const kind=['confirmation','magic_link'].find(v=>detail.Subject==='Familienfunke '+v);
   assert.equal(kind,step);
   const code=detail.HTML.match(/>\s*([0-9]{6,10})\s*<\//)?.[1];
   if(!code||!detail.HTML.includes('Gib den Code niemals weiter'))throw Error('Expected numerical code template missing');
   return code;
  }
  await wait(500);
 }
 throw Error('Expected local email missing: '+step);
}
assert.equal(state(),'0|0|0|0|0|0');
await Promise.all(users.map(user=>sendEmailCode(user.auth,user.address)));
for(const user of users){
 assert.ok(!(await user.auth.getSession()).data.session);
 user.code=await receive('confirmation',user.address);
}
assert.equal(state(),'3|0|0|0|0|0');
assert.equal(new Set(users.map(u=>u.code)).size,users.length);
assert.equal(seen.size,3);
console.log('PASS three concurrent sign-ups, separate private messages with distinct codes, no profile or session');
// Negative validation only in the isolated local emulator, with a synthetic invalid input.
await assert.rejects(confirmEmailCode(auth,address,users[0].code==='00000000'?'11111111':'00000000'));
assert.ok(!(await auth.getSession()).data.session);
assert.equal(state(),'3|0|0|0|0|0');
console.log('PASS invalid code does not create session or profile');
let confirmed=0;
for(const user of [users[2],users[0],users[1]]){
 await confirmEmailCode(user.auth,user.address,user.code);
 delete user.code;
 const account=(await user.auth.getUser()).data.user;
 assert.ok(account?.id&&account.email===user.address&&account.email_confirmed_at);
 user.id=account.id;
 confirmed++;
 assert.equal(state(),[3,...Array(5).fill(confirmed)].join('|'));
 for(const pending of users.filter(u=>!u.id))assert.ok(!(await pending.auth.getSession()).data.session);
}
assert.equal(new Set(users.map(u=>u.id)).size,3);
console.log('PASS out-of-order confirmations, three separate accounts and pending private profiles');
for(const u of users){
 assert.ok(!(await u.auth.signOut()).error);
 assert.ok(!(await u.auth.getSession()).data.session);
}
await wait(2500);
await Promise.all(users.map(user=>sendEmailCode(user.auth,user.address)));
for(const user of users){
 const next=await receive('magic_link',user.address);
 await confirmEmailCode(user.auth,user.address,next);
 assert.ok((await user.auth.getUser()).data.user?.id===user.id);
 assert.ok(!(await user.auth.signOut()).error);
}
assert.equal(state(),'3|3|3|3|3|3');
assert.equal(seen.size,6);
assert.equal((await (await fetch(mail+'/api/v1/messages')).json()).total,6);
console.log('PASS each returning user gets a separate sign-in email, same identity, no duplicate profiles');
