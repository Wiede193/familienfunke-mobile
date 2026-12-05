import {privacySessionPilotEnabled} from './PrivacySessionCore.mjs';
// Same exact staging gate, separate opt-in for sensitive disclosure.
export const privacyDeliveryEnabled=(url,flag)=>privacySessionPilotEnabled(url,flag);
export async function readOwnPrivacyDelivery({client,userId,requestId}){
 const assertAccount=async()=>{
  const {data,error}=await client.auth.getSession();
  if(error||data?.session?.user?.id!==userId||!data?.session?.access_token)throw Error('Anmeldung hat sich geändert');
 };
 if(!client||!userId||!requestId)throw Error('Anmeldung und Antrag erforderlich');
 await assertAccount();
 const {data,error}=await client.rpc('ff_privacy_read_delivery',{p_request_id:requestId});
 if(error||data?.request_id!==requestId||data?.state!=='available'||data?.complete_export!==false||
  data?.payload?.scope!=='structured_account_pilot'||data.payload.complete_export!==false||
  data.payload.account?.user_id!==userId||!Number.isFinite(Date.parse(data.expires_at)))throw Error('Teilpaket nicht verfügbar');
 await assertAccount();
 return {payload:data.payload,expiresAt:data.expires_at};
}
