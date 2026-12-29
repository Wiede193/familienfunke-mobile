import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../App.jsx',import.meta.url),'utf8');
const extract=(start,end)=>{
  const i=app.indexOf(start),j=app.indexOf(end,i);
  assert.ok(i>=0&&j>i,'Missing '+start);
  return app.slice(i,j);
};
const initial=extract('const load=useCallback(async(silent=false)=>','async function loadMoreFamilies()');
assert.ok((initial.match(/retryRead\(/g)||[]).length>=9,'Only account-scoped reads receive bounded retry');
assert.ok(initial.includes('setConnectionIssue(isTransientFailure(e))'),'Connection indicator must reflect actual failed read');
assert.ok(initial.includes('setConnectionIssue(false)'),'Successful reload must clear connection warning');
assert.ok(app.includes('const [connectionIssue,setConnectionIssue]=useState(false)'));
assert.ok(app.includes('Daten erneut laden'),'Users need a manual reload');
const market=extract('function MarketScreen(','function MarketSortSelect(');
assert.ok(market.includes('Basarsuche erneut versuchen'),'Failed catalog query requires manual retry');
assert.match(market,/\},\[[^\]\n]*\bsearchRetry\b[^\]\n]*\]\);/,'Retry must affect search useEffect');
assert.ok(market.includes("retryRead("),'Buyer search should retry temporary network errors once');
const login=extract('function Login(','export default function App()');
assert.ok(login.includes('signInLock.current=true'),'Login must synchronously lock double taps');
assert.ok(login.includes('finally{signInLock.current=false;setBusy(false);'));
const actions=extract('async function sendChatMessage(body,contactId)','function report(type,id)');
assert.equal((actions.match(/actionGate.current.acquire\(\)/g)||[]).length,3,'All write entrypoints use the same immediate gate');
assert.equal((actions.match(/actionGate.current.release\(ticket\)/g)||[]).length,3,'Write gate must be released in all finally blocks');
assert.ok(actions.includes('if(isTransientFailure(sendError))'),'Ambiguous chat send should not invite blind resending');
assert.ok(!actions.includes('retryRead('),'Writes must NEVER be retried automatically');
assert.ok(app.includes('actionGate.current.reset()'),'Account changes must invalidate old write ticket');
assert.ok(app.includes('const mutationError = error => isTransientFailure(error)'));
const module=readFileSync(new URL('../NetworkResilience.js',import.meta.url),'utf8');
assert.ok(module.includes('return await operation();'),'One bounded retry is permitted');
assert.ok(!module.includes('while ('),'No unbounded retry loops');
console.log('Connection banner, search retry and single-flight actions wired into app.');

const root=readFileSync(new URL('../index.js',import.meta.url),'utf8');
const recovery=readFileSync(new URL('../AppRecoveryBoundary.jsx',import.meta.url),'utf8');
assert.ok(root.includes('<AppRecoveryBoundary><App/></AppRecoveryBoundary>'));
assert.ok(recovery.includes('getDerivedStateFromError'));
assert.ok(recovery.includes('FF-UI-01'));
assert.doesNotMatch(recovery,/fetch\(|\.rpc\(|console\.|error\.stack/,'No telemetry or raw error logging');
assert.match(app,/if\(!me\|\|!connectionIssue\|\|loading\|\|busy\|\|profileDirty\|\|chatDraftDirty\|\|eventDraftDirty\|\|tab!=='home'\)return/);
assert.match(app,/if\(state==='active'&&accountRef.current===me\)load\(true\)/);

assert.match(market,/p_offset:searchPage\*40/);
assert.match(market,/if\(searchPage===0\)setRemoteListings\(\[\]\)/);
assert.match(market,/onPress=\{\(\)=>setSearchRetry\(n=>n\+1\)\}/);

const {emailAddress,codeDigits,sendEmailCode,confirmEmailCode,emailCodeMessage}=await import('../EmailCode.js');
assert.doesNotMatch(app,/signInWithPassword|updateUser\(\{password/);
assert.match(login,/disabled=\{busy\|\|waiting\}/);
assert.match(login,/Ich habe einen Code/);
assert.match(login,/Adresse ändern/);
assert.match(login,/accessibilityLiveRegion="polite"/);
for(const value of ['','@','x@y','bad @test.de','a@@test.de','x@y..de'])assert.equal(emailAddress(value),'');
assert.equal(codeDigits(' 00 12-34 '),'001234');
for(const value of ['','1','0000zx','12345','01234567890','123456.'])assert.equal(codeDigits(value),'');
const calls=[];
const address='family+demo@example.invalid';
const auth={
 signInWithOtp:async args=>{calls.push(args);return {data:{session:null}}},
 verifyOtp:async args=>{calls.push(args);return {data:{session:{user:{email_confirmed_at:'confirmed'}}}}}
};
await assert.rejects(sendEmailCode(auth,'bad'));
await assert.rejects(confirmEmailCode(auth,address,'xx03'));
assert.deepEqual(calls,[]);
assert.equal(await sendEmailCode(auth,' '+address+' '),address);
await confirmEmailCode(auth,address,' 00-12 3456 ');
assert.deepEqual(calls,[{email:address,options:{shouldCreateUser:true}},{email:address,token:'00123456',type:'email'}]);
await assert.rejects(confirmEmailCode({verifyOtp:async()=>({data:{session:null}})},address,'001234'));
for(const method of ['signInWithOtp','verifyOtp']){
 const fault={status:429,message:address};
 const api={[method]:async()=>({error:fault})};
 await assert.rejects(method==='verifyOtp'?confirmEmailCode(api,address,'991234'):sendEmailCode(api,address),e=>e===fault);
 assert.match(emailCodeMessage(fault,true),/Zu viele/);
 assert.equal(emailCodeMessage({message:address},false).includes(address),false);
}
