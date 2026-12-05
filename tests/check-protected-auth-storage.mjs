import assert from 'node:assert/strict';
import {createProtectedAuthStorage} from '../ProtectedAuthStorage.mjs';
async function testProtectedAuthStorage(factory,check){
 const secureMap=new Map(),legacyMap=new Map();let fail=false;
 const secure={getItemAsync:async k=>secureMap.get(k)??null,setItemAsync:async(k,v)=>{if(fail&&k.endsWith(".part.1"))throw Error("fixture");secureMap.set(k,v)},deleteItemAsync:async k=>{secureMap.delete(k)}};
 const legacy={getItem:async k=>legacyMap.get(k)??null,setItem:async(k,v)=>{legacyMap.set(k,v)},removeItem:async k=>{legacyMap.delete(k)}};
 const a=factory({secure,legacy});const key="sb-test-auth-token";
 legacyMap.set(key,"old plaintext");check(await a.getItem(key)===null&&!legacyMap.has(key));
 const v="ä😀".repeat(2000);await a.setItem(key,v);check(await a.getItem(key)===v);check([...secureMap.values()].every(x=>encodeURIComponent(x).replace(/%[0-9A-F]{2}/g,"x").length<=1400));check(![...legacyMap.values()].includes(v));
 await a.setItem(key,"short");check(await a.getItem(key)==="short"&&[...secureMap.keys()].filter(x=>x.includes(".part.")).length===1);
 fail=true;try{await a.setItem(key,v);throw Error("no failure")}catch(e){check(e.message==="fixture")}fail=false;check(await a.getItem(key)===null);
 await a.setItem(key,"old");legacyMap.clear();check(await a.getItem(key)===null);
 await Promise.all([a.setItem(key,"A"),a.setItem(key,"B")]);check(await a.getItem(key)==="B");await a.removeItem(key);check(await a.getItem(key)===null&&secureMap.size===0);
}
await testProtectedAuthStorage(createProtectedAuthStorage,b=>assert.ok(b));
console.log('Protected auth storage candidate: 10 simulated checks passed');
