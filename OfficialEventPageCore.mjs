// Bounded, read-only public event queries. No secrets or user-supplied raw filter syntax.
export const PUBLIC_EVENT_PAGE_SIZE=25;
export const PUBLIC_EVENT_MAX_ROWS=500;
const columns='id,source_key,title,summary,category,district,city,venue,start_date,end_date,start_time,end_time,source_url,source_name,source_kind,age_note,cost_note,booking_note,accessibility_note,checked_on,published';
const regions=new Set(['all','oder-spree','frankfurt-oder','maerkisch-oderland','dahme-spreewald','barnim','berlin','hamburg','muenchen','koeln','frankfurt-main','duesseldorf','leipzig','dresden','stuttgart','dortmund','essen','bremen','hannover','nuernberg','potsdam']);
const categories=new Set(['all','holiday','festival','market','flea','theater','workshop','sport','baby','outdoor']);
const flea='source_key.like.flohmarkt-*,title.ilike.*flohmarkt*,title.ilike.*trödelmarkt*,title.ilike.*kindersachenbasar*,title.ilike.*kinderbasar*,title.ilike.*babybasar*,title.ilike.*second_hand_markt*';
const holiday='category.eq.holiday,'+['weihnacht','advent','nikolaus','oster','pfingst','silvester','winterzauber','laternen','martinsfest','fasching','karneval','halloween'].map(s=>'title.ilike.*'+s+'*').join(',');
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
export async function fetchPublicEventPage(client,{from,to,district='all',category='all',offset=0,signal}){
 if(!day(from)||!day(to)||!regions.has(district)||!categories.has(category)||!Number.isSafeInteger(offset)||offset<0||offset%PUBLIC_EVENT_PAGE_SIZE!==0||offset>=PUBLIC_EVENT_MAX_ROWS)throw Error('Ungültige Terminauswahl.');
 if(from>to)return {rows:[],hasMore:false,nextOffset:offset};
 let q=client.from('ff_official_family_events').select(columns).eq('published',true).gte('end_date',from).lte('start_date',to);
 if(district!=='all')q=q.eq('district',district);
 if(category==='flea')q=q.eq('category','market').or(flea);
 else if(category==='holiday')q=q.or(holiday);
 else if(category!=='all')q=q.eq('category',category);
 q=q.order('start_date',{ascending:true}).order('start_time',{ascending:true,nullsFirst:false}).order('id',{ascending:true}).range(offset,offset+PUBLIC_EVENT_PAGE_SIZE);
 if(signal)q=q.abortSignal(signal);
 const {data,error}=await q;
 if(error||!Array.isArray(data)||data.length>PUBLIC_EVENT_PAGE_SIZE+1||data.some(x=>typeof x?.id!=='string'||!x.id||x.published!==true)||new Set(data.map(x=>x.id)).size!==data.length)throw Error('Termine können derzeit nicht geladen werden.');
 return {rows:data.slice(0,PUBLIC_EVENT_PAGE_SIZE),hasMore:data.length>PUBLIC_EVENT_PAGE_SIZE,nextOffset:offset+PUBLIC_EVENT_PAGE_SIZE};
}
export function mergePublicEventRows(previous,rows){
 const merged=new Map(previous.map(x=>[x.id,x]));
 for(const row of rows)merged.set(row.id,row);
 return Array.from(merged.values()).slice(0,PUBLIC_EVENT_MAX_ROWS);
}
