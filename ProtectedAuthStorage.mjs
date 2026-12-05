// Dependency-injected candidate; no native wiring until npm lock and device acceptance.
export function createProtectedAuthStorage({secure,legacy}){
 const maxParts=64,partSize=350;
 let tail=Promise.resolve();
 const run=fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result;};
 const prefix=key=>{if(typeof key!=='string'||!/^[A-Za-z0-9_.-]{1,160}$/.test(key))throw Error('Invalid auth storage key');return 'ff.auth.v1.'+key;};
 const part=(p,i)=>p+'.part.'+i;
 const meta=async p=>{
  const raw=await secure.getItemAsync(p+'.meta');
  if(raw===null)return null;
  let m;try{m=JSON.parse(raw);}catch{throw Error('Invalid protected auth record');}
  if(!m||!['ready','pending'].includes(m.state)||!Number.isInteger(m.count)||m.count<0||m.count>maxParts)throw Error('Invalid protected auth record');
  return m;
 };
 const mark=(p,state,count)=>secure.setItemAsync(p+'.meta',JSON.stringify({state,count}));
 const erase=async(p,m)=>{
  if(!m)return;
  await mark(p,'pending',m.count);
  for(let i=0;i<m.count;i++)await secure.deleteItemAsync(part(p,i));
  await secure.deleteItemAsync(p+'.meta');
 };
 const prepare=async key=>{
  const p=prefix(key);
  // Never restore a session from the former unencrypted adapter.
  await legacy.removeItem(key);
  const marker=p+'.installed';
  if(await legacy.getItem(marker)!=='1'){
   await erase(p,await meta(p));
   await legacy.setItem(marker,'1');
  }
  return p;
 };
 return {
  getItem:key=>run(async()=>{
   const p=await prepare(key),m=await meta(p);
   if(!m)return null;
   if(m.state!=='ready'){await erase(p,m);return null;}
   let out='';
   for(let i=0;i<m.count;i++){
    const value=await secure.getItemAsync(part(p,i));
    if(value===null){await erase(p,m);return null;}
    out+=value;
   }
   return out;
  }),
  setItem:(key,value)=>run(async()=>{
   if(typeof value!=='string')throw Error('Invalid auth storage value');
   const chars=Array.from(value),chunks=[];
   for(let i=0;i<chars.length;i+=partSize)chunks.push(chars.slice(i,i+partSize).join(''));
   if(chunks.length>maxParts)throw Error('Protected auth record too large');
   const p=await prepare(key),old=await meta(p);
   const count=Math.max(old?.count||0,chunks.length);
   // Journal first: interruption cannot expose a partially replaced session.
   await mark(p,'pending',count);
   for(let i=0;i<chunks.length;i++)await secure.setItemAsync(part(p,i),chunks[i]);
   for(let i=chunks.length;i<count;i++)await secure.deleteItemAsync(part(p,i));
   await mark(p,'ready',chunks.length);
  }),
  removeItem:key=>run(async()=>{const p=await prepare(key);await erase(p,await meta(p));})
 };
}
