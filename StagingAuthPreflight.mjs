import {assertTestMember,assertSessionIdentity} from './StagingAcceptanceCore.mjs';
// No application writes, no uploads, no moderation calls. Sign-in creates a
// real Auth session; scope local logout only revokes the newly created session.
export async function runAuthPreflight({creds,clients,onCheck=()=>{}}){
 if(creds.length!==3||clients.length!==3)throw Error('Exactly three designated accounts required');
 let passed=0;const accounts=[];const signedIn=[];
 const check=(name,ok)=>{if(!ok)throw Error(name);passed++;onCheck(name);};
 const result=(r,label)=>{if(r.error)throw Error(label);return r.data;};
 const one=async(client,table,columns,userId,label)=>result(await client.from(table).select(columns).eq('user_id',userId).single(),label);
 let failure=null;
 try{
  for(let i=0;i<3;i++){
   const client=clients[i],expected=creds[i],label='Account '+(i+1);
   const auth=result(await client.auth.signInWithPassword({email:expected.email,password:expected.password}),label+' login');
   signedIn.push(client);
   assertSessionIdentity(auth,expected);
   await assertTestMember(client);
   const verified=result(await client.auth.getUser(),label+' server identity');
   check(label+' server identity matches',verified?.user?.id===auth.user.id&&verified.user.email?.toLowerCase()===expected.email.toLowerCase());
   check(label+' email confirmed',!!verified.user.email_confirmed_at);
   const p=await one(client,'profiles','user_id,is_discoverable,moderation_status',auth.user.id,label+' profile');
   const v=await one(client,'verifications','status',auth.user.id,label+' verification');
   const m=await one(client,'memberships','status',auth.user.id,label+' membership');
   check(label+' approved beta profile',p?.user_id===auth.user.id&&p.moderation_status==='approved'&&v?.status==='verified'&&m?.status==='beta');
   accounts.push({client,id:auth.user.id,visible:p.is_discoverable===true});
  }
  check('Distinct authenticated accounts',new Set(accounts.map(x=>x.id)).size===3);
  check('Two visible actors and hidden control',accounts[0].visible&&accounts[1].visible&&!accounts[2].visible);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   if(i===j)continue;
   const actor=accounts[i],other=accounts[j],label='Account '+(i+1)+' to '+(j+1);
   const p=result(await actor.client.from('profiles').select('user_id').eq('user_id',other.id),label+' profile read');
   check(label+' profile visibility',Array.isArray(p)&&p.length===(other.visible?1:0)&&p.every(row=>row.user_id===other.id));
   for(const table of ['memberships','verifications']){
    // Fail on HTTP errors, even 401 or 403: this test expects RLS-filtered reads.
    const rows=result(await actor.client.from(table).select('status').eq('user_id',other.id),label+' '+table+' read');
    check(label+' '+table+' isolated',Array.isArray(rows)&&rows.length===0);
   }
  }
  for(let i=0;i<3;i++){
   const {client}=accounts[i],label='Account '+(i+1);
   const contacts=result(await client.from('contact_requests').select('id').limit(1),label+' contacts');
   const blocks=result(await client.from('blocks').select('blocked_id').limit(1),label+' blocks');
   check(label+' fresh contacts and blocks',Array.isArray(contacts)&&contacts.length===0&&Array.isArray(blocks)&&blocks.length===0);
  }
 }catch(e){failure=e;}
 finally{
  const cleanup=await Promise.allSettled(signedIn.map(client=>client.auth.signOut({scope:'local'})));
  if(cleanup.some(r=>r.status!=='fulfilled'||r.value?.error))throw Error('Test session cleanup not confirmed');
 }
 if(failure)throw failure;
 return {passed,scope:'auth_and_read_isolation_only'};
}
