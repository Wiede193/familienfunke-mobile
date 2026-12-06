import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {supabase} from './supabase';
import {FAMILY_COLORS as C} from './FamilyTheme';
import {FAMILY_UI as UI,FAMILY_RADII as R} from './FamilyTheme';
import SearchResultFeedback from './SearchResultFeedback';
import {fetchPublicEventPage,mergePublicEventRows,PUBLIC_EVENT_MAX_ROWS} from './OfficialEventPageCore.mjs';
import {OFFICIAL_EVENT_DISTRICTS,OFFICIAL_EVENT_CATEGORIES,officialEventRange,officialEventDay,officialEventDateLabel,officialEventVisible} from './OfficialFamilyEventUtils';

// Official/third-party events are distinct from Familienfunke's own family meetings.
// No Google scraping, no automatic participation or profile/health data transfer.
const categoryName=id=>OFFICIAL_EVENT_CATEGORIES.find(x=>x.id===id)?.label||'Familienveranstaltung';
const regionName=id=>OFFICIAL_EVENT_DISTRICTS.find(x=>x.id===id)?.label||id;
function SelectRow({label,options,value,onChange}){
 return <View style={{marginTop:10}}>
  <Text style={s.sub}>{label}</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,paddingVertical:8}}>
   {options.map(option=><Pressable key={option.id} accessibilityRole="button"
     accessibilityState={{selected:value===option.id}}
     onPress={()=>onChange(option.id)} style={[s.chip,value===option.id&&s.chipSelected]}>
      <Text style={[s.chipText,value===option.id&&s.chipTextSelected]}>{option.label}</Text>
   </Pressable>)}
  </ScrollView>
 </View>;
}
export default function OfficialFamilyEvents({userId,month=null,compact=false,onSaved,onEventsLoaded}){
 const [district,setDistrict]=useState('all'),[category,setCategory]=useState('all');
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [expandedEvents,setExpandedEvents]=useState({});
 const [revision,setRevision]=useState(0),[savingKey,setSavingKey]=useState(null);
 const [page,setPage]=useState(null);
 const seq=useRef(0),pending=useRef(null),lock=useRef(false);
 const range=officialEventRange(month),today=officialEventRange(null).from;
 const from=range.from>today?range.from:today,to=range.to;
 const queryKey=JSON.stringify([userId,from,to,district,category,revision]);
 const currentPage=page?.key===queryKey?page:null;
 const loading=!currentPage||currentPage.loading;
 const error=currentPage?.error||'';
 const hasMore=!!currentPage?.hasMore;
 const atLimit=hasMore&&currentPage.nextOffset>=PUBLIC_EVENT_MAX_ROWS;
 const shown=useMemo(()=>currentPage?.rows?.filter(e=>officialEventVisible(e,district,category,today))||[],[currentPage?.rows,district,category,today]);
 useEffect(()=>{onEventsLoaded?.(shown);},[shown,onEventsLoaded]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',next=>{if(next==='active')setRevision(x=>x+1);});
  return()=>sub.remove();
 },[]);
 async function loadPage(offset,generation,key){
  if(pending.current||generation!==seq.current)return;
  const controller=new AbortController();
  const ticket={controller,generation,key,offset};pending.current=ticket;
  const timeout=setTimeout(()=>controller.abort(),15000);
  setPage(old=>old?.key===key?{...old,loading:true,error:''}:{key,rows:[],nextOffset:0,hasMore:false,loading:true,error:''});
  try{
   const data=await fetchPublicEventPage(supabase,{from,to,district,category,offset,signal:controller.signal});
   if(pending.current!==ticket||seq.current!==generation)return;
   setPage(old=>{if(old?.key!==key)return old;return {...old,rows:mergePublicEventRows(offset===0?[]:old.rows,data.rows),nextOffset:data.nextOffset,hasMore:data.hasMore,loading:false,error:''};});
  }catch{
   if(pending.current===ticket&&seq.current===generation)setPage(old=>old?.key===key?{...old,loading:false,error:'Termine können derzeit nicht vollständig geladen werden.'}:old);
  }finally{clearTimeout(timeout);if(pending.current===ticket)pending.current=null;}
 }
 useEffect(()=>{
  const generation=++seq.current;
  setExpandedEvents({});
  setPage({key:queryKey,rows:[],nextOffset:0,hasMore:false,loading:true,error:''});
  loadPage(0,generation,queryKey);
  return()=>{seq.current++;if(pending.current?.generation===generation){pending.current.controller.abort();pending.current=null;}};
 },[queryKey]);
 function loadMore(){
  if(!currentPage||loading||pending.current||atLimit)return;
  if(error||hasMore)loadPage(currentPage.nextOffset,seq.current,queryKey);
 }
 async function save(event){
  if(lock.current||!userId)return;
  lock.current=true;setSavingKey(event.id);
  const title=event.title.slice(0,100),day=event.start_date;
  try{
   const {data:session,error:authError}=await supabase.auth.getSession();
   if(authError||session.session?.user?.id!==userId)throw Error('Deine Anmeldung hat sich geändert.');
   const {data:existing,error:lookupError}=await supabase.from('ff_personal_calendar')
     .select('id').eq('user_id',userId).eq('kind','personal')
     .eq('title',title).eq('day',day).limit(1);
   if(lookupError)throw Error('Kalenderzugriff fehlgeschlagen.');
   if(existing?.length){
    Alert.alert('Bereits vorgemerkt','Dieser Termin steht bereits in deinem privaten Kalender.');
    return;
   }
   const note=('Öffentlicher Veranstaltungstipp – keine Anmeldung oder Teilnahmebestätigung. Quelle: '+event.source_url).slice(0,500);
   const {error:saveError}=await supabase.from('ff_personal_calendar').insert({
    user_id:userId,kind:'personal',title,day,
    local_time:event.start_time?String(event.start_time).slice(0,5):null,note
   });
   if(saveError)throw Error('Der Termin konnte nicht vorgemerkt werden. Kalenderlimit und Verbindung prüfen.');
   Alert.alert('Privat vorgemerkt','Das ist keine Anmeldung. Bitte Veranstaltungsangaben und mögliche Tickets bei der Originalquelle prüfen.');
   onSaved?.();
  }catch(e){Alert.alert('Kalender',e.message||'Speichern fehlgeschlagen.');}
  finally{lock.current=false;setSavingKey(null);}
 }
 const openSource=url=>Linking.openURL(url).catch(()=>Alert.alert('Quelle nicht erreichbar','Die Originalseite konnte nicht geöffnet werden.'));
 return <View style={s.section}>
  <Text accessibilityRole="header" style={s.heading}>{compact?'Offizielle Familienveranstaltungen im Monat':'Offizielle Familienveranstaltungen in Deutschland'}</Text>
  <Text style={s.description}>Öffentlich angekündigte, redaktionell ausgewählte Familienangebote mit Originalquelle. Nicht alle Termine aus Google oder regionalen Kalendern werden automatisch erfasst. Preise, Uhrzeiten und Absagen beim Veranstalter prüfen.</Text>
  {!compact?<Pressable accessibilityRole="link" accessibilityLabel="Vollständigen Veranstaltungskalender des Seenlands Oder-Spree öffnen" style={[s.btn,s.secondary]} onPress={()=>openSource('https://www.seenland-oderspree.de/veranstaltungen')}><Text style={s.secondaryText}>Alle Termine im Seenland Oder-Spree (Originalkalender)</Text></Pressable>:null}
  <Pressable accessibilityRole="button" accessibilityState={{expanded:filtersOpen}} style={[s.btn,s.secondary]} onPress={()=>setFiltersOpen(v=>!v)}><Text style={s.secondaryText}>Ort &amp; Kategorie {filtersOpen?'−':'+'}{district!=='all'||category!=='all'?' · aktiv':''}</Text></Pressable>
  {filtersOpen?<>
  <SelectRow label="Landkreis oder Stadt" options={OFFICIAL_EVENT_DISTRICTS} value={district} onChange={setDistrict}/>
  <SelectRow label="Was möchtet ihr unternehmen?" options={OFFICIAL_EVENT_CATEGORIES} value={category} onChange={setCategory}/>
  <Pressable accessibilityRole="button" style={[s.btn,s.secondary]} onPress={()=>{setDistrict('all');setCategory('all');}}><Text style={s.secondaryText}>Filter zurücksetzen</Text></Pressable>
  </>:null}
  {loading?<View style={s.loading}><ActivityIndicator color={C.accentDark}/><Text style={s.sub}>Offizielle Termine laden …</Text></View>:null}
  {!loading&&error?<View style={s.card}><Text style={s.description}>{error}</Text><Pressable accessibilityRole="button" onPress={loadMore} style={s.btn}><Text style={s.btnText}>Erneut laden</Text></Pressable></View>:null}
  <SearchResultFeedback active={district!=='all'||category!=='all'||!loading} count={shown.length} loading={loading} error={error} hasMore={hasMore} context="Familienveranstaltungen" hint={month?'Ausgewählter Monat: '+month:'Geprüfte Veranstaltungen im aktuellen Zeitraum; weitere Termine können beim Veranstalter stehen.'}/>
  {!loading&&!error&&!hasMore&&!shown.length?<Text style={s.description}>Für diese Auswahl sind aktuell keine redaktionell geprüften Termine geladen. In der Originalquelle können weitere Angebote stehen.</Text>:null}
  {shown.map(event=><View key={event.id} style={s.card}>
    <Text style={s.kicker}>{categoryName(event.category)} · {regionName(event.district)}</Text>
    <Text style={s.eventTitle}>{event.title}</Text>
    <Text style={s.date}>{officialEventDateLabel(event)}</Text>
    <Text style={s.sub}>{event.venue} · {event.city}</Text>
    <Text style={s.description} numberOfLines={expandedEvents[event.id]?undefined:3}>{event.summary}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:!!expandedEvents[event.id]}} accessibilityLabel={'Details zu '+event.title} onPress={()=>setExpandedEvents(old=>({...old,[event.id]:!old[event.id]}))} style={[s.btn,s.secondary]}><Text style={s.secondaryText}>{expandedEvents[event.id]?'Weniger Details −':'Mehr Details +'}</Text></Pressable>
    {expandedEvents[event.id]?<>
    {!!event.age_note&&<Text style={s.sub}>Alter: {event.age_note}</Text>}
    {!!event.cost_note&&<Text style={s.sub}>Kosten: {event.cost_note}</Text>}
    {!!event.booking_note&&<Text style={s.sub}>Hinweis: {event.booking_note}</Text>}
    <Text style={s.sub}>Barrierefreiheit: {event.accessibility_note||'Nicht geprüft; bitte erfragen.'}</Text>
    </>:<Text style={s.sub} numberOfLines={2}>Barrierefreiheit: {event.accessibility_note||'Nicht geprüft; bitte erfragen.'}</Text>}
    <Text style={s.source}>Quelle: {event.source_name} · geprüft am {officialEventDay(event.checked_on)}</Text>
    <View style={s.actions}>
     <Pressable accessibilityRole="link" accessibilityLabel={'Offizielle Quelle zu '+event.title+' öffnen'}
       style={s.btn} onPress={()=>openSource(event.source_url)}>
       <Text style={s.btnText}>Originalquelle öffnen</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={event.title+' privat im Kalender vormerken'}
       accessibilityState={{disabled:!!savingKey,busy:savingKey===event.id}}
       disabled={!!savingKey} onPress={()=>save(event)} style={[s.btn,s.secondary]}>
       <Text style={s.secondaryText}>{savingKey===event.id?'Wird vorgemerkt …':'Privat vormerken'}</Text>
     </Pressable>
    </View>
  </View>)}
  {!loading&&!error&&hasMore&&!atLimit?<Pressable accessibilityRole="button" onPress={loadMore} style={s.btn}><Text style={s.btnText}>Weitere Termine laden</Text></Pressable>:null}
  {atLimit?<Text style={s.description}>500 Termine sind geladen. Weitere sind vorhanden. Bitte wähle einen Ort oder eine Kategorie, um die Suche einzugrenzen.</Text>:null}
  {compact?<Text style={s.sub}>Kalendermarker zeigen nur die bisher geladenen Termine der gewählten Filter. Weitere Termine können vorhanden sein.</Text>:null}
 </View>;
}
const s=StyleSheet.create({
 section:{marginTop:20,gap:9},heading:{fontSize:19,fontWeight:'800',color:C.ink},
 description:{fontSize:14,lineHeight:21,color:C.ink},sub:{fontSize:13,lineHeight:19,color:C.muted},
 chip:{minHeight:44,paddingHorizontal:12,paddingVertical:10,justifyContent:'center',backgroundColor:C.paper,borderColor:C.line,borderWidth:1,borderRadius:22},
 chipSelected:{backgroundColor:C.accentDark,borderColor:C.accentDark},
 chipText:{fontSize:13,fontWeight:'700',color:C.ink},chipTextSelected:{color:C.white},
 card:{...UI.card,padding:16,gap:8},
 kicker:{fontSize:12,fontWeight:'800',color:C.accentDark},eventTitle:{fontSize:17,fontWeight:'800',color:C.ink},
 date:{fontSize:15,fontWeight:'800',color:C.ink},source:{fontSize:12,lineHeight:17,color:C.muted,marginTop:3},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:7},
 btn:{...UI.primary,paddingVertical:12,paddingHorizontal:13},
 btnText:{fontSize:13,fontWeight:'800',color:C.white},secondary:{...UI.secondary},
 secondaryText:{fontSize:13,fontWeight:'800',color:C.accentDark},
 loading:{padding:16,alignItems:'center',gap:8}
});
