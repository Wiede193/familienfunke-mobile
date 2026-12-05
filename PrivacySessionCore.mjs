// Explicit self-service operation: push preparation is not proof of Auth logout.
export const PRIVACY_SESSION_STAGE_REF='trzficaeaczqpizgydbz';
export function privacySessionPilotEnabled(url,flag){
 return flag==='1'&&(url==='https://'+PRIVACY_SESSION_STAGE_REF+'.supabase.co'||url==='https://'+PRIVACY_SESSION_STAGE_REF+'.supabase.co/');
}
export async function revokeOwnSessions({client,userId}){
 if(!client||typeof userId!=='string'||!userId)throw Error('Anmeldung erforderlich');
 const assertAccount=async()=>{
  const {data,error}=await client.auth.getSession();
  if(error||data?.session?.user?.id!==userId||!data?.session?.access_token)throw Error('Anmeldung hat sich geändert');
 };
 await assertAccount();
 const {data,error}=await client.rpc('ff_privacy_prepare_global_logout',{p_confirmed:true});
 if(error||data?.user_id!==userId||data?.mode!=='push_revoked'||data?.auth_logout_completed!==false||
  !Number.isSafeInteger(data?.devices_removed)||data.devices_removed<0||
  !Number.isSafeInteger(data?.queued_removed)||data.queued_removed<0)throw Error('Push-Abmeldung nicht bestätigt');
 await assertAccount();
 const logout=await client.auth.signOut({scope:'global'});
 if(logout.error)throw Error('Auth-Abmeldung nicht bestätigt');
 return {authLogoutConfirmed:true};
}
