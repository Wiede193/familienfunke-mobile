import React,{useEffect,useRef,useState} from 'react';
import {Alert,Pressable,StyleSheet,Text,View} from 'react-native';
import {supabase} from './supabase';
import {privacyGlobalLogoutEnabled,signOutAllDevicesForPrivacy} from './PushDevice';
import PrivacyDeliveryPilot,{privacyDeliveryPilot} from './PrivacyDeliveryPilot';
import {FAMILY_COLORS as C} from './FamilyTheme';

const actions=[['access','Auskunft anfragen'],['export','Datenexport anfragen'],['delete','Kontolöschung beantragen']];
const subjects=['Datenschutz: Auskunft','Datenschutz: Datenexport','Datenschutz: Kontolöschung'];
const labels={open:'Eingegangen',reviewing:'In Bearbeitung',answered:'Beantwortet',closed:'Abgeschlossen'};
export default function PrivacyRequests({userId}){
 const [rows,setRows]=useState([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true;
  supabase.from('ff_support_requests').select('id,subject,status,created_at').eq('user_id',userId).in('subject',subjects).order('created_at',{ascending:false}).limit(30)
   .then(({data,error})=>{if(active){if(error)setNotice('Anfragen konnten nicht geladen werden.');else setRows(data||[]);}})
   .catch(()=>{if(active)setNotice('Anfragen konnten nicht geladen werden.');});
  return()=>{active=false;};
 },[userId,revision]);
 async function submit(action){
  if(lock.current||!alive.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await supabase.rpc('ff_request_privacy_action',{p_action:action});
   if(error||!data)throw Error();
   if(alive.current){setNotice('Anfrage gespeichert. Das Betreiberteam prüft sie.');setRevision(n=>n+1);}
  }catch{if(alive.current)setNotice('Keine sichere Bestätigung erhalten. Bitte aktualisiere die Übersicht, bevor du es erneut versuchst.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function globalLogout(){
  if(!privacyGlobalLogoutEnabled||lock.current||!alive.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{await signOutAllDevicesForPrivacy(userId);if(alive.current)setNotice('Abmeldung bestätigt.');}
  catch{if(alive.current)setNotice('Die vollständige Abmeldung wurde nicht bestätigt. Push kann bereits deaktiviert sein. Bitte prüfe die Verbindung und wiederhole die Abmeldung.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function confirmGlobalLogout(){
  Alert.alert('Alle Geräte abmelden?','Deine Push-Geräte werden abgemeldet. Anschließend wird die globale Konto-Abmeldung angefordert. Das Konto und seine Inhalte bleiben bestehen. Bereits versandte Hinweise lassen sich nicht zurückholen.',[
   {text:'Abbrechen',style:'cancel'},{text:'Alle Geräte abmelden',style:'destructive',onPress:globalLogout}
  ]);
 }
 function confirm(action){
  Alert.alert('Datenschutzanfrage senden?',action==='delete'?'Du beantragst die Löschung deines Kontos. Dein Konto wird dadurch noch nicht gelöscht. Das Betreiberteam prüft Identität und gesetzliche Aufbewahrungspflichten.':'Das Betreiberteam prüft deine Identität und bearbeitet die Anfrage.',[
   {text:'Abbrechen',style:'cancel'},{text:'Anfrage senden',onPress:()=>submit(action)}
  ]);
 }
 return <View style={styles.card}>
  <Text accessibilityRole="header" style={styles.title}>Datenschutz & Kontodaten</Text>
  <Text style={styles.body}>Hier kannst du Auskunft, einen Datenexport oder die Löschung deines Kontos beantragen. Es wird nicht automatisch gelöscht oder eine Datei erstellt. Das Betreiberteam muss die Anfrage bearbeiten.</Text>
  {actions.map(([key,label])=><Pressable key={key} accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>confirm(key)} style={[styles.button,busy&&{opacity:.5}]}><Text style={styles.buttonText}>{label}</Text></Pressable>)}
  <Pressable accessibilityRole="button" onPress={()=>setRevision(n=>n+1)} style={styles.button}><Text style={styles.buttonText}>Anfragen aktualisieren</Text></Pressable>
  {privacyGlobalLogoutEnabled?<Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={confirmGlobalLogout} style={[styles.button,busy&&{opacity:.5}]}><Text style={styles.buttonText}>Alle Geräte abmelden (Staging)</Text></Pressable>:null}
  {notice?<Text accessibilityLiveRegion="polite" style={styles.body}>{notice}</Text>:null}
  {rows.map(row=><View key={row.id} style={styles.row}><Text style={styles.body}>{row.subject.replace('Datenschutz: ','')} · {labels[row.status]||'Status prüfen'}</Text><Text style={styles.body}>{new Date(row.created_at).toLocaleDateString('de-DE')}</Text>{privacyDeliveryPilot&&row.status==='reviewing'&&row.subject!=='Datenschutz: Kontolöschung'?<PrivacyDeliveryPilot key={userId+'-'+row.id} userId={userId} requestId={row.id}/>:null}</View>)}
 </View>;
}
const styles=StyleSheet.create({card:{backgroundColor:C.white,borderColor:C.line,borderWidth:1,borderRadius:20,padding:18,gap:12,marginBottom:15},title:{fontSize:19,fontWeight:'800',color:C.ink},body:{fontSize:15,lineHeight:22,color:C.ink},button:{minHeight:48,borderColor:C.accentDark,borderWidth:1,borderRadius:12,padding:12,justifyContent:'center'},buttonText:{color:C.accentDark,fontSize:15,fontWeight:'700'},row:{borderTopColor:C.line,borderTopWidth:1,paddingTop:10}});
