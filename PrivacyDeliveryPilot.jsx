import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,Text,View} from 'react-native';
import {supabase} from './supabase';
import {privacyDeliveryEnabled,readOwnPrivacyDelivery} from './PrivacyDeliveryCore.mjs';
import {FAMILY_COLORS as C} from './FamilyTheme';
export const privacyDeliveryPilot=privacyDeliveryEnabled(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_FF_PRIVACY_DELIVERY_PILOT);
export default function PrivacyDeliveryPilot({userId,requestId}){
 return <DeliveryView key={JSON.stringify([userId,requestId])} userId={userId} requestId={requestId}/>;
}
function DeliveryView({userId,requestId}){
 const [result,setResult]=useState(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const mounted=useRef(false),seq=useRef(0),lock=useRef(false);
 function clear(){seq.current++;lock.current=false;setResult(null);setBusy(false);setNotice('');}
 useEffect(()=>{
  mounted.current=true;
  const sub=AppState.addEventListener('change',state=>{if(state!=='active'&&mounted.current)clear();});
  const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event!=='INITIAL_SESSION'&&mounted.current)clear();});
  return()=>{mounted.current=false;seq.current++;sub.remove();subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!result)return;
  // Limit in-memory display even if an expiry or revocation happened after read.
  const remaining=Math.max(0,Date.parse(result.expiresAt)-Date.now());
  const timer=setTimeout(()=>{if(mounted.current)clear();},Math.min(remaining,120000));
  return()=>clearTimeout(timer);
 },[result]);
 async function load(){
  if(!privacyDeliveryPilot||!mounted.current||lock.current||AppState.currentState!=='active')return;
  lock.current=true;const ticket=++seq.current;setBusy(true);setResult(null);setNotice('');
  try{
   const data=await readOwnPrivacyDelivery({client:supabase,userId,requestId});
   if(mounted.current&&seq.current===ticket&&AppState.currentState==='active'&&Date.parse(data.expiresAt)>Date.now())setResult(data);
  }catch{if(mounted.current&&seq.current===ticket)setNotice('Kein freigegebenes Teilpaket verfügbar. Melde dich neu an oder frage beim Betreiberteam nach.');}
  finally{if(mounted.current&&seq.current===ticket){lock.current=false;setBusy(false);}}
 }
 if(!privacyDeliveryPilot)return null;
 return <View style={{gap:8,paddingVertical:8}}>
  <Text style={{color:C.ink,fontSize:14}}>Test: geprüfte Kontodaten. Nur nach neuer Anmeldung und Freigabe durch den Betreiber. Kein vollständiger Datenexport.</Text>
  <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{disabled:busy}} onPress={load} style={{minHeight:48,padding:12,borderWidth:1,borderColor:C.accentDark,borderRadius:12}}><Text style={{color:C.accentDark,fontWeight:'700'}}>{busy?'Wird geprüft …':'Teilpaket abrufen (Staging)'}</Text></Pressable>
  {notice?<Text accessibilityLiveRegion="polite" style={{color:C.ink}}>{notice}</Text>:null}
  {result?<View style={{gap:8}}>
    <Text style={{color:C.ink,fontSize:14}}>Geschützter Abruf · Anzeige wird nach spätestens zwei Minuten oder beim Verlassen des Vordergrunds geleert. Bereits gelesene Inhalte können nicht zurückgerufen werden.</Text>
    <Text selectable style={{color:C.ink,fontSize:14}}>{JSON.stringify(result.payload,null,2)}</Text>
    <Pressable accessibilityRole="button" onPress={clear} style={{minHeight:48,padding:12,borderWidth:1,borderColor:C.accentDark,borderRadius:12}}><Text style={{color:C.accentDark,fontWeight:'700'}}>Ansicht leeren</Text></Pressable>
  </View>:null}
 </View>;
}
