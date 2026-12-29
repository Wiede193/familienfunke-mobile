// Passwordless sign-up and returning users share one server-controlled flow.
export function emailAddress(value) {
 const email=String(value??'').trim();
 return email.length<=254&&/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)?email:'';
}
export function codeDigits(input) {
 const token=String(input??'').replace(/[\s-]/g,'');
 return /^\d{6,10}$/.test(token)?token:'';
}
export async function sendEmailCode(auth,value) {
 const email=emailAddress(value);
 if(!email)throw Error('invalid_email');
 const {error}=await auth.signInWithOtp({email,options:{shouldCreateUser:true}});
 if(error)throw error;
 return email;
}
export async function confirmEmailCode(auth,value,input) {
 const email=emailAddress(value),token=codeDigits(input);
 if(!email||!token)throw Error('invalid_input');
 const {data,error}=await auth.verifyOtp({email,token,type:'email'});
 if(error)throw error;
 if(!data?.session?.user?.email_confirmed_at)throw Error('no_verified_session');
 // Only the Auth listener publishes the new session.
}
export function emailCodeMessage(error,verify) {
 if(error?.status===429||['over_request_rate_limit','over_email_send_rate_limit'].includes(error?.code))
  return 'Zu viele Anfragen. Warte bitte ein paar Minuten und versuche es erneut.';
 if(error?.name==='AuthRetryableFetchError'||error?.name==='TypeError')
  return 'Verbindung unterbrochen. Prüfe dein Netz und versuche es erneut.';
 return verify?'Prüfe die Adresse und den neuesten Code oder fordere einen neuen an.':
  'Der Code konnte nicht versendet werden. Prüfe die Adresse und versuche es später erneut.';
}
