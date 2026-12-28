import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {createClient} from '@supabase/supabase-js';
import {sendEmailCode,confirmEmailCode} from '../EmailCode.js';

const settings=JSON.parse(readFileSync(process.argv[2]));
const api=settings.API_URL,mail=settings.MAILPIT_URL||settings.INBUCKET_URL||'http://127.0.0.1:54324';
for(const url of [api,mail])assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
const {auth}=createClient(api,settings.PUBLISHABLE_KEY||settings.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const address='family@example.invalid';
function state(){
 return execFileSync('docker',['exec',process.argv[3],'psql','-U','postgres','-d','postgres','-Atc',
  "select count(*),count(p.user_id),count(m.user_id),count(v.user_id),count(u.email_confirmed_at),count(*) filter(where p.moderation_status='pending' and p.is_discoverable=false and m.status='beta' and v.status='unverified') from auth.users u left join public.profiles p on p.user_id=u.id left join public.memberships m on m.user_id=u.id left join public.verifications v on v.user_id=u.id where u.email='family@example.invalid'"],{encoding:'utf8'}).trim();
}
const seen=new Set();
async function receive(step){
 for(let i=0;i<30;i++){
  const index=await fetch(mail+'/api/v1/messages');
  if(!index.ok)throw Error('Local Mailpit API unavailable');
  const messages=(await index.json()).messages;
  const item=messages.find(m=>!seen.has(m.ID));
  if(item){
   seen.add(item.ID);
   const detail=await (await fetch(mail+'/api/v1/message/'+item.ID)).json();
   assert.equal(detail.To[0].Address,address);
   const kind=['confirmation','magic_link'].find(v=>detail.Subject==='Familienfunke '+v);
   console.log('Local mail step',step,'template',kind||'other');
   const code=detail.HTML.match(/>\s*([0-9]{8})\s*<\//)?.[1];
   if(!code||!detail.HTML.includes('Gib den Code niemals weiter'))throw Error('Expected numerical code template missing');
   return code;
  }
  await wait(500);
 }
 throw Error('Expected local email missing: '+step);
}
assert.equal(state(),'0|0|0|0|0|0');
await sendEmailCode(auth,address);
assert.ok(!(await auth.getSession()).data.session);
assert.equal(state(),'1|0|0|0|0|0');
const first=await receive('confirmation');
console.log('PASS registration mail delivered, no profile or session before confirmation');
// One synthetic negative test in an isolated disposable project.
await assert.rejects(confirmEmailCode(auth,address,first==='00000000'?'11111111':'00000000'));
assert.ok(!(await auth.getSession()).data.session);
assert.equal(state(),'1|0|0|0|0|0');
console.log('PASS invalid code does not create session or profile');
await confirmEmailCode(auth,address,first);
const id=(await auth.getUser()).data.user?.id;
assert.ok(id);
assert.equal(state(),'1|1|1|1|1|1');
assert.ok(!(await auth.signOut()).error);
assert.ok(!(await auth.getSession()).data.session);
console.log('PASS confirmation, private pending profile, sign-out');
await wait(2500);
await sendEmailCode(auth,address);
const next=await receive('magic_link');
await confirmEmailCode(auth,address,next);
assert.ok((await auth.getUser()).data.user?.id===id);
assert.equal(state(),'1|1|1|1|1|1');
assert.ok(!(await auth.signOut()).error);
console.log('PASS repeat email, same user, no duplicate profile');
